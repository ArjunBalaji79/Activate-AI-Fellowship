"use client";

import { motion } from "framer-motion";
import { useEffect, useRef } from "react";

import type { PathStop } from "@/lib/types";

/** Whether the annotation call is still out, landed, or failed. */
export type AnnotationStatus = "loading" | "ready" | "failed";

interface StopListProps {
  stops: PathStop[];
  /** Annotation text per stop, by index. `null` until it arrives. */
  annotations: Array<string | null>;
  status: AnnotationStatus;
  activeIndex: number | null;
  onSelectStop: (index: number) => void;
}

/**
 * The right rail — the journey rendered as an itinerary. Each stop is a card;
 * annotations fade in once the model has written them.
 */
export function StopList({
  stops,
  annotations,
  status,
  activeIndex,
  onSelectStop,
}: StopListProps) {
  const lastIndex = stops.length - 1;

  return (
    <ol className="flex flex-col">
      {stops.map((stop, i) => (
        <StopCard
          key={stop.index}
          stop={stop}
          ordinal={i}
          isFirst={i === 0}
          isLast={i === lastIndex}
          annotation={annotations[i]}
          status={status}
          isActive={i === activeIndex}
          onSelect={() => onSelectStop(i)}
        />
      ))}
    </ol>
  );
}

function StopCard({
  stop,
  ordinal,
  isFirst,
  isLast,
  annotation,
  status,
  isActive,
  onSelect,
}: {
  stop: PathStop;
  ordinal: number;
  isFirst: boolean;
  isLast: boolean;
  annotation: string | null;
  status: AnnotationStatus;
  isActive: boolean;
  onSelect: () => void;
}) {
  const ref = useRef<HTMLLIElement>(null);

  useEffect(() => {
    if (isActive) {
      ref.current?.scrollIntoView({ behavior: "smooth", block: "nearest" });
    }
  }, [isActive]);

  const isEndpoint = isFirst || isLast;

  return (
    <li ref={ref}>
      <button
        type="button"
        onClick={onSelect}
        className={`flex w-full gap-4 border-l-2 px-5 py-5 text-left transition-colors duration-150 ${
          isActive
            ? "border-accent bg-accent-soft/35"
            : "border-transparent hover:bg-paper-2"
        }`}
      >
        {/* Itinerary spine: ordinal + node. */}
        <div className="flex w-7 shrink-0 flex-col items-center">
          <span className="label tnum !tracking-normal text-ink-muted">
            {String(ordinal + 1).padStart(2, "0")}
          </span>
          <span
            className={`mt-2 inline-block rounded-full ${
              isEndpoint
                ? "h-2.5 w-2.5 bg-accent"
                : "h-2 w-2 border border-accent bg-paper"
            }`}
          />
        </div>

        <div className="min-w-0 flex-1">
          <div className="flex items-baseline gap-2">
            <span
              className={`word-mono text-lg ${
                isActive ? "text-accent" : "text-ink"
              }`}
            >
              {stop.word}
            </span>
            {isEndpoint && (
              <span className="label">{isFirst ? "From" : "To"}</span>
            )}
          </div>

          <div className="mt-1.5">
            {annotation ? (
              <motion.p
                initial={{ opacity: 0, y: 4 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.4 }}
                className="text-[0.9375rem] leading-relaxed text-ink-muted"
              >
                {annotation}
              </motion.p>
            ) : status === "loading" ? (
              <AnnotationSkeleton />
            ) : (
              <p className="text-[0.9375rem] leading-relaxed text-ink-muted/55">
                A stop on the way — its note didn&rsquo;t come through. The
                route stands without it.
              </p>
            )}
          </div>
        </div>
      </button>
    </li>
  );
}

/** Two pulsing rules standing in for an annotation that hasn't arrived. */
function AnnotationSkeleton() {
  return (
    <div className="flex animate-pulse flex-col gap-2 pt-1">
      <span className="h-2 w-full rounded-full bg-rule" />
      <span className="h-2 w-3/5 rounded-full bg-rule" />
    </div>
  );
}
