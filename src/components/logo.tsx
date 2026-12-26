/** The RentEasy house mark, glowing magenta. Same shape as the app icon. */
export function LogoMark({ size = 56 }: { size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 512 512"
      aria-hidden
      className="drop-shadow-[0_0_18px_rgba(229,53,196,0.55)]"
    >
      <defs>
        <linearGradient id="logo-fill" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#f472d8" />
          <stop offset="1" stopColor="#c81fae" />
        </linearGradient>
      </defs>
      <rect
        width="512"
        height="512"
        rx="112"
        fill="#141417"
        stroke="rgba(255,255,255,0.08)"
        strokeWidth="6"
      />
      <path
        d="M104 250 L256 118 L408 250"
        fill="none"
        stroke="url(#logo-fill)"
        strokeWidth="34"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <rect
        x="150"
        y="238"
        width="212"
        height="156"
        rx="14"
        fill="url(#logo-fill)"
      />
      <rect x="224" y="300" width="64" height="94" rx="10" fill="#141417" />
    </svg>
  );
}
