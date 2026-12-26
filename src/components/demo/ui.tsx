"use client";

import { useEffect, type ReactNode } from "react";
import type { DisplayStatus } from "@/lib/rent";

export const inputClass =
  "w-full rounded-xl border border-white/10 bg-black/40 px-3 py-2.5 text-base text-white shadow-inner shadow-black/40 outline-none placeholder:text-zinc-600 focus:border-brand-500 focus:ring-2 focus:ring-brand-500/30";
/** Magenta, with a soft glow underneath. */
export const primaryButton =
  "inline-flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-brand-600 to-brand-500 px-4 py-2.5 font-semibold text-white shadow-lg shadow-brand-600/40 transition hover:shadow-brand-500/60 hover:-translate-y-px hover:brightness-110 active:translate-y-0 active:scale-[0.98] disabled:opacity-40 disabled:shadow-none";
export const secondaryButton =
  "inline-flex items-center justify-center gap-2 rounded-xl border border-white/10 bg-zinc-800/80 px-4 py-2.5 font-medium text-zinc-100 shadow-md shadow-black/40 transition hover:border-brand-500/50 hover:-translate-y-px hover:bg-zinc-800 active:translate-y-0 active:scale-[0.98] disabled:opacity-40";
export const smallButton =
  "inline-flex items-center justify-center gap-1.5 rounded-lg border border-white/10 bg-zinc-800/80 px-3 py-1.5 text-sm font-medium text-zinc-100 shadow-md shadow-black/40 transition hover:border-brand-500/50 hover:-translate-y-px hover:text-white active:translate-y-0 active:scale-[0.98]";
/** Raised dark card: hairline border, inner top highlight and a deep shadow. */
export const cardClass =
  "spot rounded-2xl border border-white/[0.08] bg-zinc-900/85 shadow-[0_1px_0_0_rgba(255,255,255,0.05)_inset,0_12px_32px_-12px_rgba(0,0,0,0.9)]";
/** Segmented control: track and selected segment. */
export const segmentTrack =
  "grid grid-cols-2 gap-1 rounded-xl bg-black/50 p-1 text-sm font-medium shadow-inner shadow-black/60";
export const segmentOn =
  "rounded-lg bg-brand-600 py-1.5 text-white shadow-md shadow-brand-600/40";
export const segmentOff = "rounded-lg py-1.5 text-zinc-400 hover:text-white";

export function Field({
  label,
  hint,
  children,
}: {
  label: string;
  hint?: string;
  children: ReactNode;
}) {
  return (
    <div className="flex flex-col gap-1.5">
      {/* The hint sits outside the label so it isn't read as part of the field's name. */}
      <label className="flex flex-col gap-1.5">
        <span className="text-sm font-medium text-zinc-100">{label}</span>
        {children}
      </label>
      {hint && <span className="text-xs text-zinc-500">{hint}</span>}
    </div>
  );
}

const STATUS_STYLE: Record<
  DisplayStatus,
  { label: string; className: string }
> = {
  paid: {
    label: "Paid",
    className: "bg-emerald-400/10 text-emerald-300 ring-emerald-400/30",
  },
  claimed: {
    label: "Claimed",
    className: "bg-sky-400/10 text-sky-300 ring-sky-400/30",
  },
  pending: {
    label: "Pending",
    className: "bg-amber-400/10 text-amber-300 ring-amber-400/30",
  },
  overdue: {
    label: "Overdue",
    className: "bg-red-500/10 text-red-400 ring-red-400/30",
  },
};

export function statusLabel(s: DisplayStatus) {
  return STATUS_STYLE[s].label;
}

export function StatusBadge({ status }: { status: DisplayStatus }) {
  const s = STATUS_STYLE[status];
  return (
    <span
      className={`inline-flex items-center rounded-full px-2 py-0.5 text-xs font-medium ring-1 ring-inset ${s.className}`}
    >
      {s.label}
    </span>
  );
}

/** Bottom sheet on phones, centred dialog on larger screens. */
export function Modal({
  title,
  onClose,
  children,
}: {
  title: string;
  onClose: () => void;
  children: ReactNode;
}) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    const overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = overflow;
    };
  }, [onClose]);

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/75 backdrop-blur-sm sm:items-center sm:p-4"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={title}
        className="max-h-[90dvh] w-full overflow-y-auto rounded-t-3xl border border-white/10 bg-zinc-900 p-5 shadow-[0_-12px_48px_-8px_rgba(229,53,196,0.25)] sm:max-w-md sm:rounded-3xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mb-4 flex items-start justify-between gap-4">
          <h2 className="text-lg font-semibold">{title}</h2>
          <button
            onClick={onClose}
            aria-label="Close"
            className="-m-1 rounded-lg p-1 text-zinc-500 hover:bg-white/10 hover:text-white"
          >
            <svg
              width="20"
              height="20"
              viewBox="0 0 20 20"
              fill="none"
              aria-hidden
            >
              <path
                d="M5 5l10 10M15 5L5 15"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
              />
            </svg>
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}

export function WhatsAppIcon() {
  return (
    <svg
      width="16"
      height="16"
      viewBox="0 0 24 24"
      fill="currentColor"
      aria-hidden
    >
      <path d="M12 2a10 10 0 0 0-8.6 15.1L2 22l5-1.3A10 10 0 1 0 12 2Zm0 18.2a8.2 8.2 0 0 1-4.2-1.1l-.3-.2-3 .8.8-2.9-.2-.3A8.2 8.2 0 1 1 12 20.2Zm4.5-6.1c-.2-.1-1.5-.7-1.7-.8-.2-.1-.4-.1-.6.1l-.8 1c-.1.2-.3.2-.5.1a6.7 6.7 0 0 1-3.3-2.9c-.2-.4.2-.4.7-1.3.1-.2 0-.3 0-.4l-.8-1.8c-.2-.5-.4-.4-.6-.4h-.5a1 1 0 0 0-.7.3 3 3 0 0 0-.9 2.2 5.1 5.1 0 0 0 1.1 2.7 11.7 11.7 0 0 0 4.5 4c1.7.7 2.3.8 3.2.6.5-.1 1.5-.6 1.7-1.2.2-.6.2-1.1.2-1.2-.1-.1-.3-.2-.5-.3Z" />
    </svg>
  );
}

/** Shrinks a photo before saving it, so screenshots fit in the browser's storage. */
export async function downscaleImage(
  file: File,
  maxSide = 900,
): Promise<string> {
  if (!file.type.startsWith("image/"))
    throw new Error("Please choose an image file.");
  if (file.size > 5 * 1024 * 1024)
    throw new Error("Image must be 5 MB or smaller.");
  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error("Couldn't read that image."));
      el.src = url;
    });
    const scale = Math.min(1, maxSide / Math.max(img.width, img.height));
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(img.width * scale);
    canvas.height = Math.round(img.height * scale);
    canvas.getContext("2d")!.drawImage(img, 0, 0, canvas.width, canvas.height);
    return canvas.toDataURL("image/jpeg", 0.75);
  } finally {
    URL.revokeObjectURL(url);
  }
}
