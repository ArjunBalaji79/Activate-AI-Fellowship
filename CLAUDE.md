# Claude working notes

This file is for Claude (the agent) working in this repo. It is opinionated about how to build, not what to build. Read `PROJECT.md` for what to build.

## How to work in this repo

You are building a single-deploy Next.js app with one precompute step. The build is supposed to take 6–10 hours of agent work. Move fast, but don't take shortcuts on the parts that actually matter (typography, the curve aesthetic of the route, the annotation prompt).

### Order of operations

Build in this order. Do not skip ahead.

1. **Scaffold** the Next.js app, deploy an empty placeholder to Vercel. Get the live URL early. Don't build for two hours and then find out deploy is broken.
2. **Precompute** the vocabulary, embeddings, UMAP coordinates, and vividness scores. Save artifacts to `/public/data/`. This is the only Python in the project. Once done, never touch it again.
3. **Loader**: write the client-side code that loads the precomputed artifacts. Verify load time is acceptable.
4. **Pathfinder**: implement the curiosity-weighted pathfinding in TypeScript. Test it against a few hand-picked routes before any UI exists. Print results to console. Verify `kendo → regret` produces a route that feels right.
5. **Map view skeleton**: render the SVG map with hardcoded points first. Get the curve aesthetic right before wiring up real data.
6. **Wire it up**: connect the pathfinder to the map. The landing → loading → map flow should work end-to-end with no annotations yet.
7. **Annotations**: add the API route, wire up streaming, wire up the right rail.
8. **Polish pass**: typography, animation, copy. This is the longest single phase. Budget at least 2 hours for it.
9. **Deploy** final, verify on the live URL on three browsers.

### Things to get right the first time

These are easy to half-ass and very visible to the reviewer:

- **The curve.** Route lines must be smooth bezier curves, not straight lines or polylines. A straight-line route looks like a graph; a curved route looks like an airline map. This is the single most important visual decision.
- **The typography hierarchy.** Display serif for the title, small uppercase tracked sans for labels, mono for word stops on the map. Get this from the first commit.
- **The accent color.** Pick one. Commit to it everywhere. Don't introduce a second accent later — that's how design rots.
- **The loading state.** It has to feel intentional, not like a spinner you forgot to remove. The phrase-cycling is part of the experience.
- **The annotation prompt.** This is where the LLM either makes the project feel smart or makes it feel like a high-school essay. Iterate on it.

### Things you can defer

- Mobile layout (build desktop-first, hack mobile after everything else works)
- Stop detail panel (nice to have, not required)
- Sharing UI (URL sharing works because of routing; don't build a share button until the rest is done)
- Error states beyond the basics ("word not in vocabulary" with a fallback is enough)
- Analytics, anything not directly visible to the reviewer

### Code style

- TypeScript everywhere on the frontend. No `any` except for the loaded binary buffer.
- Server components by default; client components only where interactivity requires it.
- One component per file. Co-locate components with their routes.
- No state management library. `useState` and URL params are enough.
- Tailwind for styling. No CSS-in-JS, no CSS modules. If a class list gets long, extract a component, not a className constant.
- Comments are for explaining *why*, not *what*. The code should be obvious. The comments should be rare and load-bearing.

### Prompts

The annotation prompt lives in `/src/lib/prompts.ts`. Iterate on it. Test it on 5 different route pairs before settling. The bar: the annotations should sound like they were written by a thoughtful person, not by an LLM trying to sound profound. Cut anything that sounds like "in a sense" or "ultimately" or "fundamentally."

### What done looks like

A live URL on Vercel. The landing page loads in under 2 seconds. A user can click any of the four suggested journeys, see a beautiful map with annotations, share the URL, and come back to the same journey. The codebase is clean enough to skim. The README explains how to run it locally.

That's done. Don't add more.
