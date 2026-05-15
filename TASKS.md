# Tasks

Build in this order. Check off as you go. If you're tempted to skip ahead, don't.

## Phase 1: Scaffold (30 min)

- [ ] `npx create-next-app@latest latent-tourism --typescript --tailwind --app --no-src-dir=false`
- [ ] Initialize git, commit
- [ ] Push to GitHub (public repo — the reviewer will look at the code)
- [ ] Connect repo to Vercel, deploy default page
- [ ] Verify live URL works
- [ ] Add `ANTHROPIC_API_KEY` to Vercel env vars

## Phase 2: Precompute (1.5 hours)

- [ ] Create `/precompute/` directory with `requirements.txt`:
  ```
  sentence-transformers==3.0.1
  umap-learn==0.5.6
  wordfreq==3.1.1
  numpy==1.26.4
  ```
- [ ] `build_vocab.py`: pull top 50K words from wordfreq, filter to Zipf band 3.5–6.5, remove words with non-alphabetic characters, lowercase, dedupe. Save as `vocab.json`. Target: ~10K words.
- [ ] `embed.py`: load `all-mpnet-base-v2`, embed each word as a single-word "sentence" (you may want to use a template like `"the concept of {word}"` for slightly richer embeddings — try both and compare). Save as `embeddings.bin` (flat float32). Verify size and shape.
- [ ] `project.py`: load embeddings, fit UMAP (n_neighbors=15, min_dist=0.1, n_components=2), normalize output to [0, 1] on both axes. Save as `coords.json`.
- [ ] `vividness.py`: for each word, compute vividness = `bell(zipf_freq, center=4.5, width=1.0)` where `bell` is a Gaussian-shaped function peaking at the center. Save as `vividness.json`.
- [ ] Copy all four files to `/public/data/`.

## Phase 3: Loader + Pathfinder (1.5 hours)

- [ ] `src/lib/types.ts`: define `VocabEntry`, `PathStop`, `Journey` types.
- [ ] `src/lib/data-loader.ts`: client-side module that fetches the four artifact files in parallel, caches in module scope, exposes `getEmbedding(idx)`, `getCoord(idx)`, `getVividness(idx)`, `getVocab()`.
- [ ] `src/lib/pathfinder.ts`: implement `findPath(origin, destination, numStops)` per ARCHITECTURE.md. Implement `cosineSimilarity` and `lerp` as inline helpers.
- [ ] Test in a throwaway page or via console: call `findPath('kendo', 'regret', 8)`. Print the stops. Verify the path is interesting. Iterate on the vividness weighting until it is.
- [ ] Hand-test 5 routes:
  - `kendo` → `regret`
  - `compiler` → `grief`
  - `loneliness` → `physics`
  - `silicon` → `memory`
  - `bread` → `democracy`
- [ ] If any feel boring or incoherent, tune the vividness floor (currently 0.3) up or down.

## Phase 4: Map view (2 hours)

- [ ] Install `framer-motion`, `d3-shape`, `d3-scale`
- [ ] `src/components/RouteMap.tsx`: takes a list of stops with `[x, y]` coords, renders SVG with:
  - viewBox of `[0, 0, 1000, 600]`
  - Faint dots for ~500 background vocab points (sample uniformly from coords.json — too many points = visual noise)
  - The route as a smooth cubic bezier through the stop points (use `d3.line().curve(d3.curveBumpY)` or `curveCatmullRom`)
  - Stops as larger circles with text labels in mono font
  - Origin and destination styled differently (bigger, labeled `FROM` / `TO` in tracked uppercase)
- [ ] Test with hardcoded stops first. Get the curve looking right before wiring up real data.
- [ ] The route line should draw in via `stroke-dashoffset` animation on mount.

## Phase 5: Landing + routing (1 hour)

- [ ] `src/app/page.tsx`: landing page with the booking form and suggested journeys.
- [ ] `src/components/BookingForm.tsx`: two text inputs and a submit button. On submit, navigates to `/journey/${origin}-to-${destination}`.
- [ ] `src/components/SuggestedJourneys.tsx`: four buttons that link to the suggested routes.
- [ ] `src/app/journey/[slug]/page.tsx`: parses the slug, runs pathfinding (client-side after data loads), renders the map and a placeholder stop list.
- [ ] `src/components/LoadingState.tsx`: full-screen loading with cycling phrases. Show this while the data files are loading on first visit.

## Phase 6: Annotations (1 hour)

- [ ] `src/lib/prompts.ts`: the annotation prompt from ARCHITECTURE.md. Iterate until output sounds good.
- [ ] `src/app/api/annotate/route.ts`: POST endpoint that calls Claude with the prompt, returns JSON, caches by route hash.
- [ ] `src/components/StopList.tsx`: right-rail list of stops. Fetches annotations on mount. Streams them in (or just fetches once and renders).
- [ ] Verify annotations sound good for the five test routes. Iterate the prompt if they sound LLM-flavored.

## Phase 7: Polish (2+ hours)

This is where the project becomes good. Budget aggressively. Don't skip.

- [ ] **Typography**: pick fonts, install (via `next/font` or self-hosted), apply throughout. The display serif should feel decisive.
- [ ] **Color**: pick the accent. Apply to the route line, hover states, the `Book` button. Verify it reads well against the off-white background.
- [ ] **Spacing rhythm**: every page should feel like it was laid out with intent. Generous whitespace. Big margins on desktop.
- [ ] **Copy pass**: every word on screen. Landing subhead, button labels, loading phrases, empty states, error messages. Cut anything that sounds like generic SaaS copy. Read it out loud.
- [ ] **Animation pass**: stop-by-stop fade-in of the stop list. Route line stroke animation. Hover lifts. None of it should call attention to itself.
- [ ] **Edge cases**: word not in vocab → fallback to nearest in-vocab word, show a small notice ("routing from `regretful`"). Both words same → friendly error. Empty submit → form validation.
- [ ] **Meta tags**: `og:image`, `og:title`, `og:description` for shareability. Generate a default OG image (just the title in a poster style).
- [ ] **README**: write the public-facing README explaining what the project is, how to run it locally, and linking to the live demo.

## Phase 8: Final deploy + verify (30 min)

- [ ] Final commit, push, deploy to production
- [ ] Open the live URL on Chrome, Safari, Firefox. Verify all suggested journeys work. Verify URL sharing works.
- [ ] Open on mobile. Verify it's at least usable. Doesn't have to be perfect.
- [ ] Run Lighthouse. Aim for 90+ on performance, 100 on accessibility.
- [ ] Take a screenshot for the application write-up.

## Done.

If you have time left, the next thing to add is the stop detail panel (Phase 4 in ARCHITECTURE.md). Everything else is in the "with another 10 hours" section of the write-up.
