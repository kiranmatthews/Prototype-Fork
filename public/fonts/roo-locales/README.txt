Boneman localized image font
===========================

The core v10 atlases contain the original Roo Latin capitals, digits and punctuation. This supplement contains the additional display characters for French, German, Spanish, Brazilian Portuguese, Japanese and Simplified Chinese. The Korean language picker name is included. The native Black-weight Noto Sans CJK JP and SC outlines supplied the regional shape guides.

Atlas coordinates
-----------------
Normalize display strings to NFC, set Latin to uppercase and use a regular space for U+00A0. Narrow U+202F advances 0.20 cap units and ideographic U+3000 advances 1.02. Look up an existing core glyph first. For new characters, metrics.json uses keys of the form region/character. Use common first, then sc for Simplified Chinese or jp for Japanese, then the other region if the character has a single form. A shared Unicode character can have separate drawings in both regions.

Each record contains [page, x, y, width, height, left, top, advance]. Coordinates start at the top left. The last three values are thousandths of the core cap-band height. Divide the image width and height by the "cap" value to lay it out at the same size as the original Latin. Every page entry contains the file name, width and height.

Color and lighting
------------------
glyphs-NN.avif supplies the neutral gold RGBA artwork. lights-NN.webp supplies both ImageGen glisten states in linear byte values. Sample at the same normalized UV. The red channel controls left light and green controls right. In sRGB byte space apply color + (255 - color) * mask / 255 to the neutral RGB. Reuse neutral alpha for each light state.

For the green/teal/cobalt treatment apply the core v10 goldToBonusUncompressed color grade after lighting. The font download includes bonusGrade.ts as the reference implementation. It retains Oklab lightness and chroma through the hue rotation. These textures and metrics can be imported or baked offline without the browser renderer.

loading.webp contains a compact atlas for the localized loading words that use supplemental glyphs. Its geometry and per-letter rectangles are in metrics.json under loading. Original model-painted sources, input guides, generation prompts and packing scripts are in the repository under art/roo-locale-font and tools/roo-type/locale-font.
