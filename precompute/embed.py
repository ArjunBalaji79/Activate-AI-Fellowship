"""
Embed the vocabulary with `all-mpnet-base-v2` and write to a flat float32 buffer.

Output: ../public/data/embeddings.bin
Shape: (vocab_length, 768), row-major, little-endian float32.

Approximate size: 10000 × 768 × 4 = ~30 MB raw, ~10 MB gzipped.
On a CPU this takes 5–10 minutes. On an M1/M2 with MPS it takes ~1 minute.
"""

import json
from pathlib import Path

import numpy as np
from sentence_transformers import SentenceTransformer

DATA = Path(__file__).parent.parent / "public" / "data"
VOCAB_PATH = DATA / "vocab.json"
OUTPUT = DATA / "embeddings.bin"

# Embedding template. A bare word like "kendo" has a noisier embedding than
# the same word in a small framing sentence. We tested both; the template
# below produces noticeably better routes.
TEMPLATE = "the concept of {word}"

MODEL_NAME = "sentence-transformers/all-mpnet-base-v2"
BATCH_SIZE = 64


def main() -> None:
    with VOCAB_PATH.open(encoding="utf-8") as f:
        vocab: list[str] = json.load(f)

    sentences = [TEMPLATE.format(word=w) for w in vocab]

    print(f"loading {MODEL_NAME}...")
    model = SentenceTransformer(MODEL_NAME)

    print(f"embedding {len(sentences)} words (batch={BATCH_SIZE})...")
    embeddings = model.encode(
        sentences,
        batch_size=BATCH_SIZE,
        show_progress_bar=True,
        convert_to_numpy=True,
        normalize_embeddings=True,  # we use cosine similarity; pre-normalize.
    )

    assert embeddings.dtype == np.float32, (
        f"expected float32, got {embeddings.dtype}"
    )
    assert embeddings.shape == (len(vocab), 768), (
        f"expected ({len(vocab)}, 768), got {embeddings.shape}"
    )

    embeddings.tofile(OUTPUT)
    print(f"wrote {embeddings.nbytes / 1e6:.1f} MB to {OUTPUT}")


if __name__ == "__main__":
    main()
