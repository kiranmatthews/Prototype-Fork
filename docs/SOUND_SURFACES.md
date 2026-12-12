# Surface and level inventory

Generated from the game catalogue with `node tools/player-foley/inventory.mjs --write`. See the [listening guide](PLAYER_FOLEY.md) and [trigger map](PLAYER_SOUND_MAP.md).

86 registered levels, 82 with source component lists. These generated levels require live inspection instead of a static component scan — jungle, dark, warproom, beachfront.

## Surface tags

This column runs the material resolver with the texture name alone. A tag marked “support” defers to collision metadata and eventually concrete. Wet contact, bridge boards, cloud roads, crates, sticky surfaces, beach sand, ice, rims and nets can override a texture. Counts include authored pieces, not square metres or playback events.

| Texture | Pieces | Texture alone | Example level and part |
| --- | ---: | --- | --- |
| (untagged) | 15945 | support | treehouse-trail / Secluded bonus nook behind the left corridor planting |
| solid | 2322 | support | treehouse-trail / Exact visible river stone support 1 |
| stone | 1353 | stone | jungle-terraces / Jade teaching halfpipe solid side retaining wall |
| rally-mud | 1169 | mud | coconut-cart-rally / Packed stadium dirt |
| pavement | 645 | concrete | flats / ramp |
| desert-trail | 574 | dirt | bryce-canyon / Packed sandstone trail 64 |
| country-turf | 255 | grass | country-club / Estate / continuous landscaped turf |
| coast-terrain | 210 | support | test / Test Course 0 |
| castle-stone | 164 | stone | ghost-train / Solid reveal doorway wing |
| bay-paving | 152 | concrete | coastal-street-run / Market Flat |
| checker | 133 | concrete | spaghetti-rails-platforming / 01 / The Snarl · choose a thread |
| snow | 129 | snow | bonus-powderkeg-peak / Loading bay: arrival and the opening pile |
| custard-sandstone | 108 | stone | slipstream-race / Broken colonnade · steer through the open side |
| bridge-timber | 103 | wood | sky / Lashed transverse boards |
| spaghetti-basalt | 102 | stone | spaghetti-rails / Race kicker / 1 |
| waterslide-fiberglass | 101 | concrete | slipstream-race / Race starting grid |
| wood | 99 | wood | treehouse-trail / Surviving bridge abutment support |
| jungle | 84 | grass | jungle-terraces / Jade teaching halfpipe |
| country-gravel | 84 | dirt | country-club / Fairway / sculpted racing surface |
| castle-bath | 74 | concrete | ghost-train / Supported castle paving and ramp |
| dirt | 72 | dirt | jungle-terraces / Fern court: learn the reward and skating lanes |
| plank | 68 | wood | bryce-canyon / Opening boardwalk · raised timber takeoff |
| treehouse-loam | 60 | dirt | treehouse-trail / Clearing into enclosed jungle |
| waterfall-basalt | 59 | stone | bonus-waterfall-climb / Spillway arrival |
| kook-cedar | 57 | wood | rooftop-relay / Coral Cove / 1 · building mass |
| ice | 56 | ice | bonus-powderkeg-peak / Ice locker: slick floor under the stamper |
| crown-limestone | 48 | stone | jungle-gate-run / Split Gate fuse court |
| tribal-sunstone | 44 | stone | tribal-run / Rainwash Chutes · rooted climbing path |
| nightworks-path | 42 | dirt | nightworks-after-hours / Freight loading dock |
| desert-sandstone | 42 | stone | bryce-canyon / Packed sandstone trail 2432 |
| kook-metal | 41 | metal | rooftop-relay / RR:1 shed roof |
| treehouse-timber | 40 | wood | treehouse-trail / Long sunlit cavern timber halfpipe |
| bay-terracotta | 40 | stone | coastal-street-run / Market Canal Gap launch |
| sand | 39 | sand | coastal-street-run / Bahia continuous Treehouse sand 1 |
| metal | 38 | metal | side-platform-lab / Loop: the pad carries you round it |
| tribal-weave | 37 | wood | custard-creek / Waterfall spring 1 |
| bahia-plaster | 37 | concrete | coastal-street-run / Bahia sandstone seawall 1 |
| coast-timber | 35 | wood | test / Test Course 62 |
| country-sand | 33 | sand | country-club / Race hazard / deep sand pit |
| coast-bedrock | 25 | stone | slipstream-race / Waterpark hillside / outside the race |
| castle-timber | 24 | wood | ghost-train / Solid Meshy carved banquet table |
| coast-stone | 18 | stone | sky / Cloudhead temple |
| creek-raft | 18 | wood | custard-creek / Reedbed ferry |
| bay-stucco | 17 | concrete | country-club / Clubhouse / seated foundation |
| waterfall-timber | 15 | wood | bonus-waterfall-climb / First waterwheel |
| treehouse-stone | 14 | stone | treehouse-trail / Visible shallow clear riverbed |
| kook-paving | 14 | concrete | rooftop-relay / RR:0 roof |
| bridge-ice | 11 | ice | sky / Frozen water over lashed boards |
| crown-timber | 10 | wood | drowned-crown / Optional salvage balance beam |
| kook-branch-metal | 9 | metal | rooftop-relay / RR:210 roof |
| asphalt | 7 | asphalt | flats / platform |
| tribal-wet-moss | 6 | grass | tribal-run / Rainwash Chutes · wet moss chute |
| treehouse-beach | 5 | sand | treehouse-trail / Continuous painted opening ground 0 |
| night-quarry-slate | 5 | stone | bonus-nightworks / Bonus arrival and observation |
| grass | 5 | grass | sound-check / Grass · floor |
| rubber | 5 | rubber | sound-check / Rubber · floor |
| goo | 4 | mud | side-platform-lab / Sticky floor: 9 m at 1.4 m/s |
| nightworks-basalt | 3 | stone | nightworks-after-hours / Counterweight ridge 1 |
| waterfall-bark | 3 | wood | waterfall-climb / Ride the fallen cedar |
| sunny-sand | 1 | sand | jungle-cup / Motu / sand island shelf |

