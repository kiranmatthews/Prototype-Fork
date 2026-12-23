# Modern and Classic play modes

Open **Options → Play mode** from the title screen or the Island World Map
to switch between Classic and Modern.
The choice applies immediately, is remembered on this browser, and uses the
same `solProtoEndlessDeaths` preference as the debug menu. It is global across
save slots; a fresh browser defaults to Classic.

- **Modern** counts deaths in place of lives and never ends in Game Over.
  Life pickups, life crates and every 100 fruit remove one death, stopping at
  zero. Fruit still earns face-value score and deaths still halve score.
  Unspent fruit survives a death.
- **Classic** counts reserve lives. Dying at 1 spends the last reserve and
  respawns you at **0 lives for a final attempt**. You can still finish or
  earn another life. In regular play, Game Over only happens if you die
  while already at 0. The game checks the count at death, before the fade.

A death on a first-steps course ([`gentle`](LEVEL_FILE_FORMAT.md#a-first-steps-course),
so far only Shore Thing) costs no life in Classic and is not counted in Modern.

Switching modes preserves position, inventory and campaign progress.
The pause menu hides this option during a course. The runtime also rejects
mid-course changes through the player menu. Debug playtests retain their
existing mid-course toggle/reset behavior. Bonus stages keep
their separate free-attempt economy. Replay rules are temporary and do not
overwrite the saved preference.

Completed bonus rewards are banked before returning to the parent level, then
presented directly in its HUD: fruit flies to the fruit counter with pickup
sounds, and life awards count up (or remove Modern deaths) with the life sound.
There is no completion title or subtitle. The parent death count is restored
before applying rewards; interrupted cosmetic flights cannot lose or duplicate
banked inventory.
