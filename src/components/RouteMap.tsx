"use client";

import { motion } from "framer-motion";
import { curveCatmullRom, line } from "d3-shape";
import { useMemo } from "react";

import type { Point } from "@/lib/projection";
import type { PathStop } from "@/lib/types";

/**
 * The route map — the dark stage.
 *
 * The vocabulary is scattered as a star-field across the whole frame: this is
 * the territory. The route is a glowing arc cutting through it, the stops its
 * named ports. A scatter of the brighter stars carries word labels, so the
 * space the route crosses reads as a place with names, not anonymous dust.
 *
 * Points arrive already projected into the journey's own 2D frame (see
 * lib/projection.ts) — x runs origin→destination, y is the route's bend. This
 * component fits that frame into the viewBox and draws it.
 */

const VIEW_W = 1000;
const VIEW_H = 600;
/** The route's bounding box is fit into this fraction of the viewBox. */
const FIT_W = 0.78;
const FIT_H = 0.46;
/** How many of the brighter background stars get a word label. */
const NAMED_STARS = 15;

export interface BgPoint {
  xy: Point;
  word: string;
}

interface RouteMapProps {
  stops: PathStop[];
  /** Projected [x, y] per stop, in journey order. */
  stopXY: Point[];
  /** Projected background vocabulary — the star-field. */
  bg: BgPoint[];
  activeIndex: number | null;
  onSelectStop: (index: number) => void;
}

/** Deterministic pseudo-random in [0, 1) — keeps the star-field stable. */
function hash01(n: number): number {
  const x = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
}

interface Star {
  x: number;
  y: number;
  r: number;
  opacity: number;
  word: string;
}

