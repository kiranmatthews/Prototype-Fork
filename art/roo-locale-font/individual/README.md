# Individual Boneman glyph masters

Each PNG contains one character in one regional form, colourway and light position. The original Boneman masters measure 1,254 × 1,254 pixels. Each new source has at least that resolution. ImageGen paints the neutral face, the two glistens and the corresponding three bonus paintings individually. The six paintings carry the actual bevels, face gradients, terminal shapes and reflections.

For an accented capital, use the original single-character Roman master as the parent reference. For a Japanese or Simplified Chinese character, start with its regional Noto Sans CJK Black outline and the original Boneman E. Bow the longer outside edges and taper exposed stroke ends. Follow the reference for the stroke connections, counter openings and placement of radicals. Keep the identifying differences between the Japanese and mainland Chinese forms of shared Han characters.

The neutral, left and right masters live in the matching folders under `gold/` and `bonus/`. `selected-renders.jsonl` records the exact prompt, input references, original ImageGen result identifier and SHA-256 for every installed painting. `approved.json` records the six source hashes and their silhouette registration. The [Roman and East Asian comparison](shape-proof.png) uses a common cap scale. The [Japanese and Simplified Chinese forms of 骨](region-proof.png) show each regional outline, painted master and menu-size drawing. The [katakana comparison](kana-proof.png) shows シ, ツ, ン, ソ and small ッ on the same game baseline, in gold and bonus green, with a menu-size example beneath each. The short marks have different angles. Small ッ sits lower and still takes one full character advance.

## References and authoring

Use the Japanese and Simplified Chinese Black OTFs from Noto Sans CJK release Sans2.004. The existing Roman source, DejaVu Sans Bold and Noto Sans Symbols 2 guide references are recorded in the [font source manifest](../generation.json). The plain down-arrow-to-bar reference uses STIX Two Math. The font inputs are used for outline and spacing guides.

Place the pinned inputs in an authoring directory with filenames `jp.otf`, `sc.otf`, `latin.ttf`, `symbols.ttf` and `arrows.otf`. Run `tools/roo-type/locale-font/individual-guides.py` to produce separate outline files. This also extracts `bonus-style.png` directly from the original v10 bonus E. Give ImageGen one target glyph per request. Use the finished neutral as the input for its lighting edits. Record each output with `record-individual.py`. Inspect the neutral beside the language-specific guide with `review-individual.py` and check the six painted states before installation.

## Runtime and console assets

The game atlas uses the original 512-pixel cap height and its 256- and 128-pixel display tiers. The packer trims empty gutters, registers the finished paintings and stores their actual pixels as lossless WebP. All six poses share the neutral silhouette. Each runtime strip contains the counter and bonus palettes in two rows, with neutral, left and right lighting in three columns. Each cell has a two-pixel transparent gutter on every side.

The portable metrics include the texture name, source width and height, left and top bearings, advance, byte length and SHA-256. Width and height are in canonical texture pixels. Bearings and advance are in cap heights. The Font Studio download includes the full 512-pixel strips and the metrics needed for a console importer. The [runtime directory](../runtime/) contains the three display tiers.

Localized loading words use the same 512-pixel neutral frames. After a word’s characters are installed, `pack-loading-words.py` copies their pixels into a lossless texture for the loading worker. The `loadingWords` entry includes dimensions, one source rectangle per displayed character, byte length and SHA-256. The rectangles let each character keep its own loading animation.

Local development and Vite preview read the textures from the checkout. The Pages build loads them from the immutable revision of this same repository so the site stays within its hosting limit. A self-contained build embeds the textures when built with `npm run build -- --mode standalone`.
