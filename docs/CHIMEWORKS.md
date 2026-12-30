# The Chimeworks route study

The former standalone course provides route points for
[Slipstream Descent](https://kiranmatthews.github.io/Prototype-Fork/?playtest&level=slipstream-descent).
The notes below describe the original design.

A floating brass-and-teal instrument factory, with approximately 707 metres
from spawn to the finish. Intended difficulty: intermediate, with broad skating
channels and four checkpoints; the narrow grind shortcuts are optional.

## Route

1. **Overture:** a downhill channel with broad bends, breakable crate lines and
   a six-metre leap. The first checkpoint sits after the charged-jump landing.
2. **Xylophone:** seven rising keys separated by three-metre gaps. Two keys
   crumble after a warning. The long strings on either side bypass the hops
   if you can hold a grind, but skip the key crates.
3. **Harp and hammers:** collect the crystal on the reunion stage. To the right,
   hold Jump on the trampoline and steer onto the high life-crate shelf; drop
   back to the stage. Alternate hammer lanes lead into three sliding keys.
4. **Crescendo:** a second downhill channel, a boost and final kicker. The long
   landing balcony has the Nitro-clear switch before the exit, not under the
   jump arc.

There are 36 counted boxes (including four checkpoints), two Nitro hazards,
101 loose fruit and one crystal. The level pipeline supplies the final metal
Nitro-clear switch. Standard, time-trial and combo activators use the existing
mechanics.

## Implementation

The source is `src/levels/astra-chimeworks.ts`: 520 editor components using the
existing platform, curved transition, rail, crumble, mover, crusher, trampoline,
boost and collectible primitives. The instrument skyline is batched box scenery;
there are no new downloaded assets, render loops or movement parameters.

Use `npm run check:levels -- slipstream-descent` for a layout change. The
optional `npm run check:slipstream` exercises the current course, including
the route derived from this study.