export function RouteMap({
  stops,
  stopXY,
  bg,
  activeIndex,
  onSelectStop,
}: RouteMapProps) {
  const { stopScreen, stars, namedStars, pathD } = useMemo(() => {
    const xs = stopXY.map((p) => p[0]);
    const ys = stopXY.map((p) => p[1]);
    const minX = Math.min(...xs);
    const maxX = Math.max(...xs);
    const minY = Math.min(...ys);
    const maxY = Math.max(...ys);
    const spanX = maxX - minX || 1e-6;
    const spanY = maxY - minY || 1e-6;

    const scale = Math.min((VIEW_W * FIT_W) / spanX, (VIEW_H * FIT_H) / spanY);
    const cx = (minX + maxX) / 2;
    const cy = (minY + maxY) / 2;
    const toScreen = ([x, y]: Point): Point => [
      VIEW_W / 2 + (x - cx) * scale,
      VIEW_H / 2 + (y - cy) * scale,
    ];

    const stopScreen = stopXY.map(toScreen);

    // The star-field arrives pre-spread to ~[0, 1] (lib/projection.ts) — map it
    // straight across the viewBox, with a little overscan so it bleeds off the
    // edges rather than stopping at a hard rectangle.
    const OVERSCAN = 0.09;
    const bgToScreen = ([bx, by]: Point): Point => [
      (bx * (1 + 2 * OVERSCAN) - OVERSCAN) * VIEW_W,
      (by * (1 + 2 * OVERSCAN) - OVERSCAN) * VIEW_H,
    ];

    const stars: Star[] = [];
    bg.forEach((point, i) => {
      const [x, y] = bgToScreen(point.xy);
      if (x < -30 || x > VIEW_W + 30 || y < -30 || y > VIEW_H + 30) return;
      const depth = hash01(i);
      stars.push({
        x,
        y,
        r: 0.45 + depth * depth * 1.6,
        opacity: 0.09 + depth * 0.4,
        word: point.word,
      });
    });

    // Name the brighter stars — but only ones clear of the route and of each
    // other, so the labels read as scattered place-names, not a list.
    const byBrightness = [...stars].sort((a, b) => b.opacity - a.opacity);
    const namedStars: Star[] = [];
    for (const star of byBrightness) {
      if (namedStars.length >= NAMED_STARS) break;
      const clearOfRoute = stopScreen.every(
        ([sx, sy]) => Math.hypot(sx - star.x, sy - star.y) > 96,
      );
      const clearOfNamed = namedStars.every(
        (n) => Math.hypot(n.x - star.x, n.y - star.y) > 150,
      );
      const insideMargin =
        star.x > 60 && star.x < VIEW_W - 60 && star.y > 44 && star.y < VIEW_H - 44;
      if (clearOfRoute && clearOfNamed && insideMargin) namedStars.push(star);
    }

    const pathD =
      line<Point>()
        .x((p) => p[0])
        .y((p) => p[1])
        .curve(curveCatmullRom.alpha(0.5))(stopScreen) ?? "";

    return { stopScreen, stars, namedStars, pathD };
  }, [stopXY, bg]);

  const lastIndex = stops.length - 1;
  const routeTransition = { duration: 1.9, ease: [0.33, 1, 0.68, 1] as const };

  return (
    <svg
      viewBox={`0 0 ${VIEW_W} ${VIEW_H}`}
      className="h-auto max-h-full w-full"
      role="img"
      aria-label={`Route from ${stops[0].word} to ${stops[lastIndex].word}`}
    >
      <defs>
        {/* Edges fade to black so the field feels deep, not boxed. */}
        <radialGradient id="vignette" cx="50%" cy="50%" r="75%">
          <stop offset="55%" stopColor="var(--color-space)" stopOpacity="0" />
          <stop offset="100%" stopColor="var(--color-space)" stopOpacity="0.95" />
        </radialGradient>
      </defs>

      <rect width={VIEW_W} height={VIEW_H} fill="var(--color-space)" />

      {/* The star-field — the vocabulary as territory. */}
      <motion.g
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ duration: 1.4, ease: "easeOut" }}
      >
        {stars.map((s, i) => (
          <circle
            key={i}
            cx={s.x}
            cy={s.y}
            r={s.r}
            fill="var(--color-star)"
            fillOpacity={s.opacity}
          />
        ))}
      </motion.g>

      <rect width={VIEW_W} height={VIEW_H} fill="url(#vignette)" />

      {/* A handful of named stars — the territory has place-names. */}
      <motion.g
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ duration: 1, delay: 0.7 }}
      >
        {namedStars.map((s, i) => (
          <g key={i}>
            <circle cx={s.x} cy={s.y} r={1.7} fill="var(--color-star)" fillOpacity={0.8} />
            <text
              x={s.x + 7}
              y={s.y + 3}
              className="stop-label"
              style={{ fontSize: "10px", fill: "var(--color-ink-dim)" }}
            >
              {s.word}
            </text>
          </g>
        ))}
      </motion.g>

      {/* The route — a crisp line over two wider, fainter glow passes. */}
      {[
        { w: 15, o: 0.13 },
        { w: 6.5, o: 0.28 },
        { w: 2.3, o: 1 },
      ].map((layer, i) => (
        <motion.path
          key={i}
          d={pathD}
          fill="none"
          stroke="var(--color-glow)"
          strokeWidth={layer.w}
          strokeOpacity={layer.o}
          strokeLinecap="round"
          initial={{ pathLength: 0 }}
          animate={{ pathLength: 1 }}
          transition={routeTransition}
        />
      ))}

      {/* Stops. */}
      {stopScreen.map(([x, y], i) => {
        const stop = stops[i];
        const isEndpoint = i === 0 || i === lastIndex;
        const isActive = i === activeIndex;
        const labelBelow = isEndpoint || i % 2 === 0;
        const appearAt = 1.15 + i * 0.16;
        const anchor = i === 0 ? "start" : i === lastIndex ? "end" : "middle";
        const labelDx = i === 0 ? -7 : i === lastIndex ? 7 : 0;
        const coreR = isEndpoint ? 6 : 3.6;

        return (
          <motion.g
            key={stop.index}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ duration: 0.4, delay: appearAt }}
            onClick={() => onSelectStop(i)}
            style={{ cursor: "pointer" }}
          >
            <circle cx={x} cy={y} r={26} fill="transparent" />

            {/* Halo. */}
            <circle
              cx={x}
              cy={y}
              r={isActive ? 20 : isEndpoint ? 15 : 11}
              fill="var(--color-glow)"
              fillOpacity={isActive ? 0.28 : 0.16}
            />
            {/* Core. */}
            <circle
              cx={x}
              cy={y}
              r={coreR}
              fill={
                isEndpoint || isActive
                  ? "var(--color-glow)"
                  : "var(--color-space)"
              }
              stroke="var(--color-glow)"
              strokeWidth={isEndpoint ? 0 : 1.6}
            />
            {isEndpoint && (
              <circle cx={x} cy={y} r={2.2} fill="var(--color-space)" />
            )}

            {isEndpoint && (
              <text
                x={x + labelDx}
                y={y + 41}
                textAnchor={anchor}
                className="label"
                style={{ fontSize: "10px", fill: "var(--color-ink-dim)" }}
              >
                {i === 0 ? "From" : "To"}
              </text>
            )}

            {/* Word label, with a dark halo so it stays legible over stars. */}
            <text
              x={x + labelDx}
              y={isEndpoint ? y + 26 : labelBelow ? y + 25 : y - 16}
              textAnchor={anchor}
              className="stop-label"
              stroke="var(--color-space)"
              strokeWidth={3.5}
              style={{
                fontSize: isEndpoint ? "15px" : "13px",
                fontWeight: isActive ? 600 : 400,
                paintOrder: "stroke",
                fill: isActive
                  ? "var(--color-glow)"
                  : "var(--color-ink-bright)",
              }}
            >
              {stop.word}
            </text>
          </motion.g>
        );
      })}
    </svg>
  );
}
