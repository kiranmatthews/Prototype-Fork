# Spaghetti Rails platforming

Open `?playtest&level=spaghetti-rails-platforming` for the standalone platformer.
The original [editor save](spaghetti-rails-platforming.level.json) contains 54 rails,
79 platforms, 41 checkpoints, fruit, a crystal and a normal finish. Its geometry
SHA-256 is `1a135128a3c2418d4c51cd8d035e8fb87f90a5cd48a6fc904339d6ba4c031fa8`.

The [native checks](evidence/validated/islands/platforming/native.json) covered
supported spawn, checkpoint activation, pit return, crystal collection and finish
contact. The [browser run](evidence/validated/islands/platforming/browser.json)
verified the separate level ID, 18 navigation paths and 41 checkpoints at
2560×1440 with a clean console. These checks covered individual sections.

See [P1 and rotating space](../spaghetti-infinite/P1_TWIST_ITERATION.md) for
the later looping version and [art provenance](ART_PROVENANCE.md) for its
basalt and cavern textures.
