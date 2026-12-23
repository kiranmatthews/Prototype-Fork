# Surface and level inventory

Generated from the game catalogue with `node tools/player-foley/inventory.mjs --write`. See the [listening guide](PLAYER_FOLEY.md) and [trigger map](PLAYER_SOUND_MAP.md).

76 registered levels, 72 with source component lists. These generated levels require live inspection instead of a static component scan — jungle, dark, warproom, beachfront.

## Surface tags

This column runs the material resolver with the texture name alone. A tag marked “support” defers to collision metadata and eventually concrete. Wet contact, bridge boards, cloud roads, crates, sticky surfaces, beach sand, ice, rims and nets can override a texture. Counts include authored pieces, not square metres or playback events.

| Texture | Pieces | Texture alone | Example level and part |
| --- | ---: | --- | --- |
| (untagged) | 9172 | support | treehouse-trail / Secluded bonus nook behind the left corridor planting |
| solid | 1701 | support | treehouse-trail / Exact visible river stone support 1 |
| pavement | 623 | concrete | flats / ramp |
| desert-trail | 574 | dirt | bryce-canyon / Packed sandstone trail 64 |
| stone | 318 | stone | flats / wall |
| coast-terrain | 210 | support | test / Test Course 0 |
| bay-paving | 161 | concrete | coastal-street-run / Market Flat |
| snow | 129 | snow | bonus-powderkeg-peak / Loading bay: arrival and the opening pile |
| bridge-timber | 103 | wood | sky / Lashed transverse boards |
| desert-sandstone | 98 | stone | bryce-canyon / Packed sandstone trail 2432 |
| plank | 83 | wood | slipstream-descent / Overture / launch balcony |
| treehouse-stone | 80 | stone | treehouse-trail / Visible shallow clear riverbed |
| jungle | 70 | grass | cinder-sanctum / Ravine lip: the arrival ledge |
| treehouse-loam | 60 | dirt | treehouse-trail / Clearing into enclosed jungle |
| treehouse-beach | 60 | sand | treehouse-trail / Continuous painted opening ground 0 |
| waterfall-basalt | 59 | stone | bonus-waterfall-climb / Spillway arrival |
| kook-cedar | 57 | wood | rooftop-relay / Coral Cove / 1 · building mass |
| ice | 56 | ice | bonus-powderkeg-peak / Ice locker: slick floor under the stamper |
| checker | 53 | concrete | drowned-crown / Wreck challenge · boarding room |
| coast-moss | 53 | grass | low-road-forest / Ground left of the road |
| custard-sandstone | 51 | stone | custard-creek / Descending return-bend spillway |
| wood | 49 | wood | treehouse-trail / Surviving bridge abutment support |
| crown-limestone | 48 | stone | jungle-gate-run / Split Gate fuse court |
| treehouse-timber | 44 | wood | treehouse-trail / Long sunlit cavern timber halfpipe |
| tribal-sunstone | 44 | stone | tribal-run / Rainwash Chutes · rooted climbing path |
| nightworks-path | 42 | dirt | nightworks-after-hours / Freight loading dock |
| kook-metal | 41 | metal | rooftop-relay / RR:1 shed roof |
| bay-terracotta | 40 | stone | coastal-street-run / Market Canal Gap launch |
| sand | 38 | sand | coastal-street-run / Bahia continuous Treehouse sand 1 |
| tribal-weave | 37 | wood | custard-creek / Waterfall spring 1 |
| bahia-plaster | 37 | concrete | coastal-street-run / Bahia sandstone seawall 1 |
| coast-timber | 35 | wood | test / Test Course 62 |
| sunny-sand | 31 | sand | shore-thing / Beach |
| coast-bedrock | 23 | stone | test / Test Course 69 |
| metal | 19 | metal | slipstream-descent / Overture / brass downhill |
| coast-stone | 18 | stone | sky / Cloudhead temple |
| creek-raft | 18 | wood | custard-creek / Reedbed ferry |
| waterfall-timber | 15 | wood | bonus-waterfall-climb / First waterwheel |
| kook-paving | 14 | concrete | rooftop-relay / RR:0 roof |
| bridge-ice | 11 | ice | sky / Frozen water over lashed boards |
| crown-timber | 10 | wood | drowned-crown / Optional salvage balance beam |
| dirt | 10 | dirt | side-platform-lab / Rolling ground: 32 m of hill and hollow |
| kook-branch-metal | 9 | metal | rooftop-relay / RR:210 roof |
| asphalt | 7 | asphalt | flats / platform |
| tribal-wet-moss | 6 | grass | tribal-run / Rainwash Chutes · wet moss chute |
| night-quarry-slate | 5 | stone | bonus-nightworks / Bonus arrival and observation |
| grass | 5 | grass | sound-check / Grass · floor |
| rally-mud | 5 | mud | sound-check / Mud · floor |
| rubber | 5 | rubber | sound-check / Rubber · floor |
| country-turf | 4 | grass | bonus-rooftop-relay / Sinuous riverbank and rain-dark lawn |
| goo | 4 | mud | side-platform-lab / Sticky floor: 9 m at 1.4 m/s |
| nightworks-basalt | 3 | stone | nightworks-after-hours / Counterweight ridge 1 |
| waterfall-bark | 3 | wood | waterfall-climb / Ride the fallen cedar |

