"""
Project the embeddings to 2D using UMAP. Write normalized [0, 1] coordinates.

Output: ../public/data/coords.json
Format: [[x, y], [x, y], ...] of length vocab_size, indexed identically to vocab.json.

The 2D projection is used only for the map view. Pathfinding still happens in
the original 768-dim space — never use these 2D coordinates for distance math.
"""

import json
from pathlib import Path

import numpy as np
import umap

DATA = Path(__file__).parent.parent / "public" / "data"
VOCAB_PATH = DATA / "vocab.json"
EMBEDDINGS_PATH = DATA / "embeddings.bin"
OUTPUT = DATA / "coords.json"

# UMAP knobs. n_neighbors trades local vs global structure. min_dist controls
# how tightly the projection packs clusters. These values produce a balanced
# 2D layout that reads well as a map.
N_NEIGHBORS = 15
MIN_DIST = 0.10
N_COMPONENTS = 2
RANDOM_STATE = 42  # reproducibility; the layout is part of the deploy artifact.


def main() -> None:
    with VOCAB_PATH.open(encoding="utf-8") as f:
        vocab: list[str] = json.load(f)

    embeddings = np.fromfile(EMBEDDINGS_PATH, dtype=np.float32).reshape(
        len(vocab), 768
    )

    print(f"fitting UMAP on {len(vocab)} vectors...")
    reducer = umap.UMAP(
        n_neighbors=N_NEIGHBORS,
        min_dist=MIN_DIST,
        n_components=N_COMPONENTS,
        random_state=RANDOM_STATE,
        metric="cosine",
    )
    coords = reducer.fit_transform(embeddings)

    # Normalize to [0, 1] per axis.
    coords = coords - coords.min(axis=0)
    coords = coords / coords.max(axis=0)

    out = [[float(x), float(y)] for x, y in coords]

    with OUTPUT.open("w", encoding="utf-8") as f:
        json.dump(out, f)

    print(f"wrote {len(out)} 2D coords to {OUTPUT}")


if __name__ == "__main__":
    main()
