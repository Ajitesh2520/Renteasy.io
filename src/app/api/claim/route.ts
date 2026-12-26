import { NextResponse, type NextRequest } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";

export const dynamic = "force-dynamic";

const MAX_BYTES = 4 * 1024 * 1024; // Vercel caps request bodies at 4.5 MB.

/** Works out the image type from its first bytes, not from what the browser claims. */
function sniffImage(b: Uint8Array): { ext: string; mime: string } | null {
  if (b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff)
    return { ext: "jpg", mime: "image/jpeg" };
  if (b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47)
    return { ext: "png", mime: "image/png" };
  const ascii = (from: number, to: number) =>
    String.fromCharCode(...b.slice(from, to));
  if (ascii(0, 4) === "RIFF" && ascii(8, 12) === "WEBP")
    return { ext: "webp", mime: "image/webp" };
  return null;
}

function fail(message: string, status: number) {
  return NextResponse.json({ ok: false, error: message }, { status });
}

/**
 * Tenant taps "I've paid" on their dues page and sends a screenshot.
 * No login: the long random dues token is the permission, and it only ever
 * reaches that tenant's own current bill.
 */
export async function POST(request: NextRequest) {
  let form: FormData;
  try {
    form = await request.formData();
  } catch {
    return fail("Couldn't read the upload. Try again.", 400);
  }
  const token = String(form.get("token") ?? "");
  const file = form.get("file");
  if (!/^[A-Za-z0-9_-]{32,64}$/.test(token)) return fail("Invalid link.", 400);
  if (!(file instanceof Blob) || file.size === 0)
    return fail("Choose a screenshot to upload.", 400);
  if (file.size > MAX_BYTES) return fail("Image must be 4 MB or smaller.", 413);

  const bytes = new Uint8Array(await file.arrayBuffer());
  const type = sniffImage(bytes);
  if (!type) return fail("Please upload a JPG, PNG or WebP image.", 415);

  const db = createAdminClient();
  const { data: tenant } = await db
    .from("tenants")
    .select("id, owner_id")
    .eq("dues_token", token)
    .maybeSingle();
  if (!tenant) return fail("Invalid link.", 404);

  // Same bill the dues page shows: the latest one that isn't paid.
  const { data: record } = await db
    .from("rent_records")
    .select("id")
    .eq("tenant_id", tenant.id)
    .neq("status", "paid")
    .order("period", { ascending: false })
    .limit(1)
    .maybeSingle();
  if (!record) return fail("There's no unpaid rent to confirm.", 409);

  // One file per bill: a new screenshot replaces the old one.
  const path = `${tenant.owner_id}/${record.id}.${type.ext}`;
  const { error: uploadError } = await db.storage
    .from("payment-proofs")
    .upload(path, bytes, { contentType: type.mime, upsert: true });
  if (uploadError) {
    console.error("claim upload failed", uploadError.message);
    return fail("Upload failed. Try again in a minute.", 500);
  }

  const { error: updateError } = await db
    .from("rent_records")
    .update({
      status: "claimed",
      proof_path: path,
      claimed_at: new Date().toISOString(),
      rejected_reason: null,
    })
    .eq("id", record.id)
    .neq("status", "paid");
  if (updateError) {
    console.error("claim update failed", updateError.message);
    return fail("Couldn't save. Try again in a minute.", 500);
  }

  return NextResponse.json({ ok: true });
}
