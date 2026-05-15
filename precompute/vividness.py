"""
Compute a per-word vividness score in [0, 1].

Vividness biases the pathfinder toward interesting stops. A pure-similarity walk
produces near-synonyms at every step; vividness lets routes bend through territory
that's worth visiting.

Two components:

1. A Gaussian bell over Zipf frequency. Mid-frequency words score highest. Very
   common ("thing", "way") and very rare ("metonymy") words are penalized.

2. A proper-name veto. Given names sit squarely in the mid-frequency band, so the
   bell alone scores "kenny", "derek", "kevin" as highly as "monsoon" — and a
   route that detours through someone's first name reads as broken. We zero the
   vividness of any word in NLTK's names corpus, minus an allowlist of names
   whose common-noun sense dominates ("grace", "hope", "rose", "dawn"...).

   Names stay in the vocabulary — a user can still route to "kevin" — they just
   never get chosen as an interesting waypoint.

Output: ../public/data/vividness.json
Format: [float, float, ...] of length vocab_size, indexed identically to vocab.json.
"""

import json
import math
from pathlib import Path

import nltk
from wordfreq import zipf_frequency

DATA = Path(__file__).parent.parent / "public" / "data"
VOCAB_PATH = DATA / "vocab.json"
OUTPUT = DATA / "vividness.json"

CENTER = 4.5  # peak Zipf — where vividness is maximal
WIDTH = 1.0   # standard deviation of the bell

# Names whose everyday-noun sense is the one a traveler would expect to land on.
# Subtracted from the name veto so routes can still pass through them.
NAME_ALLOWLIST = {
    "grace", "hope", "joy", "faith", "charity", "rose", "dawn", "summer",
    "autumn", "april", "may", "june", "art", "sky", "star", "river", "brook",
    "iris", "ivy", "olive", "pearl", "ruby", "violet", "jasmine", "lily",
    "daisy", "holly", "amber", "crystal", "melody", "harmony", "hazel", "sage",
    "jade", "coral", "fern", "heath", "robin", "reed", "hunter", "mark",
    "will", "ray", "rich", "miles",
}


def bell(zipf: float) -> float:
    """Gaussian-shaped bell centered at CENTER with width WIDTH."""
    return math.exp(-((zipf - CENTER) ** 2) / (2 * WIDTH ** 2))


def load_name_set() -> set[str]:
    """Lowercased given names from NLTK, minus the common-noun allowlist."""
    nltk.download("names", quiet=True)
    from nltk.corpus import names

    return {w.lower() for w in names.words()} - NAME_ALLOWLIST


def main() -> None:
    with VOCAB_PATH.open(encoding="utf-8") as f:
        vocab: list[str] = json.load(f)

    name_set = load_name_set()

    scores: list[float] = []
    vetoed = 0
    for word in vocab:
        if word in name_set:
            scores.append(0.0)
            vetoed += 1
            continue
        z = zipf_frequency(word, "en")
        scores.append(round(bell(z), 4))

    with OUTPUT.open("w", encoding="utf-8") as f:
        json.dump(scores, f)

    print(f"wrote {len(scores)} vividness scores to {OUTPUT}")
    print(f"vetoed {vetoed} proper names")

    # Sanity check: print a few examples.
    samples = ["kendo", "regret", "thing", "way", "compiler",
               "kenny", "kevin", "grace", "monsoon"]
    print("\nSamples:")
    for s in samples:
        if s in vocab:
            idx = vocab.index(s)
            print(f"  {s:14s} → {scores[idx]:.3f}")


if __name__ == "__main__":
    main()
