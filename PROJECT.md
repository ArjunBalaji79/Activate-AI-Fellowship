# Latent Space Tourism

A travel app for the embedding space. You book a journey between two concepts. The app plots a route through semantic space, shows you the stops, and tells you why each one is on the way.

This is the master spec. Read all of this before writing any code. Other files in this repo (`CLAUDE.md`, `ARCHITECTURE.md`, `TASKS.md`) extend this one — don't read them as substitutes.

---

## The pitch

`kendo → regret`. `compiler → grief`. `loneliness → physics`.

The user types an origin and a destination. The app computes a path through a precomputed vocabulary of ~10,000 mid-frequency English words, weighted to prefer interesting stops over boring ones. The path is rendered as an airline-style route map, with each stop labeled and annotated by an LLM with a single line explaining why this word lives on the path between those two ideas.

The aesthetic commitment is total: this is a travel app. Not an "embedding visualizer." Not a "semantic search tool." A travel app. Loading copy reads "Plotting route through semantic space." Stops have "arrival" annotations. The user "books" a journey.

---

## What we're optimizing for

This project is being built for a fellowship application that explicitly scores on four axes:

1. **Taste** — why this and not something else, what got left out
2. **Judgment** — smallest version that's still interesting, no over-scoping
3. **Shipping ability** — it works, someone can click it
4. **Originality** — the reviewers will see a lot of submissions, this should surprise them

The reviewers are senior AI engineers and investors who think about embedding spaces every day. The goal is not to teach them what an embedding is. The goal is to give them a new piece of *intuition* about a thing they already understand abstractly. The way to do that is to make the space walkable.

Corollary: this is not a tech demo. It is an experience. UI craft is load-bearing.

---

## Core mechanic

### Pathfinding

Naive interpolation between two embeddings + nearest-neighbor lookup at each step produces boring routes — most stops are unremarkable function words or near-synonyms of the origin.

The route should bend through interesting territory. Algorithm:

1. Embed origin and destination using a local sentence-transformer model (`all-mpnet-base-v2`, 768 dims).
2. Compute the straight-line direction vector in embedding space.
3. For N intermediate stops (default N=6, so 8 stops including endpoints), walk fractionally along the line.
4. At each fractional position, instead of taking the *nearest* word, take the word that maximizes a curiosity-weighted score:
   - `score = cosine_similarity(word, target_position) * vividness(word)`
   - Vividness is a precomputed per-word scalar — see below
5. Enforce no-repeat: a word can't appear twice in one journey. Penalize words too close to already-chosen stops.

### Vividness

A per-word scalar in [0, 1] computed once at precompute time. Higher = more interesting to land on.

Compute as a weighted sum of:
- **Frequency band**: mid-frequency words score highest. Very common words ("the", "thing", "some") score near 0. Very rare words also penalized (they create incoherent journeys). Use Zipf frequency from the `wordfreq` package; target band is roughly Zipf 3.5–5.5.
- **Concreteness proxy**: prefer nouns and concrete verbs over function words. Cheap approximation: words that aren't in a stopword list and aren't purely grammatical.
- **POS prior** (optional): if we tag the vocabulary, weight nouns highest, then verbs, then adjectives.

Keep this simple. The Zipf band alone gets you 80% of the way.

### Annotations

After the route is computed, send the full list of stops to Claude in one call. Prompt asks for a one-line annotation per stop explaining why this word sits on the path from origin to destination. Annotations should be grounded but slightly literary — this is travel writing, not a dictionary entry.

Cache annotations by route hash. The same `kendo → regret` route should never re-call the API.

---

## Architecture

Static-first. The entire app should deploy to Vercel as a single Next.js project, with no separate backend service.

### Precompute step (runs once, offline)

A Python script in `/precompute/` that:

1. Loads a wordlist of ~10,000 mid-frequency English words (source: `wordfreq` top-N, filtered).
2. Computes sentence-transformer embeddings for each word.
3. Computes UMAP projection to 2D for the map view (one fit on the full vocabulary).
4. Computes vividness scores.
5. Writes everything to `/public/data/`:
   - `vocab.json` — list of words, length ~10K
   - `embeddings.bin` — float32 buffer, shape (10000, 768), flattened
   - `coords.json` — list of [x, y] pairs, normalized to [0, 1]
   - `vividness.json` — list of floats, length 10K

The frontend reads these files on first load (~30MB total, gzipped to ~10MB) and does pathfinding in the browser. No runtime embedding computation.

### Runtime (in browser)

