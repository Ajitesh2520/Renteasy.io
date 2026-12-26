"use client";

import { useRouter } from "next/navigation";
import { useRef, useState, type ChangeEvent } from "react";
import { downscaleImage, secondaryButton } from "@/components/demo/ui";

/** "I've paid" on the tenant's dues page: shrinks the screenshot on the phone, then uploads it. */
export function ClaimButton({
  token,
  label = "I've paid – upload screenshot",
}: {
  token: string;
  label?: string;
}) {
  const router = useRouter();
  const input = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function onFile(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    setError("");
    setBusy(true);
    try {
      // Re-encodes as a small JPEG; also turns iPhone HEIC photos into JPEG.
      const dataUrl = await downscaleImage(file, 1400);
      const blob = await (await fetch(dataUrl)).blob();
      const body = new FormData();
      body.append("token", token);
      body.append("file", blob, "payment.jpg");
      const res = await fetch("/api/claim", { method: "POST", body });
      const json = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) throw new Error(json.error || "Upload failed. Try again.");
      router.refresh();
    } catch (err) {
      setError((err as Error).message);
      setBusy(false);
    }
  }

  return (
    <div className="flex w-full flex-col gap-2">
      <input
        ref={input}
        type="file"
        accept="image/*"
        onChange={onFile}
        className="hidden"
      />
      <button
        onClick={() => input.current?.click()}
        disabled={busy}
        className={`${secondaryButton} w-full`}
      >
        {busy ? "Uploading…" : label}
      </button>
      {error && <p className="text-center text-sm text-red-400">{error}</p>}
    </div>
  );
}
