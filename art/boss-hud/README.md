# Boss portraits and health meter

ImageGen drew the portraits and the complete Monkey Luke HUD on transparent
backgrounds. [Hank](#hank-haywire) and [King Tide](#king-tide) are the exceptions. The characters follow
views of their game rigs, with [Bone Head](../bone-head-hud/README.md) as a
guide to shape and expression. The health bar borrows the facets and three
bands of colour from the [Boneman lettering](../../docs/ROO_HUD_TREATMENT.md).
A second painting pass softened the highlights on the faces and the bar. The
accessible meter retains the localised name and health value.

The images in [public/boss-hud](../../public/boss-hud) are ready to ship.
The game loads one portrait sheet and the shared gauge for a fight.
Each row has four square cells, numbered from zero across and then down.

| Sheet | Cell size | First cell | Drawings in order |
| --- | ---: | ---: | --- |
| Luke | 448 | 0 | Grin, hit, bruised, knockout |
| Luke | 448 | 4 | Blink, furious, bruised blink, panic |
| Petra | 448 | 0 | Shades, rage, bruised, stone |
| Petra | 448 | 4 | Hit with shades, hit without shades, tears, panic |
| Utu | 448 | 0 | Grin, blink, group hit, Brute hit |
| Utu | 448 | 4 | Lash hit, Torch hit, both bruised, both exhausted |
| Utu | 448 | 8 | Brute furious, battered, panicked, all three knocked out |
| Hank | 448 | 0 | Sly, blink, gloating, struck |
| Hank | 448 | 4 | Worried, furious, nearly empty, flying |
| Hank | 448 | 8 | Without his hat: gloating, struck, worried blink; back on his pole |
| Tide | 448 | 0 | Calm, blink, wince, angry |
| Tide | 448 | 4 | Sore with a black eye, furious, dazed, knocked out |

When repacking a row, centre each face at its original aspect ratio.
Leave a five-pixel transparent gutter on every side to avoid sampling
the next drawing. Check the outline across both sides of a blink at play
size. Each Utu pose is a single drawing of the three brothers. Keep the
overlapping faces, shared shadow and their eyelines together. Their
collision changes the pose a beat after launch without spending more health.

## Hank Haywire

Nobody painted Hank. [draw-portraits.mjs](../../tools/hank/draw-portraits.mjs)
draws his sheet in a browser's canvas and packs it into 256 colours:

```
node tools/hank/draw-portraits.mjs                # public/boss-hud/hank.png
node tools/hank/draw-portraits.mjs try.png 0,7    # two of the cels, somewhere else
```

Each cel is a list of numbers at the foot of the file: the outline of his
sack, its folds, two buttons, two brows and a mouth. Shapes are blown up
like cushions and lit from the upper left. It needs Playwright and stops
if a cel comes within five pixels of the next one. The likeness follows
[his rig](../../src/boss/hankRig.ts): the big black button is his left eye
and the small blue one his right.

The hat goes with the sixth hit, so his laugh and his flinch are drawn
with it and without. He holds the flying face from the last hit until he
lands on his pole. The crow in the last cel waits for the crows in the
fight. The level tells the meter about both, and about a dead rider,
through `BossCast` in [plate.ts](../../src/boss/plate.ts).

## King Tide

His faces are photographs of his own rig, inked and toned to sit beside the
painted ones. [portraits.mjs](../../tools/king-tide/portraits.mjs) takes them
in a browser from the running dev server and writes the sheet:

```
node tools/king-tide/portraits.mjs                # public/boss-hud/tide.png
node tools/king-tide/portraits.mjs try.png --url http://localhost:5174
```

What each face is stands in [tidePortraits.ts](../../src/boss/tidePortraits.ts).
Once he has been given a skin, run it again: the faces are of whatever he
wears. See [the skinning guide](../../docs/KING_TIDE_SKINNING.md).

## Gauge

`gauge.png` is the 900 × 216 crop at (884, 313) in the 2,172 × 724
finished painting. The five adjoining panels run from the middle of one
dark seam to the middle of another at 180 px intervals. Keep the small V
cuts transparent. The level shows through them as the portrait breathes.

The [painter](../../src/boss/meterArt.ts) assembles one strip at source
resolution. Between the top and bottom notches, the painted gradient runs
through each join at full saturation. Only the exposed ends and broken
pieces keep the full inked edge. The nine or ten panels move as a unit.
Two smaller pairs of notches mark Luke's last three rocks. Each spent
third darkens. The final blow leaves the knockout portrait alone.

The state changes live in [meter.ts](../../src/boss/meter.ts). Run
`node tools/test-boss-hud.mjs` after changing the layout or timing.
With a Vite dev server and Playwright, run
`node tools/test-boss-gauge-browser.mjs http://127.0.0.1:5173/` to compare
the painted joins with the source colours through each hit and reset.

## Credit

Luke's likeness follows the [Monkey Luke rig](../../public/enemies/monkey-luke/README.md).
Its head adapts **Crowned Inferno Skull**, created with Meshy and provided
by the owner of Prototype Fork under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/).
The illustration caricatures the reshaped muzzle, crown, hair and eyes.
Petra and the brothers follow the game's [Gorgon](../../src/boss/gorgonRig.ts)
and [Utu](../../src/boss/utuSkins.ts) designs. Hank follows
[his](../../src/boss/hankRig.ts).
