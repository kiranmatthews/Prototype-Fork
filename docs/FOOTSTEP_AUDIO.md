# Footstep audio

Walking and running use the final rendered shoe poses. `Player.updateFootstepAudio()` runs after render interpolation, measures both outsole meshes above the current support plane, and sends contacts to `FootstepContacts`. A foot must lift relative to its partner before another attack is possible. The attack occurs when it reaches the floor or finishes its downward stroke; the imported jog intentionally retains a small visual clearance above the floor. This includes animation blends, saved clip speeds, elasticity and sole seating.

There is no footstep timer and no forward-speed gate. Sideways, diagonal and backward motion use the same detector. Speed magnitude controls loudness and walk/run bank choice. The animation sets the cadence. Idle, airborne, sliding, skating, bailing, dead and world-map presentations clear pending contacts. Teleports and interpolation resets clear them too. Each player and foot has a separate audio debounce channel. Existing jump/landing effects and skate/grind loops keep their own ownership.

The ice stride keeps both shoes flat. Its detector tracks forward travel and emits a scuff as one shoe finishes its backward stroke and the other begins to push. Coasting with both shoes still emits no scuffs.

The sticky walk lifts and sets down each shoe, and is heard like any walk.

## Material and hand contacts

Each of the 14 material banks contains three walk takes, three run takes and two palm takes. The generic fallback uses concrete. A foot contact chooses run above 55% of walk speed. The final pose owns cadence, including deliberate changes to animation speed. Pitch variation stays within 2.5% for normal sole contacts.

Crawling and swimming use relative wrist displacement along the support normal or world up. A change between those motions clears the previous detector. A hand landing selects a palm take from the current support or one of the two swim strokes. Rope climbing uses the completed grip transfers counted by the rope rig.

The [player sound inventory](PLAYER_FOLEY.md) lists every bank, event, surface rule and audition command. To add replacement takes, keep their transients at the beginning, retain the material and event IDs, then rebuild the packed banks and their index together. `FOOTSTEP_BANKS` can also point at individually registered SFX IDs.

`node tools/test-footstep-audio.mjs` checks the animated feet and hands, multiple travel directions, 30 and 60 Hz presentation, speed changes, material overrides, wet boundaries and movement invariance. `node tools/player-foley/game.mjs` checks both feet against each Web Audio source start on the built game at MAX/native.