1. User submits origin + destination.
2. If either word is in the vocab, use its precomputed embedding. If not, **fall back gracefully** — find the closest in-vocab word and tell the user we're routing from `regretful` instead of `regretfully`.
3. Compute the path in JS (it's just dot products + argmax over a 10K × 768 matrix — fast, no WebGPU needed, ~50ms).
4. Render the map and stop list immediately with placeholder annotations.
5. Fire one Claude API call (server-side via a Next.js route handler) for the annotations. Stream them in as they arrive.

### Why this architecture

- **One deploy.** Vercel only.
- **No vector DB.** The whole vocab is small enough to live in memory.
- **Fast.** No server round-trip for the path itself.
- **Cheap.** Only LLM calls are the annotations, which are cached aggressively.
- **Demoable offline.** The map renders even if the API is down; you just lose the prose.

---

## UI

The aesthetic reference is **airline + late-90s travel agency print** crossed with **contemporary Swiss minimalism**. Reference touchstones:

- Lufthansa's old route maps (the curve aesthetic)
- Linear.app's typography discipline
- The first version of Pitch.com
- Cabin Magazine for the print-poster vibe

### Pages / states

**1. Landing**

A single centered composition. Large serif typography for the title (`Latent Tourism`). One sentence of subhead in a clean sans. Two input fields, labeled `From` and `To`, in a horizontal layout. A `Book` button. Below the inputs: four suggested journeys as small text buttons (`kendo → regret`, `compiler → grief`, `loneliness → physics`, `silicon → memory`).

Background: off-white (#FAFAF7 or similar), or a very faint gridded pattern reminiscent of map paper. No hero image. The typography is the hero.

**2. Loading**

After submit. Full-screen, centered. Single line of text that animates through phrases:
- "Plotting route through semantic space..."
- "Calibrating between concepts..."
- "Surveying the territory..."

Subtle progress indicator. Should feel like 2–3 seconds even if compute is faster — the loading state earns the journey.

**3. Map view**

The main view. Layout:
- Top bar: `kendo → regret` shown as a header with a small "new journey" button.
- Center: SVG map. The 2D UMAP projection of the vocabulary rendered as faint dots. The route's stops rendered as larger, labeled points connected by a smooth curve (cubic bezier, not straight lines — this is critical for the airline aesthetic).
- Right rail (or bottom on mobile): an ordered list of the stops, each as a small card with the word and its annotation.
- Each stop is clickable. Clicking centers the map on that stop and highlights its annotation.

**4. Stop detail (optional, if time)**

Sliding side panel. Shows the word, its three nearest neighbors in the embedding space, and the annotation. A button to "stay here" and explore the neighborhood.

### Typography

- **Display**: a serif with character. `Fraunces`, `Tiempos`, or `Söhne Breit` if you have it. Bold weights.
- **Body / UI**: a clean grotesque. `Inter`, `Söhne`, or `Geist`. Use sparingly.
- **Mono** (for word labels on the map): `JetBrains Mono` or `Geist Mono`.

Don't use more than three typefaces total. Don't use Google Fonts' default font stacks. Self-host or use a font CDN with proper preload.

### Color

Restrained palette. Off-white background, near-black text, one accent color for the route line and active states. Suggested accent: a warm coral or a deep teal — pick one and commit. No gradients. No glassmorphism. No drop shadows except the lightest possible on cards.

### Animation

Framer Motion. Subtle. The route line draws in stroke-dashoffset style when the map loads. Stops fade in sequentially as their annotations arrive. Hover states are tiny — 100ms, 2px lift max.

The animation taste rule: if you have to ask whether it's too much, it is.

---

## Stack

- **Frontend**: Next.js 15 (App Router), TypeScript, Tailwind CSS v4
- **Animation**: Framer Motion
- **SVG manipulation**: D3 (just `d3-shape` for the bezier curves and `d3-scale` for projection, no need for the full library)
- **Embeddings (precompute only)**: `sentence-transformers`, `all-mpnet-base-v2`
- **Projection (precompute only)**: `umap-learn`
- **Wordlist (precompute only)**: `wordfreq`
- **LLM (runtime, server route only)**: `@anthropic-ai/sdk`, Claude Sonnet 4.6 or 4.7
- **Deploy**: Vercel
- **Env**: `ANTHROPIC_API_KEY` set in Vercel dashboard. That's the only secret.

---

## Anti-goals — explicit list of things we are NOT building

- User accounts, auth, saved journeys (URL-share is enough)
- Vector database, anything that runs an embedding model at runtime
- 3D visualization (2D only)
- Mobile-perfect (desktop-first, mobile passable)
- Multilingual vocabulary (English only)
- Customizable journey length (fixed at 8 stops for v1)
- Detours / sub-neighborhoods (main route only)
- A "compare two journeys" view
- Anything blockchain, anything multi-model agentic, anything generative-image

If during build you find yourself reaching for one of these, stop. The brief says "small thing done well beats big thing done badly." This is the cut list.

---

## What we'd do with another 10 hours (for the write-up, do not build)

- Detour generation through vivid sub-neighborhoods
- "Stay here" mode — explore any stop's neighborhood as a sub-map
- Different journey "classes" — economy (5 stops), business (10), first (20 with detours)
- Comparative journeys: see how `kendo → regret` differs across two different embedding models
- A "weekly route" — a curated journey shipped to email subscribers

These should appear in the write-up's "with another 10 hours" section. Including them signals vision; building them blows the budget.

---

## Success criteria for v1

The reviewer clicks the live link. They see the landing page in under 2 seconds. They click `kendo → regret` (a suggested journey). They see a loading state for 2–3 seconds. They see a beautiful map with a curved route and 8 labeled stops. Each stop has a one-line annotation that sounds smart. They click another suggested journey. They type their own. They share the URL.

That's the bar. Everything else is a bonus.
