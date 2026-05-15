import type { Metadata } from "next";
import Link from "next/link";

import { JourneyView } from "@/components/JourneyView";

/**
 * A journey URL is `/journey/<origin>-to-<destination>`. The slug is the
 * shareable, bookmarkable form of a route — returning to it re-runs the
 * deterministic pathfinder and produces the identical journey.
 */

interface RouteParams {
  params: Promise<{ slug: string }>;
}

/** Split a slug into its two endpoint words, or `null` if it's malformed. */
function parseSlug(
  slug: string,
): { origin: string; destination: string } | null {
  const parts = decodeURIComponent(slug).split("-to-");
  if (parts.length !== 2) return null;

  const origin = parts[0].toLowerCase().replace(/[^a-z]/g, "");
  const destination = parts[1].toLowerCase().replace(/[^a-z]/g, "");
  if (!origin || !destination) return null;

  return { origin, destination };
}

export async function generateMetadata({
  params,
}: RouteParams): Promise<Metadata> {
  const { slug } = await params;
  const parsed = parseSlug(slug);
  if (!parsed) {
    return { title: "Route not found · Latent Tourism" };
  }

  const title = `${parsed.origin} → ${parsed.destination} · Latent Tourism`;
  const description = `An eight-stop route from ${parsed.origin} to ${parsed.destination}, plotted through the embedding space.`;
  return {
    title,
    description,
    openGraph: { title, description },
    twitter: { card: "summary_large_image", title, description },
  };
}

export default async function JourneyPage({ params }: RouteParams) {
  const { slug } = await params;
  const parsed = parseSlug(slug);

  if (!parsed) {
    return <MalformedRoute />;
  }

  return (
    <JourneyView origin={parsed.origin} destination={parsed.destination} />
  );
}

function MalformedRoute() {
  return (
    <main className="dark-stage flex min-h-screen items-center justify-center bg-space px-6">
      <div className="max-w-md text-center">
        <p className="label">Unreadable ticket</p>
        <h1 className="font-display mt-4 text-3xl text-ink-bright">
          That route doesn&rsquo;t parse.
        </h1>
        <p className="mt-3 text-ink-dim">
          A journey link looks like{" "}
          <span className="word-mono text-ink-bright">
            /journey/kendo-to-regret
          </span>
          . Book a new one from the start.
        </p>
        <Link
          href="/"
          className="mt-7 inline-block bg-glow px-6 py-3 text-sm font-medium text-space transition-transform duration-100 hover:-translate-y-px"
        >
          Start a new journey
        </Link>
      </div>
    </main>
  );
}
