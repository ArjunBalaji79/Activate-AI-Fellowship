# Pathfinding

How the route is computed, and why the obvious algorithm is wrong.

## The naive version

Given two embeddings, walk fractionally along the straight line between them. At each fractional position, take the nearest word.

```
for i in 1..N-1:
  t = i / (N - 1)
  target = (1 - t) * origin + t * destination
  stop = argmin_w distance(w, target)
```

This is the algorithm anyone would write first. The problem with it: every stop is the most boring word in its neighborhood. The straight line in embedding space passes through the *densest* region between two concepts, which is where the most generic words live. A route from `kendo` to `regret` ends up routing through `feeling`, `thought`, `experience`, `way`. Every journey looks the same.

The route should bend through interesting territory. That's the design problem.

## Vividness

The fix is a per-word weighting. Some words are intrinsically more interesting to land on than others — they're more specific, more concrete, more evocative. Pure-similarity nearest-neighbor ignores this. We compute a vividness score for each word at build time and use it as a multiplier during pathfinding.

The vividness function is a Gaussian over Zipf frequency, peaked at Zipf 4.5:

```
vividness(w) = exp( -(zipf(w) - 4.5)² / 2 )
```

Why this curve? The Zipf scale is logarithmic — Zipf 7 is "the", Zipf 4.5 is "compiler" or "monsoon", Zipf 2 is "metonymy". A bell at 4.5 favors words that are common enough to be recognized but specific enough to carry weight. Tested against five sweep widths between 0.5 and 2.0; 1.0 produced the best balance.

The score combines similarity and vividness with a floor so vividness 0 isn't a full veto:

```
score(w, target) = cosine_similarity(w, target) × (0.3 + 0.7 × vividness(w))
```

The 0.3 floor matters. Set it to 0 and the algorithm refuses to route through any common word, which produces brittle paths that detour through bizarre rarities. Set it to 0.7 and vividness becomes irrelevant and you're back to nearest-neighbor. 0.3 was found by hand-tuning until the test routes (see below) felt right.

## No-repeat constraint

Once a word is on the route, it can't appear again. Without this constraint, some target positions in the middle of the line are nearest to the origin or destination themselves, and the route degenerates.

Implementation: a `Set<number>` of used indices. Initialize with `{originIdx, destIdx}` and add to it as stops are chosen.

A stronger version of this — penalize words *near* already-chosen stops, not just exact matches — would produce even more diverse routes, but adds a quadratic factor to the per-stop work. Left for the next iteration.

## Why not graph search

A* or Dijkstra over a precomputed nearest-neighbor graph would be more principled — it would consider paths that bend significantly off the straight line, not just paths along it. We chose greedy fractional walks for two reasons:

1. **Predictability.** A greedy walk produces visually clean routes that read as "going somewhere." Graph search routes can zigzag, which reads as confused on the map.
2. **Speed.** Greedy is O(N×K) where N is vocab size and K is stops. Graph search would require precomputing neighbors (O(N²) at build) and runtime search over the graph. Not a problem at 10K vocab, but the savings buy headroom for future features.

The cost: greedy can't take genuinely creative detours. A graph-search version is on the roadmap.

## Performance

On a 2024 MacBook Pro:
- Loading the four artifacts: ~1.2s (network-bound)
- Cosine similarity over 10K × 768 floats: ~3ms per stop
- Total pathfinding for 8 stops: ~30ms
- Annotation call to Claude: ~1.5s (dominant)

The whole "book → render" path is around 2 seconds, mostly the LLM call. The map is interactive immediately; annotations stream in.

## Test routes

Five routes we use to sanity-check changes to the algorithm. If any of these start producing boring or incoherent paths, something has regressed.

- `kendo → regret`: should pass through discipline / practice / failure / lapse
- `compiler → grief`: should pass through translation / interpretation / loss / mourning
- `loneliness → physics`: should pass through silence / observation / law / matter
- `silicon → memory`: should pass through circuit / signal / trace / recollection
- `bread → democracy`: should pass through bakery / market / commons / vote

These were curated by hand. Adding more test routes is cheap; removing one because the algorithm regressed is the failure signal.

## Open questions

- Does using a different embedding template (`"the concept of {word}"` vs the bare word vs `"in a sentence: ... {word} ..."`) change route quality? Initial testing: yes, "the concept of" is best, but a sentence-completion template might be better still.
- Is there a way to make routes feel asymmetric — `A → B` clearly different from `B → A`? Current algorithm produces the same route reversed. The annotations are direction-aware (they're written for the forward path), but the geometry isn't.
- Could we add a "weirdness dial" the user controls? Higher weirdness = higher vividness floor = stranger routes. UX risk: most users won't touch it; the default has to be good.
