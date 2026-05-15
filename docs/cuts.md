# Cuts

Things we considered building, didn't, and the reason in each case.

The Activate brief is explicit: "A small thing done well beats a big thing done badly. Every time." This document is the discipline. Each cut is a choice, and each choice is the reason the v1 ships.

## Cut: User accounts, auth, saved journeys

URLs are saved journeys. `/journey/kendo-to-regret` is bookmarkable. Anything more is a feature in service of itself.

## Cut: Vector database

The whole vocabulary is 10K × 768 floats. That's 30MB raw, 10MB gzipped, well under the size of a typical hero image. Shipping it as a static file is faster, cheaper, and simpler than running Pinecone or pgvector. The lookups are dot products in a `Float32Array`; you don't need an ANN index for ten thousand rows.

A vector DB makes sense at 10M rows, not 10K. This project will never need 10M rows. If it does, that's a different product.

## Cut: Runtime embedding model

Considered running `bge-small` in the browser via transformers.js, so users could type any word and have it embedded on the fly. Decided against it: the model adds ~30MB to first-load, the inference is slower than a static lookup, and the gain (out-of-vocab handling) is solvable with a fallback to nearest in-vocab word.

If the project grows past 10K vocab or wants to embed phrases, in-browser embedding becomes worthwhile. Not yet.

## Cut: 3D visualization

The temptation is real. A 3D embedding space looks impressive. But 3D rotation as an interaction stops being useful after about 15 seconds, and the route geometry — the bezier curves, the airline-map metaphor — only works in 2D. 3D would be a tech demo masquerading as a feature.

## Cut: Customizable journey length

Considered "economy / business / first class" with 5 / 10 / 20 stops. Cut to one fixed length of 8. Reasoning: every length has trade-offs (5 is short, 20 is overwhelming), and the right default is more valuable than a knob. 8 stops keeps the map readable, the annotation call cheap, and the reading time comfortable.

A future version with multiple lengths is on the roadmap. Not at the cost of v1.

## Cut: A "compare two routes" view

Beautiful idea — would have been my favorite feature. Cut because it requires running pathfinding twice, deciding on a visual language for "two routes on the same map," and writing UX for the comparison itself. That's a project on its own. It moved to the roadmap.

## Cut: Mobile-perfect

Built desktop-first. The map view doesn't translate cleanly to mobile portrait — the route gets squished, the labels overlap, the side rail competes with the map for space. v1 is usable on mobile but not designed for it.

This is a defensible cut: the reviewers will mostly open the link on a laptop. A mobile redesign is the kind of polish that costs hours and adds nothing to the core demo.

## Cut: Multilingual vocab

The first principle of internationalization is "do it from the start." We didn't, deliberately. Hindi, Tamil, Indic-language routes will produce wildly different and culturally interesting paths — but each language needs its own vocabulary build, its own UMAP fit, its own vividness function. Multiplies complexity by N languages with no improvement to the English experience.

Adding Hindi is the first thing on the roadmap. It's worth doing right.

## Cut: A "favorite journeys" feature

Same reason as accounts. The URL is the favorite. Bookmarking is the feature.

## Cut: Server-side embedding for unknown words

If a user types `homeostasis` and it's not in the vocab, the current behavior is to fall back to the nearest in-vocab word. Considered: keep an API endpoint that embeds unknown words on the server and finds their nearest vocab neighbor. Cut because the fallback is good enough, the API call adds latency, and "your word wasn't in the dictionary, we routed from the closest one" is a perfectly fine UX message.

## Cut: Anything generative

No image generation. No music generation. No video. The aesthetic comes from typography and curves, not from generated art. Anything generative would dilute the "travel app, not AI demo" framing.

## Cut: Anything agentic

No multi-step LLM call. No tool use. No autonomous exploration. The LLM has exactly one job: write annotations for a pre-computed list. The structure of the experience comes from the algorithm, not from a model planning its way through.

## Cut: Logo, brand, marketing pages

The project's name is on the page. That's the brand. A logo would be premature optimization.

## The general principle

Every feature in this list was something one of us wanted to build at some point. The discipline isn't "is this idea good?" — most of them are good ideas. The discipline is "does this make the v1 better, or does it just make the v1 bigger?"

The v1 is small. That's the point.
