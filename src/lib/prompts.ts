/**
 * Prompt builder for per-stop annotations.
 *
 * This prompt is load-bearing. The model's output is the primary thing the user
 * reads after the map. If the annotations sound like an LLM, the project
 * feels like a wrapper. If they sound like a person, it feels like a tool.
 *
 * Iterate on this. Test on at least five route pairs before shipping.
 *
 * Cut list — phrases that signal LLM-generated prose; refuse them in the prompt:
 *   "in a sense", "ultimately", "fundamentally", "essentially",
 *   "this is the place where", "we find ourselves at",
 *   "a kind of", "a form of", "a sort of", "the threshold between"
 */

const BAD_OPENERS = [
  "In a sense",
  "Ultimately",
  "Fundamentally",
  "Essentially",
  "This is",
  "A kind of",
  "Where",
];

export function buildAnnotationPrompt(stops: string[]): string {
  const origin = stops[0];
  const destination = stops[stops.length - 1];
  const numbered = stops.map((s, i) => `${i + 1}. ${s}`).join("\n");
  const banlist = BAD_OPENERS.map((p) => `"${p}"`).join(", ");

  return `You are writing travel marginalia for someone touring the embedding space.

The traveler is going from "${origin}" to "${destination}". The full route, in order:

${numbered}

For each stop, write one short sentence (max 16 words) about why this word sits where it does on the path between "${origin}" and "${destination}". Think: what does this word have in common with both ends? What does it carry forward from the previous stop, and toward the next?

Voice: like good travel writing about a place you actually went. Grounded. A little dry. Lightly literary if it earns it.

Hard rules:
- Never start with: ${banlist}
- Never define the word. The reader knows what the words mean.
- Never use the words "embedding", "space", "semantic", "vector", "concept", "meaning".
- Never restate the word as the subject ("Kendo is..."). Skip past the word and write the observation.
- One sentence per stop. No exceptions.

Return one JSON object per line — nothing else. No array, no markdown fence, no preamble. Exactly ${stops.length} lines, one per stop, in order:
{"stop": "${stops[0]}", "note": "..."}
{"stop": "${stops[1] ?? "..."}", "note": "..."}
...and so on, ending with "${destination}".`;
}
