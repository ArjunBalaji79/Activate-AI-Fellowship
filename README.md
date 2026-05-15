# Latent Tourism

A travel app for the embedding space.

You book a journey between two concepts. The app plots a route through semantic space, shows you the stops along the way, and tells you why each one is on the path.

`kendo → regret`. `compiler → grief`. `loneliness → physics`.

**Live demo:** [latent-tourism.vercel.app](https://latent-tourism.vercel.app)

---

## What this is

An embedding space contains, by some accounts, the shape of meaning itself. Words sit at points; nearness encodes similarity; directions encode relationships. People who work with embedding models think about this space constantly, but mostly as a mathematical object. This project treats it as terrain.

The mechanic is simple. You pick an origin word and a destination word. The app computes a path through ~10,000 mid-frequency English words, weighted to prefer interesting stops over boring ones. Each stop gets a one-line annotation from Claude explaining why this word sits where it does on the path from one idea to the other.

The route is rendered as an airline map. The aesthetic is borrowed from old Lufthansa schedule books.

---

## How it works

**Precompute (offline, runs once):**

A Python script builds a vocabulary of ~10K English words filtered by frequency, embeds each word using `all-mpnet-base-v2`, projects the embeddings to 2D via UMAP, and computes a per-word vividness score (a Gaussian over the Zipf frequency distribution, peaking at mid-frequency words). All four artifacts are written as static files.

**Runtime (in browser):**

The frontend loads the static artifacts (~10 MB gzipped), embeds the user's origin and destination by lookup, and computes the path. For each of 8 stops, it walks fractionally along the straight line in embedding space, then picks the word that maximizes `cosine_similarity × vividness`. A single Claude API call produces the annotations.

No vector database. No runtime embedding. The whole vocab lives in a Float32Array.

**Pathfinding:** ~50ms on a modern laptop. **Total time** from booking to map: ~3 seconds, mostly the annotation call.

---

## Tech

- Next.js 15, TypeScript, Tailwind v4
- `sentence-transformers/all-mpnet-base-v2` for embeddings (precompute)
- `umap-learn` for 2D projection
- `wordfreq` for vocabulary filtering
- `d3-shape` for the route curves
- Framer Motion for animation
- Anthropic API (Claude Sonnet) for annotations
- Vercel for deployment

---

## Local dev

```bash
# precompute (one time, ~10 min on CPU)
cd precompute
pip install -r requirements.txt
python build_vocab.py
python embed.py
python project.py
python vividness.py

# run the app
cd ..
npm install
echo "ANTHROPIC_API_KEY=your-key-here" > .env.local
npm run dev
```

---

## Notes

This was built in one sitting as the vibe-code project for the Activate AI Fellows Summer 2026 application.

The choice of mid-frequency vocabulary matters more than I expected. Pull from the top 5,000 words and most routes pass through `thing`, `way`, `time`. Pull from the long tail and routes pass through `metonymy` and `extemporaneous`. The Zipf 3.5–6.5 band hits the sweet spot where journeys read as essays, not dictionaries.

The vividness weighting was the second-biggest taste call. A pure-similarity walk produces near-synonyms at every stop. A pure-vividness walk produces incoherent jumps. The score `similarity × (0.3 + 0.7 × vividness)` keeps the path on-route while letting the route bend through territory worth visiting.

The annotation prompt went through six versions. Early ones produced "in a sense, this is the threshold between..." Final version produces things that read like marginalia. The cut list of phrases to ban grew with each iteration.

---

## License

MIT.
