"use client";

import Link from "next/link";
import { useEffect, useState } from "react";

import { loadVocab } from "@/lib/data-loader";
import { findPath } from "@/lib/pathfinder";
import { projectJourney, type Point } from "@/lib/projection";
import type { Journey } from "@/lib/types";

import { LoadingState } from "./LoadingState";
import { RouteMap } from "./RouteMap";
import { StopList, type AnnotationStatus } from "./StopList";

/** The loading state holds at least this long — it earns the journey. */
const MIN_LOADING_MS = 2600;
/** Roughly how many background dots to scatter behind the route. */
const BG_SAMPLE = 640;

type Phase = "loading" | "ready" | "error";

interface JourneyViewProps {
  /** Raw origin word from the URL slug. */
  origin: string;
  /** Raw destination word from the URL slug. */
  destination: string;
}

export function JourneyView({ origin, destination }: JourneyViewProps) {
  const [phase, setPhase] = useState<Phase>("loading");
  const [journey, setJourney] = useState<Journey | null>(null);
  const [stopXY, setStopXY] = useState<Point[]>([]);
  const [bgXY, setBgXY] = useState<Point[]>([]);
  const [annotations, setAnnotations] = useState<Array<string | null>>([]);
  const [annotationStatus, setAnnotationStatus] =
    useState<AnnotationStatus>("loading");
  const [activeIndex, setActiveIndex] = useState<number | null>(null);
  const [errorMessage, setErrorMessage] = useState("");

  // Load artifacts, compute the path, hold the loading state for its minimum.
  useEffect(() => {
    let cancelled = false;
    const started = Date.now();

    loadVocab()
      .then((data) => {
        if (cancelled) return;
        const computed = findPath(data, origin, destination);

        const first = computed.stops[0];
        const last = computed.stops[computed.stops.length - 1];
        if (first.index === last.index) {
          setErrorMessage(
            "Those two words land on the same point. Try ideas that sit further apart.",
          );
          setPhase("error");
          return;
        }

        // Evenly sample background words, then project the whole journey —
        // stops and scatter — into the route's own 2D frame.
        const stride = Math.max(1, Math.floor(data.vocab.length / BG_SAMPLE));
        const bgIndices: number[] = [];
        for (let i = 0; i < data.vocab.length; i += stride) {
          bgIndices.push(i);
        }
        const projection = projectJourney(
          data,
          computed.stops.map((s) => s.index),
          bgIndices,
        );

        const wait = Math.max(0, MIN_LOADING_MS - (Date.now() - started));
        window.setTimeout(() => {
          if (cancelled) return;
          setJourney(computed);
          setStopXY(projection.stops);
          setBgXY(projection.background);
          setAnnotations(new Array(computed.stops.length).fill(null));
          setPhase("ready");
        }, wait);
      })
      .catch(() => {
        if (cancelled) return;
        setErrorMessage(
          "The map data couldn't be loaded. Refresh the page to try again.",
        );
        setPhase("error");
      });

    return () => {
      cancelled = true;
    };
  }, [origin, destination]);

  // Once the route exists, stream its annotations in. The endpoint returns
  // newline-delimited JSON — one { stop, note } per line — so each stop's note
  // can land in the itinerary the moment the model finishes writing it.
  useEffect(() => {
    if (phase !== "ready" || !journey) return;
    let cancelled = false;

    (async () => {
      try {
        const res = await fetch("/api/annotate", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ stops: journey.stops.map((s) => s.word) }),
        });
        if (!res.ok || !res.body) {
          if (!cancelled) setAnnotationStatus("failed");
          return;
        }

        const reader = res.body.getReader();
        const decoder = new TextDecoder();
        let buffer = "";
        let received = 0;

        const consumeLine = (raw: string) => {
          const line = raw.trim();
          if (!line) return;
          try {
            const obj = JSON.parse(line) as { note?: unknown };
            if (
              typeof obj.note === "string" &&
              received < journey.stops.length
            ) {
              const at = received;
              const note = obj.note;
              setAnnotations((prev) => {
                const next = [...prev];
                next[at] = note;
                return next;
              });
              received += 1;
            }
          } catch {
            // Partial line — wait for the rest.
          }
        };

        for (;;) {
          const { done, value } = await reader.read();
          if (cancelled) {
            await reader.cancel();
            return;
          }
          if (done) break;
          buffer += decoder.decode(value, { stream: true });
          let newline: number;
          while ((newline = buffer.indexOf("\n")) >= 0) {
            consumeLine(buffer.slice(0, newline));
            buffer = buffer.slice(newline + 1);
          }
        }
        consumeLine(buffer);
        if (!cancelled) setAnnotationStatus("ready");
      } catch {
        if (!cancelled) setAnnotationStatus("failed");
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [phase, journey]);

  if (phase === "loading") {
    return (
      <LoadingState
        originLabel={`${origin.toLowerCase()} → ${destination.toLowerCase()}`}
      />
    );
  }

  if (phase === "error" || !journey) {
    return <JourneyError message={errorMessage} />;
  }

  const last = journey.stops.length - 1;

  return (
    <main className="flex flex-col bg-paper lg:h-screen lg:overflow-hidden">
      <header className="flex items-center justify-between border-b border-rule px-6 py-4">
        <div className="flex items-baseline gap-3">
          <span className="word-mono text-base text-ink">
            {journey.origin}
          </span>
          <span className="text-accent" aria-hidden>
            →
          </span>
          <span className="word-mono text-base text-ink">
            {journey.destination}
          </span>
        </div>
        <Link
          href="/"
          className="label transition-colors hover:text-accent"
        >
          New journey
        </Link>
      </header>

      {journey.fallback && (
        <div className="border-b border-rule bg-paper-2 px-6 py-2.5">
          <p className="text-sm text-ink-muted">
            {journey.fallback.map((f, i) => (
              <span key={f.requested}>
                {i > 0 && " · "}
                <span className="word-mono">{f.requested}</span> isn&rsquo;t on
                the map — routing from{" "}
                <span className="word-mono text-ink">{f.resolvedTo}</span>{" "}
                instead
              </span>
            ))}
          </p>
        </div>
      )}

      <div className="flex flex-1 flex-col lg:min-h-0 lg:flex-row">
        <section className="flex h-[58vh] min-h-[360px] flex-1 items-center justify-center p-4 lg:h-auto lg:p-8">
          <RouteMap
            stops={journey.stops}
            stopXY={stopXY}
            bgXY={bgXY}
            activeIndex={activeIndex}
            onSelectStop={setActiveIndex}
          />
        </section>

        <aside className="border-t border-rule lg:w-[400px] lg:shrink-0 lg:overflow-y-auto lg:border-l lg:border-t-0">
          <div className="px-5 pb-2 pt-6">
            <p className="label">The itinerary — {last + 1} stops</p>
          </div>
          <StopList
            stops={journey.stops}
            annotations={annotations}
            status={annotationStatus}
            activeIndex={activeIndex}
            onSelectStop={setActiveIndex}
          />
        </aside>
      </div>
    </main>
  );
}

function JourneyError({ message }: { message: string }) {
  return (
    <main className="map-paper relative flex min-h-screen items-center justify-center px-6">
      <div className="relative max-w-md text-center">
        <p className="label">No route</p>
        <h1 className="font-display mt-4 text-3xl text-ink">
          This journey didn&rsquo;t plot.
        </h1>
        <p className="mt-3 text-ink-muted">{message}</p>
        <Link
          href="/"
          className="mt-7 inline-block bg-accent px-6 py-3 text-sm font-medium text-paper transition-transform duration-100 hover:-translate-y-px"
        >
          Start a new journey
        </Link>
      </div>
    </main>
  );
}
