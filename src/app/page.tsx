import { BookingForm } from "@/components/BookingForm";
import { SuggestedJourneys } from "@/components/SuggestedJourneys";

/**
 * Landing. A single centered composition on map paper. The typography is the
 * hero — no image, no illustration.
 */
export default function Home() {
  return (
    <main className="map-paper relative min-h-screen overflow-hidden">
      <div className="relative mx-auto flex min-h-screen max-w-2xl flex-col justify-center px-6 py-20">
        <header>
          <p className="label flex items-center gap-2">
            <span className="inline-block h-1.5 w-1.5 rounded-full bg-accent" />
            Latent Tourism — est. in semantic space
          </p>
          <h1 className="font-display mt-5 text-6xl leading-[0.95] text-ink sm:text-7xl">
            A travel app for
            <br />
            the embedding space.
          </h1>
          <p className="mt-6 max-w-md text-lg leading-relaxed text-ink-muted">
            Name two words. We chart the eight-stop route between them and tell
            you what each stop is doing on the way.
          </p>
        </header>

        <section className="mt-12">
          <BookingForm />
        </section>

        <div className="my-9 h-px w-full bg-rule" />

        <SuggestedJourneys />

        <footer className="mt-16">
          <p className="text-sm leading-relaxed text-ink-muted/80">
            The route runs through ~10,000 mid-frequency English words, picked
            to favor stops worth visiting. Annotations are written on arrival.
          </p>
        </footer>
      </div>
    </main>
  );
}
