# Architecture

Technical reference. Read alongside `PROJECT.md`.

## Repository layout

```
latent-tourism/
├── PROJECT.md              # what we're building
├── CLAUDE.md               # how to work in this repo
├── ARCHITECTURE.md         # this file
├── TASKS.md                # ordered build list
├── README.md               # public-facing, for the reviewer
├── precompute/
│   ├── build_vocab.py      # produces wordlist + filters
│   ├── embed.py            # produces embeddings.bin
│   ├── project.py          # produces coords.json via UMAP
│   ├── vividness.py        # produces vividness.json
│   └── requirements.txt
├── public/
│   └── data/               # output of the precompute step
│       ├── vocab.json
│       ├── embeddings.bin
│       ├── coords.json
│       └── vividness.json
├── src/
│   ├── app/
│   │   ├── page.tsx                  # landing
│   │   ├── journey/[slug]/page.tsx   # route view, slug = "kendo-to-regret"
│   │   ├── api/annotate/route.ts     # POST endpoint for annotations
│   │   └── layout.tsx
│   ├── components/
│   │   ├── BookingForm.tsx
│   │   ├── LoadingState.tsx
│   │   ├── RouteMap.tsx
│   │   ├── StopList.tsx
│   │   └── SuggestedJourneys.tsx
│   └── lib/
│       ├── pathfinder.ts             # core algorithm
│       ├── data-loader.ts            # loads precomputed artifacts
│       ├── prompts.ts                # annotation prompt
│       └── types.ts
├── package.json
├── tailwind.config.ts
└── next.config.js
```

## Data formats

### `vocab.json`

```json
["the", "and", "a", "kendo", "regret", ...]
```

Length: ~10,000. Order matters — all other artifacts are indexed by position.

### `embeddings.bin`

Flat float32 buffer. Shape: (vocab_length, 768). Row `i` is the embedding for `vocab[i]`. Use `fetch` + `arrayBuffer` + `Float32Array` to load in the browser.

Approximate size: 10000 × 768 × 4 bytes = 30 MB raw, ~10 MB gzipped. Vercel serves this as a static file.

### `coords.json`

```json
[[0.234, 0.891], [0.456, 0.122], ...]
```

Length matches vocab. Each entry is `[x, y]` in normalized [0, 1] coordinates. Output of UMAP fit on the embeddings, then min-max normalized.

### `vividness.json`

```json
[0.02, 0.04, 0.91, 0.87, ...]
```

Length matches vocab. Higher = more interesting stop.

## Pathfinding algorithm (TypeScript)

```typescript
function findPath(
  origin: string,
  destination: string,
  numStops: number = 8
): PathStop[] {
  // 1. Look up origin and destination indices
  const originIdx = lookupOrFallback(origin);
  const destIdx = lookupOrFallback(destination);

  // 2. Get their embeddings
  const originVec = getEmbedding(originIdx);  // Float32Array(768)
  const destVec = getEmbedding(destIdx);

  // 3. Compute target positions along the line
  // numStops includes endpoints, so numStops-1 intervals, numStops-2 intermediate points
  const stops: number[] = [originIdx];
  const usedIndices = new Set<number>([originIdx, destIdx]);

  for (let i = 1; i < numStops - 1; i++) {
    const t = i / (numStops - 1);
    const target = lerp(originVec, destVec, t);  // Float32Array(768)

    // 4. Find the best word for this position
    const bestIdx = findBestStop(target, usedIndices);
    stops.push(bestIdx);
    usedIndices.add(bestIdx);
  }

  stops.push(destIdx);
  return stops.map(idx => buildStop(idx));
}

function findBestStop(
  target: Float32Array,
  usedIndices: Set<number>
): number {
  let bestIdx = -1;
  let bestScore = -Infinity;

  for (let i = 0; i < VOCAB_SIZE; i++) {
    if (usedIndices.has(i)) continue;

    const vec = getEmbedding(i);
    const similarity = cosineSimilarity(vec, target);
    const score = similarity * (0.3 + 0.7 * vividness[i]);
    // 0.3 floor so vividness 0 isn't a full veto

    if (score > bestScore) {
      bestScore = score;
      bestIdx = i;
    }
  }

  return bestIdx;
}
```

Approximate runtime on a 2024 laptop: 50–80 ms for an 8-stop path over 10K vocab. Acceptable; no need for ANN indexing at this scale.

## Annotation prompt

Lives in `src/lib/prompts.ts`. Draft:

```typescript
export function buildAnnotationPrompt(stops: string[]): string {
  return `You are writing travel notes for a tourist visiting concepts.

The traveler is taking a journey from "${stops[0]}" to "${stops[stops.length - 1]}".
The full route passes through these stops, in order:

${stops.map((s, i) => `${i + 1}. ${s}`).join('\n')}

For each stop, write one sentence (max 18 words) explaining why this word sits where it does on the path between "${stops[0]}" and "${stops[stops.length - 1]}".

The voice should be grounded but slightly literary. Like good travel writing about a place you actually went. Avoid:
- "In a sense" / "ultimately" / "fundamentally" / "essentially"
- Restating the word ("This is the place where...")
- Mystical or sweeping language
- Definitions

Return JSON only, no other text:
{
  "annotations": [
    { "stop": "kendo", "note": "..." },
    { "stop": "...", "note": "..." }
  ]
}`;
}
```

Iterate this. The first version will be too poetic. Strip until it sounds like a person.

## API route

`src/app/api/annotate/route.ts`:

- POST endpoint
- Body: `{ stops: string[] }`
- Calls Claude with the annotation prompt
- Returns the parsed JSON
- Cache by route hash (in-memory Map is fine for v1; if scaling, move to Vercel KV)

Use `claude-sonnet-4-6` for cost efficiency. The prompt is short, the output is short, latency should be 1–2 seconds.

## URL routing

Routes are URLs. Format: `/journey/kendo-to-regret`. Slugs are origin and destination joined by `-to-`. This means:

- URLs are shareable and bookmarkable
- The route page can server-render the initial HTML with the path computed in a Node-side helper
- Returning to a URL re-runs pathfinding deterministically (same vocab, same algorithm → same path)

Handle the case where the slug parses to invalid words. Show a friendly fallback page.

## Performance budget

- Landing page: first paint under 1.5s on a fast connection
- Data load: under 2s for the 10MB gzipped bundle
- Pathfinding: under 100ms
- Annotation API call: under 2s
- Total time from "Book" click to fully rendered route: under 4s in the worst case

## Deployment

- Vercel
- Single project, no separate backend
- Static assets in `/public/data/` are served by Vercel's CDN
- API route runs as a Vercel function
- Env var: `ANTHROPIC_API_KEY`

## Local dev

```bash
cd precompute
pip install -r requirements.txt
python build_vocab.py    # writes vocab.json
python embed.py          # writes embeddings.bin (takes 5-10 min on CPU)
python project.py        # writes coords.json (takes 2-3 min)
python vividness.py      # writes vividness.json (fast)

cd ..
npm install
npm run dev
```
