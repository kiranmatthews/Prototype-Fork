# Surface and level inventory

Generated from the game catalogue with `node tools/player-foley/inventory.mjs --write`. See the [listening guide](PLAYER_FOLEY.md) and [trigger map](PLAYER_SOUND_MAP.md).

72 registered levels, 67 with source component lists. These generated levels require live inspection instead of a static component scan — jungle, dark, warproom, beachfront, gouraud-vortex.

## Surface tags

This column runs the material resolver with the texture name alone. A tag marked “support” defers to collision metadata and eventually concrete. Wet contact, bridge boards, cloud roads, crates, sticky surfaces, beach sand, ice, rims and nets can override a texture. Counts include authored pieces, not square metres or playback events.

| Texture | Pieces | Texture alone | Example level and part |
| --- | ---: | --- | --- |
| (untagged) | 8243 | support | treehouse-trail / Secluded bonus nook behind the left corridor planting |
| solid | 1236 | support | treehouse-trail / Exact visible river stone support 1 |
| pavement | 637 | concrete | flats / ramp |
| desert-trail | 614 | dirt | bryce-canyon / Packed sandstone trail 64 |
| stone | 283 | stone | flats / wall |
| coast-terrain | 257 | support | test / Test Course 0 |
| bay-paving | 184 | concrete | coastal-street-run / Market Flat |
| snow | 124 | snow | bonus-powderkeg-peak / Loading bay: arrival and the opening pile |
| bridge-timber | 118 | wood | sky / Lashed transverse boards |
| desert-sandstone | 108 | stone | bryce-canyon / High mesa · start |
| treehouse-stone | 81 | stone | treehouse-trail / Visible shallow clear riverbed |
| jungle | 70 | grass | cinder-sanctum / Ravine lip: the arrival ledge |
| coast-moss | 64 | grass | low-road-forest / Ground left of the road |
| coast-timber | 63 | wood | test / Test Course 62 |
| plank | 62 | wood | bryce-canyon / Summit · spiral approach |
| treehouse-loam | 60 | dirt | treehouse-trail / Clearing into enclosed jungle |
| treehouse-beach | 60 | sand | treehouse-trail / Continuous painted opening ground 0 |
| waterfall-basalt | 59 | stone | bonus-waterfall-climb / Spillway arrival |
| kook-cedar | 57 | wood | rooftop-relay / Coral Cove / 1 · building mass |
| checker | 52 | concrete | drowned-crown / Wreck challenge · boarding room |
| custard-sandstone | 51 | stone | custard-creek / Descending return-bend spillway |
| ice | 51 | ice | bonus-powderkeg-peak / Ice locker: slick floor under the stamper |
| dirt | 46 | dirt | slipstream-descent / Road |
| coast-stone | 45 | stone | sky / Cloudhead temple |
| tribal-sunstone | 44 | stone | tribal-run / Rainwash Chutes · rooted climbing path |
| sunny-sand | 43 | sand | shore-thing / Beach |
| nightworks-path | 42 | dirt | nightworks-after-hours / Freight loading dock |
| kook-metal | 41 | metal | rooftop-relay / RR:1 shed roof |
| bay-terracotta | 40 | stone | coastal-street-run / Market Canal Gap launch |
| grove-earth | 38 | dirt | jungle-minefield / Grove earth · soil |
| tribal-weave | 37 | wood | custard-creek / Waterfall spring 1 |
| bahia-plaster | 37 | concrete | coastal-street-run / Bahia sandstone seawall 1 |
| sand | 33 | sand | coastal-street-run / Bahia continuous Treehouse sand 1 |
| treehouse-timber | 24 | wood | treehouse-trail / Long sunlit cavern timber halfpipe |
| coast-bedrock | 23 | stone | test / Test Course 69 |
| creek-raft | 18 | wood | custard-creek / Reedbed ferry |
| wood | 17 | wood | treehouse-trail / Surviving bridge abutment support |
| bridge-ice | 16 | ice | sky / Frozen water over lashed boards |
| waterfall-timber | 15 | wood | bonus-waterfall-climb / First waterwheel |
| kook-paving | 14 | concrete | rooftop-relay / RR:0 roof |
| crown-timber | 10 | wood | drowned-crown / Optional salvage balance beam |
| kook-branch-metal | 9 | metal | rooftop-relay / RR:210 roof |
| tribal-wet-moss | 6 | grass | tribal-run / Rainwash Chutes · wet moss chute |
| metal | 6 | metal | side-platform-lab / Loop: the pad carries you round it |
| night-quarry-slate | 5 | stone | bonus-nightworks / Bonus arrival and observation |
| country-turf | 4 | grass | bonus-rooftop-relay / Sinuous riverbank and rain-dark lawn |
| nightworks-basalt | 3 | stone | nightworks-after-hours / Counterweight ridge 1 |
| goo | 3 | mud | side-platform-lab / Sticky floor: 9 m at 1.4 m/s |
| waterfall-bark | 3 | wood | waterfall-climb / Ride the fallen cedar |
| asphalt | 2 | asphalt | flats / platform |
| grove-painted | 1 | support | jungle-minefield / A dead giant · wood |

