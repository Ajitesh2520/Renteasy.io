"use client";

import { useEffect, useRef } from "react";

/** Must match background-size of .bg-grid in globals.css so tiles line up with the grid lines. */
const CELL = 44;
/** How fast a lit tile settles back down (ms for ~63% fade). */
const FADE_MS = 420;

/**
 * Interactive background grid: the squares under and around the pointer light up in
 * magenta and lift slightly, then sink back as the pointer moves on, leaving a short
 * fading trail. Drawn on one canvas that only animates while tiles are fading.
 */
export function GridGlow() {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = ref.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;

    const reduceMotion = window.matchMedia(
      "(prefers-reduced-motion: reduce)",
    ).matches;
    const energy = new Map<string, number>(); // "col,row" → 0..1
    let width = 0;
    let height = 0;
    let frame = 0;
    let last = 0;

    function resize() {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      width = window.innerWidth;
      height = window.innerHeight;
      canvas!.width = Math.round(width * dpr);
      canvas!.height = Math.round(height * dpr);
      canvas!.style.width = `${width}px`;
      canvas!.style.height = `${height}px`;
      ctx!.setTransform(dpr, 0, 0, dpr, 0, 0);
      draw();
    }

    function tile(x: number, y: number, w: number, h: number, r: number) {
      ctx!.beginPath();
      if ("roundRect" in ctx!) ctx!.roundRect(x, y, w, h, r);
      else ctx!.rect(x, y, w, h);
    }

    function draw() {
      ctx!.clearRect(0, 0, width, height);
      for (const [key, e] of energy) {
        const [col, row] = key.split(",").map(Number);
        const x = col * CELL;
        const y = row * CELL;
        const lift = reduceMotion ? 0 : e * 5;

        // Shadow left behind where the tile rose from
        ctx!.fillStyle = `rgba(0, 0, 0, ${0.45 * e})`;
        tile(x + 3, y + 3, CELL - 4, CELL - 4, 6);
        ctx!.fill();

        // The raised tile
        ctx!.fillStyle = `rgba(229, 53, 196, ${0.32 * e})`;
        tile(x + 2, y + 2 - lift, CELL - 4, CELL - 4, 6);
        ctx!.fill();
        ctx!.strokeStyle = `rgba(244, 114, 216, ${0.85 * e})`;
        ctx!.lineWidth = 1;
        ctx!.stroke();

        // Light catching the top edge
        ctx!.fillStyle = `rgba(255, 214, 246, ${0.5 * e})`;
        ctx!.fillRect(x + 7, y + 2 - lift, CELL - 14, 1);
      }
    }

    function tick(now: number) {
      const dt = last ? now - last : 16;
      last = now;
      const keep = Math.exp(-dt / FADE_MS);
      for (const [key, e] of energy) {
        const next = e * keep;
        if (next < 0.02) energy.delete(key);
        else energy.set(key, next);
      }
      draw();
      if (energy.size > 0) frame = requestAnimationFrame(tick);
      else {
        frame = 0;
        last = 0;
      }
    }

    function light(px: number, py: number) {
      const col = Math.floor(px / CELL);
      const row = Math.floor(py / CELL);
      for (let dr = -1; dr <= 1; dr++) {
        for (let dc = -1; dc <= 1; dc++) {
          const d = Math.abs(dr) + Math.abs(dc);
          const strength = d === 0 ? 1 : d === 1 ? 0.45 : 0.18;
          const key = `${col + dc},${row + dr}`;
          energy.set(key, Math.max(energy.get(key) ?? 0, strength));
        }
      }
      if (!frame) frame = requestAnimationFrame(tick);
    }

    const onPointer = (e: PointerEvent) => light(e.clientX, e.clientY);

    resize();
    window.addEventListener("resize", resize);
    window.addEventListener("pointermove", onPointer, { passive: true });
    window.addEventListener("pointerdown", onPointer, { passive: true });
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("resize", resize);
      window.removeEventListener("pointermove", onPointer);
      window.removeEventListener("pointerdown", onPointer);
    };
  }, []);

  return <canvas ref={ref} className="grid-glow" />;
}
