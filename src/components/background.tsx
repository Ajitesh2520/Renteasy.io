import { GridGlow } from "./grid-glow";

/**
 * Soft animated backdrop behind every page: three slow-drifting magenta/violet light
 * clouds, a faint grid whose squares light up and lift under the pointer, film grain
 * and a vignette. Pure CSS (see globals.css): only
 * transforms animate, so it stays smooth on low-end phones, and it holds still when
 * the device asks for reduced motion.
 */
export function Background() {
  return (
    <div aria-hidden className="bg-scene">
      <div className="aurora aurora-1" />
      <div className="aurora aurora-2" />
      <div className="aurora aurora-3" />
      <div className="bg-grid" />
      <GridGlow />
      <div className="bg-grain" />
      <div className="bg-vignette" />
    </div>
  );
}
