import Link from "next/link";

/**
 * Four hand-picked journeys. These are the routes the algorithm is tuned
 * against (see docs/pathfinding.md) — they are guaranteed to be interesting,
 * which makes them the right thing to put in front of a first-time visitor.
 */
const SUGGESTED: Array<{ from: string; to: string }> = [
  { from: "kendo", to: "regret" },
  { from: "compiler", to: "grief" },
  { from: "loneliness", to: "physics" },
  { from: "silicon", to: "memory" },
];

export function SuggestedJourneys() {
  return (
    <div>
      <p className="label mb-3">Or take a scheduled departure</p>
      <ul className="flex flex-wrap gap-x-5 gap-y-2.5">
        {SUGGESTED.map(({ from, to }) => (
          <li key={`${from}-${to}`}>
            <Link
              href={`/journey/${from}-to-${to}`}
              className="word-mono group inline-flex items-center gap-1.5 text-sm text-ink-muted transition-colors hover:text-accent"
            >
              <span>{from}</span>
              <span
                aria-hidden
                className="text-ink-muted/50 transition-colors group-hover:text-accent"
              >
                →
              </span>
              <span>{to}</span>
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
