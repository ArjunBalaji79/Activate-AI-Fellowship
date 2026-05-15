"""
Build the vocabulary.

Pull mid-frequency English words from `wordfreq`, filter aggressively, write to
`vocab.json`. Order of this list defines the index space for every other
artifact — DO NOT REORDER after embed.py has run.

Target: ~10K words. Output: ../public/data/vocab.json
"""

import json
import re
from pathlib import Path

from wordfreq import top_n_list, zipf_frequency

OUTPUT = Path(__file__).parent.parent / "public" / "data" / "vocab.json"
OUTPUT.parent.mkdir(parents=True, exist_ok=True)


# The Zipf band controls the personality of the journeys.
# Too high (>6.5): everything routes through "thing", "way", "time".
# Too low (<3.5): everything routes through "metonymy", "extemporaneous".
# 3.5–6.5 is the sweet spot where routes read as essays, not dictionaries.
ZIPF_MIN = 3.5
ZIPF_MAX = 6.5

# How wide a net to cast before filtering.
INITIAL_POOL = 50_000

# Reject anything with non-alphabetic characters. No "don't", no "covid-19".
ALPHA_RE = re.compile(r"^[a-z]+$")

# Manual stoplist: words that survive frequency filtering but are useless as stops.
# These are extremely common modal/auxiliary/connective words that pass the Zipf
# cutoff but make every route boring.
STOPLIST = {
    "the", "be", "to", "of", "and", "a", "in", "that", "have", "it",
    "for", "not", "on", "with", "he", "as", "you", "do", "at", "this",
    "but", "his", "by", "from", "they", "we", "say", "her", "she", "or",
    "an", "will", "my", "one", "all", "would", "there", "their", "what",
    "so", "up", "out", "if", "about", "who", "get", "which", "go", "me",
    "when", "make", "can", "like", "no", "just", "him", "know", "take",
    "into", "your", "some", "could", "them", "see", "other", "than",
    "then", "now", "look", "only", "come", "its", "over", "think",
    "also", "back", "after", "use", "two", "how", "our", "work", "first",
    "well", "way", "even", "new", "want", "any", "these", "give", "day",
    "most", "us", "is", "are", "was", "were", "been", "being", "had",
    "has", "did", "does", "doing", "going", "got", "gotten", "made",
    "making", "said", "saying", "told", "telling", "asked", "asking",
}


def main() -> None:
    raw = top_n_list("en", INITIAL_POOL)

    vocab: list[str] = []
    seen: set[str] = set()

    for word in raw:
        w = word.lower().strip()

        if w in seen:
            continue
        if not ALPHA_RE.match(w):
            continue
        if len(w) < 3 or len(w) > 16:
            continue
        if w in STOPLIST:
            continue

        z = zipf_frequency(w, "en")
        if z < ZIPF_MIN or z > ZIPF_MAX:
            continue

        seen.add(w)
        vocab.append(w)

    # Cap the frequency-filtered pool first, then append guaranteed words.
    # Order matters: capping after the append would truncate the guaranteed
    # words right back off the end.
    vocab = vocab[:10_000]

    # Rebuild the membership set from the capped list. `seen` accumulated every
    # word that passed filtering, including ones beyond the 10K cap — using it
    # directly below would wrongly skip guaranteed words that ranked past 10K.
    seen = set(vocab)

    # A few words we want to guarantee are in the vocab for the suggested routes.
    # Add only if not already present and only if they pass the alpha filter.
    guaranteed = ["kendo", "regret", "compiler", "grief", "loneliness",
                  "physics", "silicon", "memory", "monsoon", "diplomacy"]
    for w in guaranteed:
        if w not in seen and ALPHA_RE.match(w):
            seen.add(w)
            vocab.append(w)

    with OUTPUT.open("w", encoding="utf-8") as f:
        json.dump(vocab, f, ensure_ascii=False)

    print(f"wrote {len(vocab)} words to {OUTPUT}")


if __name__ == "__main__":
    main()
