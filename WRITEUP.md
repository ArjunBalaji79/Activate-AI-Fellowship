# Write-up

The 300-word submission for the "Short Write-up" field. Paste the section
below directly.

---

**What I built**

Latent Tourism — a travel app for the embedding space (live at
latent-tourism.vercel.app). You name two words; it routes you through eight
stops in semantic space, drawn as a glowing airline map over a star-field of
10,000 words, each stop annotated by Claude with one line on why it sits where
it does.

**Why**

People who work with embeddings think about the space constantly, but as a
mathematical object. I wanted to make it walkable — a place, not a plot. The
framing as a *travel app* does the work; it is not a "visualizer." The category
I deliberately avoided is the obvious LLM wrapper: here the model only writes
the captions, and the structure comes entirely from the algorithm.

The taste lives in three decisions. Routing on `cosine × vividness`, so paths
bend through interesting territory instead of the generic middle. A diversity
gate, so a route is eight real places and not `suffer / suffering / suffered`.
And projecting each journey into its own frame, so the route reads as a clean
arc rather than a UMAP tangle.

**With another 10 hours**

Detours — branch lines into vivid sub-neighborhoods. A "stay here" mode that
turns any stop into its own map. And comparison journeys: the same route
computed across two embedding models, where the disagreement is the point.

**What I cut**

3D (a tech demo pretending to be a feature). Accounts — the URL is the saved
journey. A vector database — 10,000 words fit in a Float32Array. Runtime
embedding, multilingual vocab, adjustable journey length. Each was a good idea;
none made the v1 better, only bigger.