## Authored flags and water styles

| Flag | Pieces |
| --- | ---: |
| jungle-stream | 273 |
| slip | 103 |
| cloudRoad | 59 |
| beachSand | 38 |
| water | 17 |
| groundSpeedLimit | 8 |
| swimDepth | 2 |

## Places to investigate

This table identifies candidate fixtures by their source components. Some cues depend on flags, actor state or a particular mode. The live inspector identifies the output for a specific contact. Normal floors, walls, ramps, camera nodes and decorative geometry are omitted from the feature lists.

| Level ID | Pieces | Surface tags | Fixtures |
| --- | ---: | ---: | --- |
| treehouse-trail | 2359 | 7 | bonusplatform, box, checkpoint, clock, crystal, enemy, gate, pit, rail, rope, vertramp, water, woodpath |
| cinder-sanctum | 2758 | 3 | bonusplatform, box, checkpoint, clock, crusher, crystal, enemy, firetiki, fuse/switch, gate, pendulum, pit, rail, torch, vertramp |
| flats | 332 | 4 | box, checkpoint, clock, crystal, enemy, fuse/switch, gate, rail, vertramp |
| sky | 479 | 5 | bonusplatform, box, checkpoint, clock, crumble, crystal, enemy, fuse/switch, gate, hanging bridge, rail, rope |
| skystream | 1389 | 2 | box, checkpoint, clock, gate, vertramp |
| slipstream-descent | 1213 | 4 | box, checkpoint, clock, crumble, crusher, crystal, fuse/switch, gate, mover, pit, rail, ropeswing, speedpad, trampoline, vertramp |
| test | 4082 | 4 | box, checkpoint, clock, crumble, crusher, crystal, enemy, fuse/switch, gate, mover, pendulum, rail, ropeswing, stone, vertramp |
| carlisle-coast | 1396 | 2 | bonusplatform, box, checkpoint, clock, crystal, fuse/switch, gate, mover, pit, rail, trampoline |
| custard-creek | 4582 | 7 | box, checkpoint, clock, crumble, crusher, crystal, enemy, fuse/switch, gate, mover, pendulum, pit, rail, stone, trampoline, vertramp, water |
| tribal-run | 2339 | 7 | bonusplatform, box, checkpoint, clock, crystal, enemy, firetiki, gate, mover, pit, rail, water |
| rumblewater-run | 2906 | 4 | bonusplatform, box, checkpoint, clock, crumble, crystal, gate, pit, rail, torch, tumblezone, vertramp, water |
| rolling-bones | 4061 | 4 | bonusplatform, box, checkpoint, clock, crumble, crusher, crystal, fuse/switch, gate, pendulum, pit, rail, stone, torch, tumblezone, vertramp, water |
| hollowwake-descent | 2708 | 2 | box, checkpoint, clock, crumble, enemy, gate, pit, rail, tumblezone, water |
| nightworks-after-hours | 436 | 3 | bonusplatform, box, checkpoint, clock, crystal, gate, mover, pendulum, phasepad, rail, torch, vertramp |
| bryce-canyon | 5318 | 5 | bonusplatform, box, checkpoint, colouredgem, crystal, gate, pit, water, woodpath |
| coastal-street-run | 9442 | 5 | box, checkpoint, crusher, crystal, enemy, gate, pit, rail |
| jungle-gate-run | 3116 | 4 | bonusplatform, box, checkpoint, clock, crumble, crusher, enemy, firetiki, fuse/switch, gate, mover, pendulum, phasepad, pit, rail, spinbridge, torch |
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
| bonus-bone-yard | 136 | 2 | box, fuse/switch, gate, pit |
| bonus-custard-creek | 323 | 2 | box, gate, pit, water |
| bonus-carlisle-coast | 88 | 2 | box, gate, mover, pit, trampoline, water |
| bonus-skystream | 66 | 2 | box, gate |
| bonus-tribal-run | 305 | 4 | box, crumble, fuse/switch, gate, pit, trampoline, water |
| bonus-waterfall-climb | 173 | 4 | box, crumble, fuse/switch, gate, mover, pit, spinbridge, water |
| bonus-jungle-gate | 590 | 2 | box, fuse/switch, gate, pit, torch |
| bonus-rooftop-relay | 152 | 3 | box, fuse/switch, gate, pit, spinbridge, water |
| bonus-rumblewater-run | 228 | 3 | box, crumble, fuse/switch, gate, pit, torch, water |
| bonus-rolling-bones | 111 | 2 | box, crumble, gate, mover, pit, torch, water |
| bonus-cinder-sanctum | 192 | 3 | box, firetiki, fuse/switch, gate, pit, torch |
| bonus-powderkeg-peak | 97 | 7 | box, crumble, crusher, fuse/switch, gate, pit, torch |
| caldera-vert | 13 | 2 | checkpoint, gate, vertramp |
| utu-boys | 10 | 2 | checkpoint, gate |
| rusty-rails | 10 | 2 | checkpoint, gate |
| codex-lab | 4769 | 3 | bonusplatform, box, checkpoint, clock, crystal, enemy, fuse/switch, gate, mover, pit, rail, vertramp |
| side-pipe-lab | 423 | 3 | box, checkpoint, clock, conveyor, crumble, crusher, enemy, fuse/switch, gate, ladder, mover, phasepad, pit, rail, rigging, ropeladder, slotstep, trampoline, vertramp |
| side-pipe-lab-forward | 416 | 3 | box, checkpoint, clock, conveyor, crumble, crusher, enemy, fuse/switch, gate, ladder, mover, phasepad, pit, rail, rigging, ropeladder, slotstep, trampoline, vertramp |
| side-platform-lab | 399 | 10 | angryball, bonusplatform, box, checkpoint, clock, colouredgem, crumble, crystal, enemy, firetiki, fuse/switch, gate, glass, grindosaurus, hanging bridge, metal, mover, pendulum, pit, rail, returnportal, rope, ropeswing, sign, speedpad, spinbridge, stone, swim, terrain, thorn, torch, trampoline, trickgate, trickrail, tumblezone, vertramp, water, woodpath |
| pier-pressure | 440 | 2 | box, checkpoint, clock, crystal, gate, ladder, pendulum, pit, rail, rigging, ropeladder, ropeswing, speedpad, trampoline, vertramp |
| low-road-coast | 517 | 3 | box, checkpoint, clock, crystal, gate, rail, water |
| low-road-canyon | 638 | 4 | box, checkpoint, clock, crystal, gate, rail, water |
| low-road-forest | 853 | 4 | box, checkpoint, clock, crystal, gate, rail |
| shore-thing | 1566 | 7 | box, checkpoint, clock, gate, rail, trampoline, vertramp, water |
| ember-court | 52 | 1 | checkpoint, gate |
| waterfall-climb | 957 | 6 | bonusplatform, box, checkpoint, clock, crumble, crystal, enemy, gate, mover, pit, rail, spinbridge, trampoline, water |
| powderkeg-peak | 1292 | 6 | bonusplatform, box, checkpoint, colouredgem, crumble, crusher, crystal, enemy, fuse/switch, gate, mover, pit, rail, returnportal, stone, torch |
| jungle-minefield | 2233 | 3 | box, checkpoint, clock, crystal, fuse/switch, gate, rail, terrain, torch |
| rooftop-relay | 2251 | 6 | box, checkpoint, clock, crumble, crystal, gate, pit, rail |
| school-miami | 275 | 5 | checkpoint, rail, vertramp |
| shopify-beach | 10 | 1 | trampoline |
| shopify-atlantis | 1 | 0 | Basic contacts |
| jungle-cup | 443 | 5 | rail, vertramp |
| crystal-trials | 159 | 2 | box, checkpoint, crystal, fuse/switch, gate, mover, phasepad, pit, rail, ropeswing, trampoline, vertramp |
| crystal-trials-rejects | 2553 | 3 | box, checkpoint, crumble, crystal, enemy, fuse/switch, gate, mover, pendulum, phasepad, pit, rail, rope, ropeswing, spinbridge, trampoline, trickgate, vertramp, woodpath |
| crystal-trials-grid-reject | 80 | 1 | box, checkpoint, crystal, fuse/switch, gate, mover, phasepad, pit, rail, ropeswing, trampoline, vertramp |
| bone-yard | 16 | 2 | checkpoint, gate, pit, rail, speedpad, trash can |
| waterpark | 1763 | 5 | bonusplatform, box, checkpoint, clock, crystal, gate, pit, rock, vertramp, water |
| waterpark-cup | 1077 | 5 | gate, rail, rock, speedpad, vertramp |
| wallplant-lab | 24 | 4 | box, checkpoint, gate, rail |
| spin-glide-lab | 119 | 5 | box, checkpoint, fuse/switch, gate, mover, pit |
| sound-check | 313 | 16 | box, checkpoint, clock, crumble, crusher, crystal, enemy, firetiki, fuse/switch, gate, glass, hanging bridge, mover, pendulum, phasepad, pit, rail, returnportal, rope, ropeswing, sign, slotstep, speedpad, spinbridge, stone, swim, trampoline, trash can, trickgate, vertramp, water |
