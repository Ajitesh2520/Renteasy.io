import { formatINR, formatPeriod } from "@/lib/format";
import type { TrendPoint } from "@/lib/rent";

/** Collected (solid) against expected (light) rent for each month. */
export function TrendChart({ points }: { points: TrendPoint[] }) {
  const max = Math.max(
    1,
    ...points.map((p) => Math.max(p.expected, p.collected)),
  );
  const W = 320;
  const H = 150;
  const top = 18;
  const base = H - 22;
  const slot = W / points.length;
  const bar = Math.min(34, slot * 0.55);
  const h = (v: number) => ((base - top) * v) / max;

  return (
    <figure>
      <svg
        viewBox={`0 0 ${W} ${H}`}
        className="w-full"
        role="img"
        aria-label="Rent collected versus expected, last 6 months"
      >
        <defs>
          <linearGradient id="collected" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#f472d8" />
            <stop offset="1" stopColor="#9d168a" />
          </linearGradient>
        </defs>
        <line x1="0" x2={W} y1={base} y2={base} stroke="#27272a" />
        {points.map((p, i) => {
          const x = i * slot + (slot - bar) / 2;
          const pct = p.expected
            ? Math.round((p.collected / p.expected) * 100)
            : 0;
          const month = formatPeriod(p.period).split(" ")[0];
          return (
            <g key={p.period}>
              <title>{`${formatPeriod(p.period)}: ${formatINR(p.collected)} of ${formatINR(p.expected)} collected`}</title>
              <rect
                x={x}
                y={base - h(p.expected)}
                width={bar}
                height={h(p.expected)}
                rx="3"
                fill="#e535c4"
                fillOpacity="0.18"
              />
              <rect
                x={x}
                y={base - h(p.collected)}
                width={bar}
                height={h(p.collected)}
                rx="3"
                fill="url(#collected)"
              />
              {p.expected > 0 && (
                <text
                  x={x + bar / 2}
                  y={base - h(p.expected) - 5}
                  fontSize="10"
                  textAnchor="middle"
                  fill="#d4d4d8"
                >
                  {pct}%
                </text>
              )}
              <text
                x={x + bar / 2}
                y={H - 6}
                fontSize="11"
                textAnchor="middle"
                fill="#71717a"
              >
                {month}
              </text>
            </g>
          );
        })}
      </svg>
      <figcaption className="mt-2 flex gap-4 text-xs text-zinc-400">
        <span className="flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-sm bg-brand-500" /> Collected
        </span>
        <span className="flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-sm bg-brand-500/20" /> Expected
        </span>
      </figcaption>
    </figure>
  );
}