## Authored flags and water styles

| Flag | Pieces |
| --- | ---: |
| groundSpeedLimit | 799 |
| jungle-stream | 271 |
| slip | 103 |
| cloudRoad | 59 |
| water | 31 |
| beachSand | 19 |
| swimDepth | 15 |

## Places to investigate

This table identifies candidate fixtures by their source components. Some cues depend on flags, actor state or a particular mode. The live inspector identifies the output for a specific contact. Normal floors, walls, ramps, camera nodes and decorative geometry are omitted from the feature lists.

| Level ID | Pieces | Surface tags | Fixtures |
| --- | ---: | ---: | --- |
| treehouse-trail | 2359 | 7 | bonusplatform, box, checkpoint, clock, crystal, enemy, gate, pit, rail, rope, vertramp, water, woodpath |
| jungle-terraces | 5804 | 4 | bonusplatform, box, checkpoint, clock, crystal, enemy, firetiki, fuse/switch, gate, pit, rail, torch, vertramp |
| cinder-sanctum | 2758 | 3 | bonusplatform, box, checkpoint, clock, crusher, crystal, enemy, firetiki, fuse/switch, gate, pendulum, pit, rail, torch, vertramp |
| flats | 332 | 4 | box, checkpoint, clock, crystal, enemy, fuse/switch, gate, rail, vertramp |
| country-club | 3750 | 6 | box, enemy, gate, rail, speedpad, swim, water |
| sky | 479 | 5 | bonusplatform, box, checkpoint, clock, crumble, crystal, enemy, fuse/switch, gate, hanging bridge, rail, rope |
| skystream | 1389 | 2 | box, checkpoint, clock, gate, vertramp |
| coconut-cart-rally | 2949 | 2 | box, gate, pit |
| slipstream-race | 3888 | 5 | box, crumble, crusher, fuse/switch, gate, mover, pit, rail, speedpad, swim, trampoline, vertramp, water |
| test | 4082 | 4 | box, checkpoint, clock, crumble, crusher, crystal, enemy, fuse/switch, gate, mover, pendulum, rail, ropeswing, stone, vertramp |
| carlisle-coast | 1396 | 2 | bonusplatform, box, checkpoint, clock, crystal, fuse/switch, gate, mover, pit, rail, trampoline |
| custard-creek | 4582 | 7 | box, checkpoint, clock, crumble, crusher, crystal, enemy, fuse/switch, gate, mover, pendulum, pit, rail, stone, trampoline, vertramp, water |
| tribal-run | 2339 | 7 | bonusplatform, box, checkpoint, clock, crystal, enemy, firetiki, gate, mover, pit, rail, water |
| rumblewater-run | 2906 | 4 | bonusplatform, box, checkpoint, clock, crumble, crystal, gate, pit, rail, torch, tumblezone, vertramp, water |
| rolling-bones | 4061 | 4 | bonusplatform, box, checkpoint, clock, crumble, crusher, crystal, fuse/switch, gate, pendulum, pit, rail, stone, torch, tumblezone, vertramp, water |
| hollowwake-descent | 2708 | 2 | box, checkpoint, clock, crumble, enemy, gate, pit, rail, tumblezone, water |
| nightworks-after-hours | 440 | 3 | bonusplatform, box, checkpoint, clock, crystal, enemy, gate, mover, pendulum, phasepad, rail, torch, vertramp |
| spaghetti-rails | 1789 | 3 | box, gate, rail, speedpad, trampoline, vertramp |
| spaghetti-rails-platforming | 2559 | 2 | checkpoint, crystal, gate, rail, speedpad |
| bryce-canyon | 5318 | 5 | bonusplatform, box, checkpoint, colouredgem, crystal, gate, pit, water, woodpath |
| bonus-level | 49 | 2 | box, gate, mover, rail |
| coastal-street-run | 9442 | 5 | box, checkpoint, crusher, crystal, enemy, gate, pit, rail |
| jungle-gate-run | 3116 | 4 | bonusplatform, box, checkpoint, clock, crumble, crusher, enemy, firetiki, fuse/switch, gate, mover, pendulum, phasepad, pit, rail, spinbridge, torch |
| meshylook-thorns | 47 | 2 | gate, pit, rail, thorn |
| drowned-crown | 1620 | 5 | bonusplatform, box, checkpoint, crumble, crusher, crystal, enemy, gate, hanging bridge, mover, pit, rail, returnportal, torch, water, woodpath |
| bonus-easy | 48 | 2 | box, gate |
| bonus-bryce-canyon | 103 | 2 | box, fuse/switch, gate, pit |
| bonus-treehouse-trail | 114 | 2 | box, gate, pit |
| bonus-jungle | 1682 | 3 | box, enemy, fuse/switch, gate, spinbridge, water |
| bonus-test-course | 160 | 3 | box, fuse/switch, gate, pit |
| bonus-sky-bridge | 86 | 3 | box, gate, pit |
| bonus-nightworks | 100 | 2 | box, fuse/switch, gate, torch |
| bonus-beachside-run | 231 | 2 | box, crumble, enemy, fuse/switch, gate, spinbridge, woodpath |
| bonus-coastal | 981 | 2 | box, crumble, enemy, fuse/switch, gate, mover, phasepad, spinbridge |
| bonus-codex-switchback | 174 | 2 | box, fuse/switch, gate, pit |
| bonus-waterpark | 135 | 2 | box, fuse/switch, gate, pit |
| bonus-nightworks-after-hours | 119 | 2 | box, gate, mover, phasepad, torch |
| bonus-jungle-terraces | 152 | 2 | box, fuse/switch, gate, pit, torch |
| bonus-drowned-crown | 131 | 2 | box, fuse/switch, gate, pit |
| bonus-bone-yard | 136 | 2 | box, fuse/switch, gate, pit |
| bonus-custard-creek | 323 | 2 | box, gate, pit, water |
| bonus-carlisle-coast | 88 | 2 | box, gate, mover, pit, trampoline, water |
| bonus-mayfield-mall | 126 | 2 | box, fuse/switch, gate, pit |
| bonus-skystream | 66 | 2 | box, gate |
| bonus-tribal-run | 305 | 4 | box, crumble, fuse/switch, gate, pit, trampoline, water |
| bonus-waterfall-climb | 173 | 4 | box, crumble, fuse/switch, gate, mover, pit, spinbridge, water |
| bonus-jungle-gate | 590 | 2 | box, fuse/switch, gate, pit, torch |
| bonus-rooftop-relay | 152 | 3 | box, fuse/switch, gate, pit, spinbridge, water |
| bonus-rumblewater-run | 228 | 3 | box, crumble, fuse/switch, gate, pit, torch, water |
| bonus-rolling-bones | 111 | 2 | box, crumble, gate, mover, pit, torch, water |
| bonus-cinder-sanctum | 192 | 3 | box, firetiki, fuse/switch, gate, pit, torch |
| bonus-powderkeg-peak | 97 | 7 | box, crumble, crusher, fuse/switch, gate, pit, torch |
| crab-chief | 171 | 4 | box, gate, pit, rail, torch, woodpath |
| ghost-train | 3854 | 4 | box, checkpoint, clock, crystal, enemy, gate, mover, pendulum, pit, rail |
| codex-lab | 4769 | 3 | bonusplatform, box, checkpoint, clock, crystal, enemy, fuse/switch, gate, mover, pit, rail, vertramp |
| side-pipe-lab | 400 | 3 | box, checkpoint, clock, crumble, crusher, enemy, fuse/switch, gate, mover, phasepad, pit, rail, slotstep, trampoline, vertramp |
| side-pipe-lab-forward | 394 | 3 | box, checkpoint, clock, crumble, crusher, enemy, fuse/switch, gate, mover, phasepad, pit, rail, slotstep, trampoline, vertramp |
| side-platform-lab | 399 | 10 | angryball, bonusplatform, box, checkpoint, clock, colouredgem, crumble, crystal, enemy, firetiki, fuse/switch, gate, glass, grindosaurus, hanging bridge, metal, mover, pendulum, pit, rail, returnportal, rope, ropeswing, sign, speedpad, spinbridge, stone, swim, terrain, thorn, torch, trampoline, trickgate, trickrail, tumblezone, vertramp, water, woodpath |
| ember-court | 52 | 1 | checkpoint, gate |
| cave-collapse | 135 | 2 | checkpoint, gate, pit, rock, torch |
| waterfall-climb | 957 | 6 | bonusplatform, box, checkpoint, clock, crumble, crystal, enemy, gate, mover, pit, rail, spinbridge, trampoline, water |
| powderkeg-peak | 1292 | 6 | bonusplatform, box, checkpoint, colouredgem, crumble, crusher, crystal, enemy, fuse/switch, gate, mover, pit, rail, returnportal, stone, torch |
| jungle-minefield | 2233 | 3 | box, checkpoint, clock, crystal, fuse/switch, gate, rail, terrain, torch |
| rooftop-relay | 2251 | 6 | box, checkpoint, clock, crumble, crystal, gate, pit, rail |
| mayfield-mall | 2876 | 6 | bonusplatform, box, checkpoint, clock, crystal, enemy, gate, pit, rail, vertramp |
| mall | 2376 | 3 | checkpoint, glass, pit, rail, sign |
| school-miami | 275 | 5 | checkpoint, rail, vertramp |
| warehouse-reference | 773 | 5 | box, checkpoint, pit, rail, vertramp |
| kona | 1163 | 2 | checkpoint, rail |
| shopify-beach | 4 | 0 | Basic contacts |
| jungle-cup | 443 | 5 | rail, vertramp |
| warehouse | 877 | 2 | checkpoint, gate, rail, vertramp |
| crystal-trials | 159 | 2 | box, checkpoint, crystal, fuse/switch, gate, mover, phasepad, pit, rail, ropeswing, trampoline, vertramp |
| crystal-trials-rejects | 2553 | 3 | box, checkpoint, crumble, crystal, enemy, fuse/switch, gate, mover, pendulum, phasepad, pit, rail, rope, ropeswing, spinbridge, trampoline, trickgate, vertramp, woodpath |
| crystal-trials-grid-reject | 80 | 1 | box, checkpoint, crystal, fuse/switch, gate, mover, phasepad, pit, rail, ropeswing, trampoline, vertramp |
| bone-yard | 16 | 2 | checkpoint, gate, pit, rail, speedpad, trash can |
| waterpark | 1763 | 5 | bonusplatform, box, checkpoint, clock, crystal, gate, pit, rock, vertramp, water |
| waterpark-cup | 1077 | 5 | gate, rail, rock, speedpad, vertramp |
| backport-lab | 23 | 5 | angryball, box, checkpoint, clock, gate, grindosaurus, returnportal, speedpad, trampoline, trickgate, trickrail, vertramp, woodpath |
| wallplant-lab | 24 | 4 | box, checkpoint, gate, rail |
| spin-glide-lab | 119 | 5 | box, checkpoint, fuse/switch, gate, mover, pit |
| sound-check | 317 | 16 | box, checkpoint, clock, crumble, crusher, crystal, enemy, firetiki, fuse/switch, gate, glass, hanging bridge, mover, pendulum, phasepad, pit, rail, returnportal, rope, ropeswing, sign, slotstep, speedpad, spinbridge, stone, swim, trampoline, trash can, trickgate, vertramp, water |
