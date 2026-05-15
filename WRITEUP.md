# Write-up (for the form)

This is the 300-word submission for the "Short Write-up" field. Paste this directly.

---

**What I built**

Latent Tourism — a travel app for the embedding space. You enter an origin word and a destination word. The app routes you through eight stops in semantic space, rendered as an airline-style map, with each stop annotated by an LLM explaining why it sits on the path.

**Why this and not something else**

People who work with embedding models think about the space constantly but as a mathematical object. I wanted to make it walkable. The framing as a travel app — not a "visualizer," not a "tool" — does most of the work; the rest is taste in the curves and the typography. The category I deliberately avoided: anything that looks like an obvious LLM wrapper. The reviewers will see fifty of those.

**Smallest version that's still interesting**

I cut everything that wasn't the core walk. No accounts, no sub-neighborhood exploration, no multi-class journeys, no comparison views. One feature: book a journey, see a map. The constraints that mattered: ~10K vocabulary (small enough to ship as a static artifact, large enough for non-trivial paths), 8 stops (long enough to bend, short enough to read), one annotation call (cached aggressively).

**With another 10 hours**

Detour generation through high-vividness sub-neighborhoods. A "stay here" mode that turns any stop into its own sub-map. Comparison journeys across different embedding models — `kendo → regret` reads differently in `all-mpnet-base-v2` than in `text-embedding-3-large`, and showing the diff would be interesting. A weekly curated route, shipped by email.

**What I cut**

3D visualization (cool, distracting). User accounts. A "favorite journeys" feature. Multilingual vocab. Custom journey lengths. Server-side embedding (the static-artifact approach is faster and simpler). Anything that required a vector DB.

---

Word count: 298.
