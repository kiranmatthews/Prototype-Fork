Boneman localized image font
===========================

The core v10 atlases contain the original Roo Latin capitals, digits and punctuation. This supplement contains the additional display characters for French, German, Spanish, Brazilian Portuguese, Japanese and Simplified Chinese. The Korean language picker name is included. The native Black-weight Noto Sans CJK JP and SC outlines supplied the regional shape guides.

Character lookup
----------------
Normalize display strings to NFC, uppercase Latin and turn U+00A0 into a regular space. U+202F advances 0.20 cap heights and U+3000 advances 1.02. Look up an original v10 glyph first. For additional characters, try the requested region, then common, then the other region. Use sc for Simplified Chinese and jp for Japanese. For each region/character key, look in individual.json first and metrics.json second. This preserves the two regional drawings of characters such as 骨.

Individual paintings
--------------------
Each entry in individual.json under glyphs contains [file, width, height, left, top, advance, bytes, sha256]. Width and height describe one frame in pixels at a 512-pixel cap height. Left, top and advance are already in cap heights. Positions are relative to the same cap band as the original Latin alphabet.

Each lossless WebP contains one character in three columns and two rows. Columns run neutral, left glint and right glint. The upper row is gold, orange and vermilion. The lower row is lime, teal and cobalt. All six frames come from separate full-resolution paintings. Every cell has the transparent gutter specified in individual.json on all four sides. With gutter g, cell (column, row) starts at [column * (width + 2*g) + g, row * (height + 2*g) + g]. Use width and height for the source rectangle.

Draw the chosen palette's neutral frame at rest. Crossfade its painted colours toward the left or right glint while retaining the neutral frame's alpha. The files, cap-unit spacing and checksums in this download can be used directly by a console importer.

Loading titles
--------------
The loadingWords object in individual.json maps the uppercase display text to its lossless texture, dimensions, byte length, SHA-256 and source rectangles. Read rects in character order. Each rectangle contains [x, y, width, height] in pixels. Repeated characters may share a rectangle. The game positions and animates each letter separately.

Earlier atlas pages
-------------------
Additional drawings still being replaced use metrics.json. Its records contain [page, x, y, width, height, left, top, advance]. The last three values are thousandths of a cap height. Each page record gives the file name and dimensions. Coordinates start at the top left.

The repository holds the individual 1,254-pixel source paintings and their generation records under art/roo-locale-font/individual. The registration and packing tools live under tools/roo-type/locale-font.
