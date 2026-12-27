"use client";

import { useState } from "react";

/**
 * The owner's UPI ID as a tap-to-copy chip, for when the Pay button can't open
 * a UPI app (iPhones, laptops, or apps that block pre-filled payments).
 */
export function CopyUpiId({ upiId }: { upiId: string }) {
  const [copied, setCopied] = useState(false);

  async function copy() {
    try {
      await navigator.clipboard.writeText(upiId);
    } catch {
      // Older browsers: select the text in a hidden field and copy that.
      const field = document.createElement("textarea");
      field.value = upiId;
      field.setAttribute("readonly", "");
      field.style.position = "fixed";
      field.style.opacity = "0";
      document.body.appendChild(field);
      field.select();
      document.execCommand("copy");
      field.remove();
    }
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }

  return (
    <button
      type="button"
      onClick={copy}
      aria-label={`Copy UPI ID ${upiId}`}
      className="flex w-full items-center justify-between gap-3 rounded-xl border border-emerald-400/40 bg-emerald-400/10 px-4 py-3 text-left transition hover:bg-emerald-400/15 active:scale-[0.99]"
    >
      <span className="min-w-0">
        <span className="block text-xs text-zinc-400">UPI ID</span>
        <span className="block break-all font-semibold text-emerald-200">
          {upiId}
        </span>
      </span>
      <span className="shrink-0 rounded-lg bg-emerald-500 px-3 py-1.5 text-sm font-semibold text-black">
        {copied ? "Copied ✓" : "Copy"}
      </span>
    </button>
  );
}