## Authored flags and water styles

| Flag | Pieces |
| --- | ---: |
| jungle-stream | 273 |
| slip | 103 |
| cloudRoad | 93 |
| beachSand | 50 |
| groundSpeedLimit | 41 |
| water | 38 |
| swimDepth | 2 |

## Places to investigate

This table identifies candidate fixtures by their source components. Some cues depend on flags, actor state or a particular mode. The live inspector identifies the output for a specific contact. Normal floors, walls, ramps, camera nodes and decorative geometry are omitted from the feature lists.

| Level ID | Pieces | Surface tags | Fixtures |
| --- | ---: | ---: | --- |
| treehouse-trail | 2359 | 7 | bonusplatform, box, checkpoint, clock, crystal, enemy, gate, pit, rail, rope, vertramp, water, woodpath |
| cinder-sanctum | 2758 | 3 | bonusplatform, box, checkpoint, clock, crusher, crystal, enemy, firetiki, fuse/switch, gate, pendulum, pit, rail, torch, vertramp |
| flats | 332 | 4 | box, checkpoint, clock, crystal, enemy, fuse/switch, gate, rail, vertramp |
| sky | 1437 | 6 | bonusplatform, box, checkpoint, clock, crumble, crystal, enemy, fuse/switch, gate, hanging bridge, mover, rail, rope, spinbridge |
| skystream | 1391 | 2 | box, checkpoint, clock, gate, vertramp |
| slipstream-descent | 1343 | 3 | box, checkpoint, clock, crystal, gate, pit, rail, stone, water |
| test | 4616 | 6 | bonusplatform, box, checkpoint, clock, crumble, crusher, crystal, enemy, fuse/switch, gate, mover, pendulum, pit, rail, ropeswing, speedpad, stone, trampoline, vertramp |
| carlisle-coast | 1396 | 2 | bonusplatform, box, checkpoint, clock, crystal, fuse/switch, gate, mover, pit, rail, trampoline |
| custard-creek | 4582 | 7 | box, checkpoint, clock, crumble, crusher, crystal, enemy, fuse/switch, gate, mover, pendulum, pit, rail, stone, trampoline, vertramp, water |
| tribal-run | 2339 | 7 | bonusplatform, box, checkpoint, clock, crystal, enemy, firetiki, gate, mover, pit, rail, water |
| rumblewater-run | 2906 | 4 | bonusplatform, box, checkpoint, clock, crumble, crystal, gate, pit, rail, torch, tumblezone, vertramp, water |
| rolling-bones | 4061 | 4 | bonusplatform, box, checkpoint, clock, crumble, crusher, crystal, fuse/switch, gate, pendulum, pit, rail, stone, torch, tumblezone, vertramp, water |
| hollowwake-descent | 2708 | 2 | box, checkpoint, clock, crumble, enemy, gate, pit, rail, tumblezone, water |
| nightworks-after-hours | 436 | 3 | bonusplatform, box, checkpoint, clock, crystal, gate, mover, pendulum, phasepad, rail, torch, vertramp |
| bryce-canyon | 6235 | 6 | bonusplatform, box, checkpoint, clock, colouredgem, crystal, gate, pit, rail, vertramp, water, woodpath |
| coastal-street-run | 9442 | 5 | box, checkpoint, crusher, crystal, enemy, gate, pit, rail |
| jungle-gate-run | 1377 | 2 | bonusplatform, box, checkpoint, clock, crumble, enemy, fuse/switch, gate, mover, phasepad, pit, rail, speedpad, torch, vertramp |
| drowned-crown | 1620 | 5 | bonusplatform, box, checkpoint, crumble, crusher, crystal, enemy, gate, hanging bridge, mover, pit, rail, returnportal, torch, water, woodpath |
| bonus-bryce-canyon | 103 | 2 | box, fuse/switch, gate, pit |
| bonus-treehouse-trail | 114 | 2 | box, gate, pit |
| bonus-jungle | 1682 | 3 | box, enemy, fuse/switch, gate, spinbridge, water |
| bonus-test-course | 160 | 3 | box, fuse/switch, gate, pit |
| bonus-sky-bridge | 86 | 3 | box, gate, pit |
| bonus-nightworks | 42 | 2 | box, fuse/switch, gate |
| bonus-beachside-run | 231 | 2 | box, crumble, enemy, fuse/switch, gate, spinbridge, woodpath |
| bonus-coastal | 981 | 2 | box, crumble, enemy, fuse/switch, gate, mover, phasepad, spinbridge |
| bonus-codex-switchback | 174 | 2 | box, fuse/switch, gate, pit |
| bonus-waterpark | 135 | 2 | box, fuse/switch, gate, pit |
| bonus-nightworks-after-hours | 119 | 2 | box, gate, mover, phasepad, torch |
| bonus-drowned-crown | 131 | 2 | box, fuse/switch, gate, pit |
| bonus-custard-creek | 323 | 2 | box, gate, pit, water |
| bonus-carlisle-coast | 88 | 2 | box, gate, mover, pit, trampoline, water |
| bonus-skystream | 66 | 2 | box, gate |
| bonus-tribal-run | 305 | 4 | box, crumble, fuse/switch, gate, pit, trampoline, water |
| bonus-waterfall-climb | 173 | 4 | box, crumble, fuse/switch, gate, mover, pit, spinbridge, water |
| bonus-jungle-gate | 244 | 2 | box, fuse/switch, gate, pit, rail, torch, vertramp |
| bonus-rooftop-relay | 152 | 3 | box, fuse/switch, gate, pit, spinbridge, water |
| bonus-rumblewater-run | 228 | 3 | box, crumble, fuse/switch, gate, pit, torch, water |
| bonus-rolling-bones | 111 | 2 | box, crumble, gate, mover, pit, torch, water |
| bonus-cinder-sanctum | 192 | 3 | box, firetiki, fuse/switch, gate, pit, torch |
| bonus-powderkeg-peak | 97 | 7 | box, crumble, crusher, fuse/switch, gate, pit, torch |
| caldera-vert | 13 | 2 | checkpoint, gate, vertramp |
| utu-boys | 10 | 2 | checkpoint, gate |
| rusty-rails | 10 | 2 | checkpoint, gate |
| king-tide | 22 | 2 | checkpoint, gate, mover |
| the-last-straw | 5 | 1 | checkpoint, gate |
| codex-lab | 4769 | 3 | bonusplatform, box, checkpoint, clock, crystal, enemy, fuse/switch, gate, mover, pit, rail, vertramp |
| side-pipe-lab | 423 | 3 | box, checkpoint, clock, conveyor, crumble, crusher, enemy, fuse/switch, gate, ladder, mover, phasepad, pit, rail, rigging, ropeladder, slotstep, trampoline, vertramp |
| side-pipe-lab-forward | 416 | 3 | box, checkpoint, clock, conveyor, crumble, crusher, enemy, fuse/switch, gate, ladder, mover, phasepad, pit, rail, rigging, ropeladder, slotstep, trampoline, vertramp |
| enemy-lab | 580 | 3 | box, checkpoint, enemy, gate, grindosaurus, pit, rail, swim, vertramp, water, woodpath |
| side-platform-lab | 399 | 10 | bonusplatform, box, checkpoint, clock, colouredgem, crumble, crystal, enemy, firetiki, fuse/switch, gate, glass, grindosaurus, hanging bridge, metal, mover, pendulum, pit, rail, returnportal, rope, ropeswing, sign, speedpad, spinbridge, stone, swim, terrain, thorn, torch, trampoline, trickgate, trickrail, tumblezone, vertramp, water, woodpath |
| pier-pressure | 727 | 2 | box, checkpoint, clock, crystal, enemy, fuse/switch, gate, ladder, pendulum, pit, rail, rigging, ropeladder, ropeswing, speedpad, trampoline, vertramp |
| low-road-coast | 518 | 3 | box, checkpoint, clock, crystal, gate, rail, water |
| low-road-canyon | 638 | 4 | box, checkpoint, clock, crystal, gate, rail, water |
| low-road-forest | 856 | 4 | box, checkpoint, clock, crystal, gate, rail |
| shore-thing | 2967 | 7 | box, checkpoint, clock, enemy, gate, rail, trampoline, vertramp, water |
| ember-court | 52 | 1 | checkpoint, gate |
| waterfall-climb | 957 | 6 | bonusplatform, box, checkpoint, clock, crumble, crystal, enemy, gate, mover, pit, rail, spinbridge, trampoline, water |
| powderkeg-peak | 1292 | 6 | bonusplatform, box, checkpoint, colouredgem, crumble, crusher, crystal, enemy, fuse/switch, gate, mover, pit, rail, returnportal, stone, torch |
| jungle-minefield | 6028 | 4 | bolt, bonusplatform, box, checkpoint, clock, crystal, fuse/switch, gate, pit, rail, sign, torch |
| rooftop-relay | 2251 | 6 | box, checkpoint, clock, crumble, crystal, gate, pit, rail |
| shopify-beach | 10 | 1 | trampoline |
| shopify-atlantis | 1 | 0 | Basic contacts |
| jungle-cup | 443 | 5 | rail, vertramp |
| waterpark | 1763 | 5 | bonusplatform, box, checkpoint, clock, crystal, gate, pit, rock, vertramp, water |
| waterpark-cup | 1077 | 5 | gate, rail, rock, speedpad, vertramp |
| wallplant-lab | 24 | 4 | box, checkpoint, gate, rail |
