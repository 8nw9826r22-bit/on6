# SIMFLATTC - Alfa Romeo 4C, one realistic camera

A browser driving game (three.js r128, static files, no build step). You drive a 2014 Alfa Romeo 4C round a 1.9 km loop through a derelict industrial estate just after rain, seen through one simulated 360 camera on a pole behind the car.

## Put it online
Upload every file in this folder to one GitHub Pages folder. Nothing goes in subfolders. To try it locally: `python3 -m http.server`, then open http://localhost:8000. Opening `index.html` directly from disk does not work, because browsers block file loading that way.
Needs a browser with WebGL 2 and `DecompressionStream` (Chrome 80+, Safari 16.4+, Firefox 113+).

## Controls
| | Keyboard and mouse | Touch |
|---|---|---|
| Throttle / brake, reverse | W S or up/down arrows. Half pedal; hold Shift for full | GAS and BRAKE sliders |
| Steer | A D or left/right arrows | arrow buttons, or TILT |
| Handbrake | Space | HAND BRAKE |
| Gears | M automatic / manual, E up, Q down | A / M, GEAR buttons |
| Traction control, lights | T, L | TC, LIGHTS |
| Respawn | Enter | RESET |
| Move the camera round the car | drag | drag anywhere on the picture |
| Camera distance, 1 to 6 m | mouse wheel | pinch |
| Default view | V or double-click | VIEW or double-tap |
| Settings, frame rate, hide help | G, F, H | Settings |

## Picture settings
Low (phones), Medium (laptops), High (desktop graphics card), under Settings or with `?q=low|medium|high`. If the frame rate drops, the game lowers its internal resolution in steps and raises it again later.
Every strength of the camera look is in the `CFG` object at the top of `game.js`: lens curve, edge smear, colour fringing, vignette, shutter, exposure, colour, noise, sharpening, compression, lens dirt, pole stiffness.

## Physics (`physics.js`)
The old physics was replaced. It has no rendering code, so it also runs in Node.

- Kerb weight plus driver, 1,193 kg (the old file used the 1,050 kg dry weight), 41/59 distribution.
- Four sprung corners, four unsprung wheels, front anti-roll bar only, dampers, bump stops, roll centres, anti-dive and anti-squat. Load transfer comes out of this instead of a formula.
- Tyres: combined slip, load sensitivity, relaxation length, grip loss with sliding speed, tread temperature, self-aligning torque.
- Surface: grip, water depth and roughness are read from the same map that draws the road. Damp tarmac, damp concrete, puddles and mud all differ; deep water adds drag and can aquaplane.
- Open differential plus a brake-based Electronic Q2, because the real 4C has no locking differential.
- Turbo lag, twin-clutch shifts with overlapping torque, launch slip, engine braking, ABS per wheel, traction control (T).
- Road joints and unevenness feed the suspension, which moves the camera. Nothing is random.
- Hitting scenery applies an impulse at the contact point (15 % rebound plus friction), so off-centre hits spin the car.

| | Real 4C | Old physics | New, dry and warm | New, damp tarmac | New, damp concrete |
|---|---|---|---|---|---|
| 0-60 mph | 4.1-4.6 s tested, 1 ft roll-out | 4.4 s | 4.7 s, about 4.3 s with roll-out | 5.6 s | 5.8 s |
| 0-100 km/h | 4.5 s claimed | 4.6 s | 4.9 s | 5.8 s | 6.0 s |
| Quarter mile | 12.9 s at 172 km/h, average of tests | 12.8 s at 182 | 13.2 s at 175 | 14.0 s | 14.2 s |
| 100-0 km/h | 35-36 m claimed | 34 m | 36 m | 50 m | 54 m |
| Cornering, 50 m radius | 1.1 g claimed | 1.03 g | 0.99 g | 0.77 g | 0.72 g |
| Top speed | 258 km/h | 262 km/h | 253 km/h | | |

Published figures used: Alfa Romeo 4C technical sheet (weight, distribution, dimensions, ratios, torque, steering), road-test averages from 0-60specs.com, wet and dry friction from TRL report PPR073. Spring, damper, inertia, roll-centre and tyre-curve values are estimates: Alfa and Pirelli do not publish them.

## How the light works
The sun never moves, so sun, sky, bounced light and occlusion were path traced offline into a lightmap (2048 x 2496, sun shadows at double that) and into the vertices of small parts. The car takes its light from a 4 m probe grid, its sun shadows from a real-time map that includes nearby buildings, and its reflections from a live cube (Medium, High) or from 116 captures round the loop (Low). Puddles use a planar reflection on Medium and High and the captures on Low.

## Credits and licences
**Car model:** "2014 Alfa Romeo 4C Launch Edition (MY15)" by Ddiaz Design, https://sketchfab.com/3d-models/2014-alfa-romeo-4c-launch-edition-my15-b7b7be7d4da74ff6b5a7526f60427b0b, **CC BY-NC-SA 4.0** (https://creativecommons.org/licenses/by-nc-sa/4.0/). Changes: converted to `car.dat`, wheels separated, occlusion baked, materials and paint replaced in shaders. You may not use it commercially, and changed versions of the model must carry the same licence.

**three.js r128:** MIT licence.

**Surfaces, props, decals and sky:** all CC0 (public domain), from Poly Haven (polyhaven.com) and ambientCG (ambientcg.com), fetched through the mirrors at github.com/zuujis-cc0.
- Sky: table_mountain_2_puresky, tilted so the sun stands at 19 degrees and desaturated.
- Surfaces: asphalt_02, asphalt_pit_lane, concrete_floor_damaged_01, damaged_concrete_floor, concrete_debris, mud_forest, concrete_wall_006, concrete_wall_007, dirty_concrete, worn_mossy_plasterwall, worn_plaster_wall, factory_brick, damaged_plaster, worn_corrugated_iron, asbestos_sheet_02, painted_metal_shutter, rusty_metal_04, rust_coarse_01, painted_concrete, concrete_layers_02, weathered_planks.
- Props: Barrel_01, Barrel_02, barrel_03, cardboard_box_01, cement_bag, concrete_road_barrier, concrete_road_barrier_02, dead_tree_trunk, dry_branches_medium_01, exterior_aircon_unit, metal_trash_can, modular_electricity_poles, modular_fire_escape, modular_industrial_pipes_01, old_military_crate, overhead_crane, plastic_jerrycan, power_box_01, propane_tank, rollershutter_door, sand_rocks_small_01, security_camera_01, trashbag, utility_box_01, utility_box_02, wooden_crate_01.
- Decals: AsphaltDamage001, AsphaltDamageSet001, AsphaltDamageSet002, CardboardSet001, GraffitiSet001, LeafSet028, LeafSet030, Leaking001, Leaking003, Leaking004, Leaking005, Leaking006, Leaking007, Leaking008, Leaking010C, ManholeCover005, ManholeCover009, ManholeCover011, RoadLines010, RoadLines013, RoadLines019A, RoadLines022A.

Trees, dry grass, wire mesh, cracks, rust streaks, skid marks, buildings and the estate layout were generated for this game.
