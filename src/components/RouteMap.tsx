"use client";

import { motion } from "framer-motion";
import { curveCatmullRom, line } from "d3-shape";
import { useMemo } from "react";

import type { Point } from "@/lib/projection";
import type { PathStop } from "@/lib/types";

/**
 * The route map.
 *
 * Stops and background dots arrive already projected into the journey's own 2D
 * frame (see lib/projection.ts) — x runs origin→destination, y is the route's
 * bend. This component only fits that frame into the viewBox and draws it: a
 * smooth curve through the stops, the vocabulary scattered faintly behind.
 */

const VIEW_W = 1000;
const VIEW_H = 600;
/** The route's bounding box is fit into this fraction of the viewBox. */
const FIT_W = 0.74;
const FIT_H = 0.52;

interface RouteMapProps {
  stops: PathStop[];
  /** Projected [x, y] per stop, in journey order (raw projection units). */
  stopXY: Point[];
  /** Projected [x, y] for the background vocabulary sample. */
  bgXY: Point[];
  activeIndex: number | null;
  onSelectStop: (index: number) => void;
}

export function RouteMap({
  stops,
  stopXY,
  bgXY,
  activeIndex,
  onSelectStop,
}: RouteMapProps) {
  const { stopScreen, bgScreen, pathD } = useMemo(() => {
    const xs = stopXY.map((p) => p[0]);
    const ys = stopXY.map((p) => p[1]);
    const minX = Math.min(...xs);
    const maxX = Math.max(...xs);
    const minY = Math.min(...ys);
    const maxY = Math.max(...ys);
    const spanX = maxX - minX || 1e-6;
    const spanY = maxY - minY || 1e-6;

    // Uniform scale preserves the route's true shape; pick whichever axis is
    // the binding constraint.
    const scale = Math.min((VIEW_W * FIT_W) / spanX, (VIEW_H * FIT_H) / spanY);
    const cx = (minX + maxX) / 2;
    const cy = (minY + maxY) / 2;
    const toScreen = ([x, y]: Point): Point => [
      VIEW_W / 2 + (x - cx) * scale,
      VIEW_H / 2 + (y - cy) * scale,
    ];

    const stopScreen = stopXY.map(toScreen);
    const bgScreen = bgXY
      .map(toScreen)
      .filter(
        ([x, y]) => x > -30 && x < VIEW_W + 30 && y > -30 && y < VIEW_H + 30,
      );

    const pathD =
      line<Point>()
        .x((p) => p[0])
        .y((p) => p[1])
        .curve(curveCatmullRom.alpha(0.5))(stopScreen) ?? "";

    return { stopScreen, bgScreen, pathD };
  }, [stopXY, bgXY]);

  const lastIndex = stops.length - 1;

  return (
    <svg
      viewBox={`0 0 ${VIEW_W} ${VIEW_H}`}
      className="h-auto max-h-full w-full"
      role="img"
      aria-label={`Route from ${stops[0].word} to ${stops[lastIndex].word}`}
    >
      {/* Background vocabulary scatter — the territory this route crosses. */}
      <g>
        {bgScreen.map(([x, y], i) => (
          <motion.circle
            key={i}
            cx={x}
            cy={y}
            r={1.5}
            className="bg-dot"
            initial={{ opacity: 0 }}
            animate={{ opacity: 0.5 }}
            transition={{ duration: 0.7, delay: 0.1 + (i % 40) * 0.005 }}
          />
        ))}
      </g>

      {/* The route line, drawn in. */}
      <motion.path
        d={pathD}
        className="route-line"
        strokeWidth={2}
        initial={{ pathLength: 0 }}
        animate={{ pathLength: 1 }}
        transition={{ duration: 1.7, ease: [0.33, 1, 0.68, 1] }}
      />

      {/* Stops. */}
      {stopScreen.map(([x, y], i) => {
        const stop = stops[i];
        const isEndpoint = i === 0 || i === lastIndex;
        const isActive = i === activeIndex;
        const labelAbove = isEndpoint || i % 2 === 1;
        const appearAt = 1.0 + i * 0.16;
        const anchor = i === 0 ? "start" : i === lastIndex ? "end" : "middle";
        const labelDx = i === 0 ? -6 : i === lastIndex ? 6 : 0;

        return (
          <motion.g
            key={stop.index}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ duration: 0.4, delay: appearAt }}
            onClick={() => onSelectStop(i)}
            style={{ cursor: "pointer" }}
          >
            {/* Generous invisible hit target. */}
            <circle cx={x} cy={y} r={24} fill="transparent" />

            {isActive && (
              <circle
                cx={x}
                cy={y}
                r={isEndpoint ? 13 : 10}
                fill="none"
                stroke="var(--color-accent)"
                strokeWidth={1}
                opacity={0.5}
              />
            )}

            <circle
              cx={x}
              cy={y}
              r={isEndpoint ? 6.5 : 4}
              fill={
                isEndpoint || isActive
                  ? "var(--color-accent)"
                  : "var(--color-paper)"
              }
              stroke="var(--color-accent)"
              strokeWidth={isEndpoint ? 0 : 1.5}
            />

            {isEndpoint && (
              <text
                x={x + labelDx}
                y={y + 40}
                textAnchor={anchor}
                className="label"
                fill="var(--color-ink-muted)"
                style={{ fontSize: "10px" }}
              >
                {i === 0 ? "From" : "To"}
              </text>
            )}

            <text
              x={x + labelDx}
              y={isEndpoint ? y + 26 : labelAbove ? y - 16 : y + 25}
              textAnchor={anchor}
              className="stop-label"
              style={{
                fontSize: isEndpoint ? "15px" : "13px",
                fontWeight: isActive ? 600 : 400,
                fill: isActive ? "var(--color-accent)" : "var(--color-ink)",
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
