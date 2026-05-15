# Roadmap

What this becomes with another 10 hours. What it becomes with another 100. Roughly ordered by ratio of interesting to expensive.

## Next 10 hours

**Detour generation.** Once the main route is computed, identify high-vividness sub-neighborhoods within tolerance of each leg and offer 1–2 optional detours per journey. The UI: the main route stays, but tiny branch lines emerge from the stops, leading to side-trip destinations. Click a detour to fold it into the route.

**"Stay here" mode.** Click any stop and the map zooms to its neighborhood, showing the 50 nearest words. Walk those by clicking. Builds the embedding-space-as-place metaphor harder than the route view alone can.

**Comparison mode.** The same `kendo → regret` query, but computed against two different embedding models — `all-mpnet-base-v2` vs `text-embedding-3-large` vs `cohere-embed-v3`. The two routes plotted on the same map, in two colors. The diff is the interesting part: where do the models agree on what lies between two ideas, and where do they disagree?

## Next 100 hours

**Multilingual vocab.** A Hindi route from `मानसून` to `विरह` (monsoon to longing) should produce a different shape than the same idea expressed in English, because the embedding model encodes culture in addition to semantics. With Indic-language embedding models now mature (Sarvam-Embed, IndicBERT-derived models), this is tractable. Cultural cartography.

**Authored routes.** A curator publishes a route — eight stops they picked by hand, with their own annotations — and ships it as a shareable artifact. The product becomes a way to write essays in walking form.

**Route as RSS.** A weekly curated journey lands in your inbox or RSS reader. A travelogue subscription, but for ideas.

**Embedding-model fingerprinting.** Given a corpus of routes computed across N different embedding models, can you reverse-engineer what each model "thinks" about? Where does Cohere route differently from OpenAI? The differences are a probe on training data and architecture.

**Latent transit.** Two users in the same session pick endpoints, the system finds a route from one user's word to the other's. Multiplayer cartography. Probably useless. Definitely fun.

## Things this could become a tool for, with the right framing

- A pedagogy tool for teaching embedding spaces — much sharper than a t-SNE plot
- A writing prompt generator (ask for a route, write the essay that connects the stops)
- A vocabulary expander for non-native speakers (Zipf 4–6 is the band where most adult learning happens)
- An interpretability probe — for a given model, what does its semantic terrain actually look like?

## What this is not, and should not become

- A search interface. The interaction is journey, not query.
- A general-purpose visualization tool. It's a travel app for one specific space.
- A productivity feature. There's nothing to optimize.
- An LLM wrapper. The LLM only writes annotations; the structure comes from the embedding model and the algorithm.

If a feature starts moving the project toward any of those four, it's the wrong feature.
