"use client";

import { AnimatePresence, motion } from "framer-motion";
import { useEffect, useState } from "react";

/**
 * Full-screen loading. The cycling phrases are part of the experience — the
 * loading state earns the journey, so it holds for a beat even when the
 * compute underneath finishes early (see JourneyView's minimum-display timer).
 */

const PHRASES = [
  "Plotting route through semantic space",
  "Calibrating between concepts",
  "Surveying the territory",
  "Checking conditions on arrival",
];

const PHRASE_MS = 1500;

export function LoadingState({ originLabel }: { originLabel?: string }) {
  const [phraseIndex, setPhraseIndex] = useState(0);

  useEffect(() => {
    const timer = setInterval(
      () => setPhraseIndex((i) => (i + 1) % PHRASES.length),
      PHRASE_MS,
    );
    return () => clearInterval(timer);
  }, []);

  return (
    <main className="dark-stage relative flex min-h-screen items-center justify-center bg-space px-6">
      <div className="relative flex w-full max-w-md flex-col items-center">
        {originLabel && (
          <p className="label mb-8 text-center">{originLabel}</p>
        )}

        <div className="flex h-8 items-center justify-center overflow-hidden">
          <AnimatePresence mode="wait">
            <motion.p
              key={phraseIndex}
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              transition={{ duration: 0.35 }}
              className="font-display text-xl text-ink-bright"
            >
              {PHRASES[phraseIndex]}
            </motion.p>
          </AnimatePresence>
        </div>

        {/* Progress: a single thin rule that fills as the artifacts load. */}
        <div className="mt-7 h-px w-48 overflow-hidden bg-rule-dark">
          <motion.div
            className="h-full bg-glow"
            initial={{ scaleX: 0 }}
            animate={{ scaleX: 1 }}
            transition={{ duration: 3.2, ease: [0.4, 0, 0.1, 1] }}
            style={{ transformOrigin: "left" }}
          />
        </div>
      </div>
    </main>
  );
}
