# Nitro Cosmos: game plan

Agreed rules for the kart-style game. (The Grand Tour, the old full race, is not part of any cup; it is the fifth tab on the track select.)

## Structure
- Menu (cinematic style): Grand Prix, Single Race or Time Trial, then car, then cup or track.
- Grand Prix: 4 cups of 4 races, 3 laps each. Trophies unlock the next cup.
- Single Race: any track, 1, 3 or 5 laps.
- Time Trial: you alone against the clock; your best lap runs as a ghost car (only in this mode).
- Track select: cup tabs along the top (Q / E to switch, Grand Tour as the fifth tab), the cup's four tracks as numbered cards, and one strip at the bottom with the track name, laps, rival difficulty (hidden in Time Trial) and Race.
- A field of 6: you against 5 simulated rivals. No online play for now.
- Pause (Esc or the HUD button): Resume, Restart race (single races only), Settings, Exit to menu.
- End of a single race: Watch replay, Exit, Play again (Restart or New race). End of a cup race: Watch replay, Exit, Continue. The race keeps running behind the results after you finish.
- Each race loads only its own assets. Set a size and detail limit per track.
- Fixed sky and lighting per track. Some daytime tracks can roll weather for a race (rain, fog or snowfall, about 1 race in 3): `TrackDef.weather`.
- Laps of about 50-60 seconds (changed 2026-11-08 after playtesting: the 25-35 s loops felt tiny). A lap is a journey: it leaves the start, goes somewhere new and comes back another way. You should not see the whole track from one spot.
- Design driving first: each track gets 2-3 signature moments, at least one fork or shortcut, and a lap change; scenery comes last.

## Driving rules
- No barriers by default. Walls only where the world needs them.
- Leaving the road is allowed. Off-road slows you, so cutting a corner is a trade.
- Solid things are solid: crash, then reverse out. Small things can break.
- Reverse is available. A wall behind the grid on lap 1 stops you driving off backwards.
- A fall returns you to the road near where you fell. No visible checkpoints.
- The recovery drone never picks you up mid-jump or while you sit on the road; it only comes for a fall, a car that's stuck, or one that's lost. It sets you down a little ahead, or just behind with a run-up if a jump lies in between, so a rescue never carries you over a jump.
- Laps are checked by hidden progress tracking, so they can't be cheated.
- Each lap should change something on the track.

## Edge kit
Choose every edge on purpose:

| Edge | Result |
|---|---|
| Soft ground | Slows you, can be cut across |
| Solid object | Crash and reverse out |
| Low rail | Scrape along it, a heavy hit can break through |
| Open drop | Fall, then rescue |
| Lower road | Land on another route and keep racing (the preferred fall-back) |
| Deadly surface | Instant rescue |
| Hard wall | Only where you must not go, such as an underwater glass tube |

## Rivals
- Each has a skill level, a personality and its own line, which changes by lap.
- They make mistakes, bump each other, try some shortcuts, fall and get rescued.
- They should not move as one group or always take the best route.

## Races
All 19 are confirmed (16 plus Desert Run, Splash Falls and Tornado Plains, added 2026-11-13): Cosmos Bay (strongly elevated road), Rainforest Run, Neon City, Deep Blue (far more scenery), Sky Islands, Ghost Galleon Bay, Volcano Run, Bobsleigh Peak, Mars Colony, Blossom Pass, Midnight Carnival, The Great Dam, Skyline Cranes, Solar Crown, Hollow Manor, Storm Coast, and Solar Crown as the finale. (Volcano Run replaced Gold Rush Line and Storm Coast replaced the Grand Tour, 2026-11-12.)

## Items and nitro
- Items are in (2026-11-08). Rows of crystals across the road hand out one item each, weighted by place: leaders get mines, shields and darts; the back gets triple turbos and seekers. Items: turbo, triple turbo, dart (straight, bounces off walls; hold brake to throw behind), seeker (follows the road to the car ahead), mine (dropped behind), shield (takes one hit). A hit spins the car out. Press E or Q. Rivals collect and use them too. Tracks mark rows with `items: true`; a track with none gets three automatic rows.
- Earned nitro on the new tracks: the tank starts empty and fills from drifts, jumps and clean landings.

## Agreed details
- Commit a local save point before starting. No pushing.
- Crashes mostly bounce. A hard stop only for a head-on hit at speed.
- Rescue takes about 3 seconds.
- Grass cuts top speed by about 40%.
- The far edge of each world is mountains, sea or a drop, depending on the track.
- 5 rivals, with simple driver names and their own car and colour.
- Easy, Medium and Hard, chosen before a cup.
- Free realistic car models may be downloaded, stating each file and licence first.

## Cups
- Comet: Cosmos Bay, Rainforest Run, Blossom Pass, Neon City
- Nova: Deep Blue, Volcano Run, Bobsleigh Peak, Sky Islands
- Eclipse: Midnight Carnival, The Great Dam, Skyline Cranes, Mars Colony, Clockwork Tower
- Frontier: Desert Run, Splash Falls, Canyon Cable, Beanstalk
- Supernova: Hollow Manor, Ghost Galleon Bay, Storm Coast, Solar Crown (the finale)

## What each cup is
- **Comet Cup: Places you know, pushed further.** Bright, readable, real-world places. Teaches drifting, corner cuts, off-road and recovery. Built and playable.
- **Nova Cup: The road stops being a road.** Each race changes what you drive on: glass tunnels, lava rivers and a steam vent, an ice run, gaps in the sky.
- **Eclipse Cup: Built by people, falling apart.** Machines and structures that change around you: a coaster, a flooding dam, swinging cranes, a Mars colony.
- **Supernova Cup: The final trial.** Haunted, sunken and storm-lashed worlds, ending with the crown in space.

## Art kit
Shared by every track, in `src/kart/art`. New tracks should build from these, not from raw boxes and spheres.
- `atmos.ts`: height fog with sun glow, caustics, on every material.
- `terrain.ts`: four photo layers blended per pixel, rock projected from the side, mountain rings.
- `foliage.ts`: branching trees with leaf cards (cherry, oak, rainforest, pine, snow pine, dead) and grass tufts.
- `water.ts`: depth-coloured water with shore foam.
- `arch.ts`: merged buildings with world-space finishes (stone, wood, plaster, metal, concrete, rock), grandstands, crowds, gates, pagodas.
- `Build.ts`: road decks (asphalt, dirt, wood, ice, steel, glass), kerbs, wear, wet patches, boost strips.
- `public/models/baked`: Poly Haven scans (CC0) shrunk in Blender 5.2, loaded as `bk:<name>` props. Raw scans run 1–1.6 M triangles; baked ones 3–30 k with 512–1024 px WebP textures. The three city buildings (`apartment_a`, `apartment_b`, `factory_a`) are assembled from the Poly Haven facade kits, with lit rooms behind the glass. Scripts in `scripts/blender`: `fetch_ph.py` (download), `bake.py` (shrink), `building.py` (assemble a building), `render.py` (check render). Raw downloads stay outside the repo.

## Driving additions
- Hold a slide and let go for a boost. Longer slides pay more.
- Boost strips on every track.
- Jumps: a `gap` in the road is open air, and the road really stops at its edge (until 2026-11-08 a bug let cars drive on across gaps). Distance depends on speed and the take-off slope, so a gap can need a boost. Fall short and the drone brings you back, far enough before the jump for a run-up. Test gaps with `__gaps(id)`.
- Tricks: tap brake just after take-off for a barrel roll; finish it before landing for a boost, land mid-roll and you lose speed.
- Gliding: a gap marked `glide` opens wings; you sink slowly and can steer.
- Forks: `branches` on a track are second roads that leave the loop and rejoin it. Rivals pick a branch by its odds (a track can change the odds by lap, e.g. a gate that opens). A branch with a jump only a boost clears is taken only with nitro in hand, unless the branch is `bridged` (a moving deck spans the gap, like the Skyline Cranes lift). Rails open only where two roads overlap by a couple of metres, so a fork never leaves a sliver to drop through.
- Catch-up items: Comet and Storm, for the back of the field. Swinging booms guard some shortcuts.
- Camera: the horizon stays level through banked bends; only when the car rolls well past any bank (a corkscrew or loop) does the camera roll with it, so it stays above the deck.
- Moving solids (`World.movers`): the train, rockfalls, snowballs. Rivals look ahead, steer round them and wait for the train.

## Status
- All four cups are built: 16 kart tracks in `src/kart/tracks` (Gold Rush Line's file is kept but no longer registered).
- Tracks can set `gravity` (Mars uses 13 against the usual 26).
- Dev-only test helpers live in `src/kart/devtools.ts` (`__look`, `__race`, `__clear`, `__fly`, `__gaps`); they are not in the production build.
- The Great Dam is rebuilt to the new standard (3.2 km, laps of about 52-60 s): valley town start, hairpin climb, the crest or the narrow service bridge across the dam face, the spillway lip and a glide down the gorge, the turbine hall, a broken bridge you can only clear with a boost, the meander or (from lap 2) the flood channel, and back over the river bridge.
- The kart engine in `src/kart` loads one track at a time. The Grand Tour runs separately as `?tour`.
- The Comet Cup is rebuilt to the same standard (2026-11-08):
  - Cosmos Bay (2.8 km): seafront promenade, hillside town, lighthouse headland, a tall cable-stayed bridge to the island, a cove jump, the low causeway back, the east cliffs, then round the harbour or off the pier (boost only). Lap 2 wind and waves over the causeway; last lap a storm swell.
  - Rainforest Run (2.9 km): river village, rope bridge or the muddy ford, a ledge behind the waterfall, switchbacks up the cliff, a walkway through the tree crowns, a glide down to the temple, round it or through its tunnel. Lap 2 rain, mud and a sliding stone trap in the tunnel; last lap the river is up.
  - Blossom Pass (3 km): lakeside village, a corridor of red gates, hairpins to the summit temple and round the pagoda either way, then the sweeping descent or the ridge road with a boost-only ravine jump, the red bridge by the falls. Lap 2 wind, petals and lanterns; last lap valley mist.
  - Neon City (3.15 km): boulevard, neon market hall, a spiral ramp round a tower up to the expressway, the double-decker (covered lower deck or open upper deck), a jump over a missing span, the canal, then the plaza or the crate-filled alley. Lap 2 trams; last lap blackout.
- The Nova Cup is rebuilt to the same standard (2026-11-08):
  - Deep Blue (2.8 km, underwater gravity so jumps float): out of the station dome, round the galleon or through its ribs, a glass chute into the trench and a jump over a broken section of tube, then the sunken city or the maintenance tube in the kelp. Lap 2 leaks on the deck; last lap red emergency light.
  - Gold Rush Line (2.6 km): main street beside the railway, two level crossings with the train, over the mesa or through the mine under it (ore carts cross from lap 2), a jump over the broken trestle, and a canyon short cut the dynamite opens on lap 2. Last lap the train runs faster.
  - Bobsleigh Peak (3.3 km, ground now built to follow the route instead of a deep trench): summit village, ski-jump in-run and a glide down the landing hill, the ice chute or the forest trail with its creek jump, round the frozen lake or across the ice, then the rack railway back up. Lap 2 snowballs; last lap blizzard and cracking ice.
  - Sky Islands (3.2 km): island leaps, the glass highway, the glass bridge or the deck along a moored airship, a glide off the summit island. Lap 2 crosswind; last lap a gale and drifting rocks.
- The Eclipse Cup is rebuilt to the same standard (2026-11-09):
  - Midnight Carnival (3.2 km): down the midway and through the neon fun house, up the coaster's lift hill, the drop and camelback, a boosted launch over the flume pond or the log-flume channel, through the middle of the big top and past the carousel. Lap 2 fireworks and dodgems on the plaza; last lap a coaster car runs the track with you.
  - Skyline Cranes (3.1 km, every metre on the roofs): podium-roof start, down to the low roofs, a boosted leap across the avenue or round by the service bridge, ramps up to the high roofs, a drop across the gap to the next block, the climb to the summit tower and a glide off it, or the scaffolding on the half-built block. Lap 2 crane loads hang across one lane; last lap gusts on the roofs.
  - Mars Colony (3.2 km, low gravity): out to the crater, a leap in and a launch out (or the rim road), a long floaty leap over the rift, the climb up the mesa and a glide off its edge (or the lava tube through it), home through the big dome. Lap 2 dust storm and dunes drifting over the road; last lap the rocket launches.
- The Supernova Cup is rebuilt to the same standard (2026-11-09):
  - Hollow Manor (2.9 km): the long drive, the great-hall ramp and the jump off the wing roof into the graveyard, the chapel bluff or the hedge maze, a boosted leap over the boathouse inlet or round on the boardwalk, the lake shore home. Lap 2 storm; last lap ghosts.
  - Ghost Galleon Bay (3.2 km): the quay and the town, the lighthouse headland and a glide off the cliff to the piers (or the rope bridge across the cove), the wreck's deck and the bow jump, a leap off the broken pier to the islet (a pad or a trick off the bow jump carries you), the sea cave, the causeway, the west hills or the smugglers' tunnel. Lap 2 tide; last lap the phantom galleon.
  - Solar Crown (3.1 km), new look: a white and blue orbital station over a banded gas giant, the sun a bright disc in a dark, starry sky, nebula, asteroids, solar wings, a crown ring with spires. A boosted leap between modules, a glide off the crown's highest spire (or the solar array), a jump between docking arms (or the glass maintenance tube). Lap 2 solar flare and solar wind; last lap debris across one lane.
- Rails now open by themselves only where another road actually runs alongside (a fork or a join), so no point needs `rail: ''` at a junction any more, and nothing opens before the branch has split off.
- Track upgrades follow the blueprints in `bps/` (one PDF per track): each track gets one core mechanic. Shared engine pieces come first, each proven on one track.
- Engine piece 1, moving road (2026-11-09): `World.platforms` are moving decks a car can drive on (sloped tops allowed, so they can be ramps). A car on one is carried along; its speed is measured against the deck while on it, and it keeps the deck's speed when it leaves, through the air until it lands. Rivals treat a deck as road, line up on it and ride it.
- Gold Rush Line proof (3.26 km, laps about 50-65 s): a Railway branch runs along the track bed. The train is a car-carrier rake (ramp wagon, flat cars, a kicker at the front) that paces itself to meet the player on that stretch; catch it, drive up, run along the wagons and launch off the kicker over the engine at about 95 m/s. The wagons are only drivable on that stretch; everywhere else the train is a wall. A loop round the south of town was added for length.
- Moving road on four more tracks (2026-11-09), using `movingDeck` and `findGap` in `tracks/parts.ts` (a deck laid over a gap in the road):
  - Cosmos Bay: a two-leaf drawbridge over the harbour mouth lifts on a cycle (flat, then a ramp you jump the split from, higher from lap 2, faster on the last lap).
  - Skyline Cranes: a crane in the street swings its jib into line across the rooftop gap; in line you drive over it, swung away you jump.
  - Sky Islands: the airship deck is no longer fixed; it drifts along its length and rises and sinks under you, more from lap 2.
  - Bobsleigh Peak: the ice road crosses an open lead on drifting floes, which drift further on the last lap.
- Engine piece 2, force zones (2026-11-09): `World.zones` push (currents, gusts), swirl and pull (dust devils, blasts), steer (`grab`, mud ruts) or throw up (`lift`, vents). `roadZones` and `zoneFx` in `tracks/parts.ts` lay zones along a road and show them as drifting specks.
  - Deep Blue: sideways currents through the flooded tubes (stronger from lap 2, reversed on the last lap), a cross-current over the broken tube, bubble vents in the trench.
  - Rainforest Run: the river carries you downstream across the ford (strong on the last lap); mud ruts past the ruins drag the car from lap 2.
  - Mars Colony: dust devils sweep back and forth across the road from lap 2 and swirl you; the rocket's blast shoves you on the last lap.
  - Ghost Galleon Bay: waves break across the causeway every few seconds and push you sideways, bigger with the tide.
- Clean-up pass on the nine upgraded tracks (2026-11-09) with a new dev scanner, `__clutter(id)`, which lists anything visible sitting on a road. Fixed: mine timbers over the Gold Rush main road, rooftop parapets across the Cranes forks, Deep Blue tubes standing across the other road at forks. Engine: a branch now takes the main road's height where they overlap and eases away, so forks have no ledges (ends near a jump are left alone).
- Engine pieces 3-6 (2026-11-09):
  - Locked-on rails (`lock: true` points): no steering, you lean into bends; lean wrong in a hard bend and you're thrown and lose speed. `railTrack` draws the rails. Used on the Carnival coaster (lift hill, drop, camelback) and the Gold Rush mine carts.
  - Vertical loops (`loops` on a track): you ride round the hoop; gravity takes speed off and too slow at the top drops you out. `loopTracks` draws them. Carnival has one at the bottom of the coaster drop, Solar Crown two.
  - Routes that change during a race: Hollow Manor's ground-floor Gallery, whose doors slam shut on a cycle (rivals only go in when the doors will still be open); Cosmos Bay's beach road, dry and quick on lap 1, wet from lap 2, under water and closed on the last lap.
  - Traffic: Neon City has cars, vans and taxis in the outer lanes (5 on lap 1, 10 at rush hour).
  - Drift chains: drifts released one after another pay more each time (strongest on Blossom Pass, `driftChain: 0.4`). Only the player's car earns drift boosts, so rivals don't use it.
  - Updrafts (`rise` zones) lift gliding cars: Sky Islands has them under the summit glide.
  - Bobsleigh Peak's chute has curved ice walls, higher on the outside of bends, and riding the outside wall through a bend slings you on.
  - Ghost Galleon Bay: on the wreck decks you slide with the ships' roll, harder from lap 2.
- Physics fixes: a car coming down beside a cliff hits it as a wall instead of snapping up onto it (cars used to hop up mesas); cars come out of a loop on the road.
- Blueprint pieces finished (2026-11-10):
  - Mars Colony: the crater is a steep banked bowl round its east wall; riding high on the outside pushes you on to the launch.
  - Deep Blue: a whirlpool basin after the tube break. One side carries you forward, the other drags you back, the eye bogs you down; stronger from lap 2, reversed on the last lap.
  - Skyline Cranes: a crane-lift fork. A hoisted deck ramps from the low roof to the high one on a cycle, with a lamp, and a boom gate that holds you until there's time to cross.
  - Hollow Manor: the cellar route under the hall, boarded until lap 2, when the floor gives way.
  - Blossom Pass: the descent is a stack of six hairpins; the climb was straightened to keep laps near a minute.
  - Rainforest Run: a vine-swing fork beside the rope bridge (World.vines, Racer.catchVine/stepSwing). Let go with nitro or brake just after the bottom for the fast line; too soon and you're in the river; hang on and it lets go at the top.
  - Neon City: a hole in the upper deck (boost over it or drop to the lower deck), and two billboards you can ride sideways (World.wallRides, Racer.catchWall/stepWall, parts.wallPanel).
  - Ghost Galleon Bay: the hulls, masts and sails visibly roll with the deck push.
- Engine and rival fixes in the same round:
  - Rivals only take a boost-only shortcut with nitro in hand.
  - A rival waiting at a gate isn't rescued as stuck.
  - Circuit.shut keeps cars off (and out of rescues onto) a closed road.
  - Solar Crown's habitat leap shortened so the pads clear it.
- Polish: forks and shortcuts drawn on the minimap; shaped city cars in Neon traffic; a more detailed steam engine; mist fades as you reach it; Mars has single-sided small domes, less mist and less dome grass.
- Round of 2026-11-11:
  - Half-pipe road (`pipe` point option): the road curves up into walls; gravity pulls you back down and a swoop off a high wall gives a burst. Used on the Mars canyon run.
  - Twisting road (`roll` point option): the road turns over about its length and the car sticks to it upside down, steering as normal; too slow at the top and you drop off. A corkscrew on Solar Crown. (Racer.startTwist/stepTwist, Circuit.at.)
  - Touch controls in kart races, with an item button that glows when an item is ready.
  - Replays: every race is recorded; "Watch replay" on the results screen plays it back with changing camera angles. Items and moving scenery aren't re-synced in the replay.
  - Vector 88 is a hand-built model (art/heroCar.ts).
  - Deep Blue sea creatures were invisible (the loader collapsed the skinned meshes); fixed. They now swim, with a dark back and pale belly.
- Round of 2026-11-11 (2):
  - Rescue drone: puts you down rolling and only a short run-up before a jump, never on a twist or over a gap, and the flight is quicker (2.2 s).
  - Black screen: Sky Islands' updraft specks had NaN positions (round zones have no turn); fixed. The broken-pixel filter uses isnan/isinf (a self-compare is optimised away on Intel through ANGLE); dynamic resolution changes at most every 6 s and only after two slow readings; guards against a broken camera or car position.
  - Road clean-up for track-built geometry (tidy.carveRoads): anything in the lanes at car height is cut, with any fixed solid there. Gold Rush buildings on the canyon rims (floating over the road) are gone.
  - Rivals: a mistake over an open drop is a wobble to the edge, and they hold the middle of narrow decks with an open side.
  - Blossom drift gate: link five drifts down the hairpins and the gate at the fifth opens on a cut past the last one; lanterns show your chain.
  - Hollow Manor: hedges close one half of the maze at two places; the layout changes every lap.
  - Deep Blue vent field: vents at the foot of a high glass deck throw you up onto it, over the broken tube.
  - Midnight Carnival bumper arena: a route across the dodgem rink; bumper cars and padded walls knock you aside (Solid.bounce). The dodgems no longer come out onto the plaza road.
  - Replays now include whatever moves in the scene (trains, lifts, doors, bumper cars, item shots), found by watching the scene during the race.
  - Vector 88 rebuilt with a smooth lofted body and canopy.
- Still open: Mars performance trimmed but not measured on the target laptop.
- Fixes from playtest (2026-11-09):
  - Black flashing screen: a single bad pixel (not a number, or over the half-float limit when many additive glows stack) was smeared over the whole frame by the bloom blur. A cleaning pass right after the scene render (`engine/PostProcessing.ts`) now removes such pixels. Measured: Sky, Mars, Deep and Solar went from up to 54 fully black frames per race to none.
  - Props on or beside roads: `kart/tidy.ts` runs after every track loads. Scattered props (trees, rocks, lamps, crates) standing on a road are removed; tall ones within a few metres of a road edge get a solid post sized so it never reaches onto the road. Anything with `userData.keep` (items) is left alone.
  - The Dam's river-bridge arch now follows the road and stands outside its edges, with solid feet.
  - Dev tools: `__dark(id)` races with items and watches for black frames; `__ghosts(id)` lists props you could drive through.
- New engine option: `tunnel` points run inside a hill (no carving, no supports; the track builds the bore).
- Engine fixes found while building them: cars keep their speed in the air (no braking or drag mid-jump); mud lying on the road now slows you; stacked roads (a road passing over itself) pick the higher deck; steep hillsides block cars like walls; terrain never pokes through raised roads or into jump paths; rivals hold their fork choice until clear of the fork, keep to the middle through it, brake for real bends before jumps, and skip a shortcut they just fell off.

- Round of 2026-11-12:
  - Volcano Run (3.0 km, laps about 47-53 s): black-sand beach, the east flank in climbing sweeps, round the crater rim over a lava lake and a smoking cone, down the west side over one lava river on a bridge and another off a steam vent (a `lift` zone). Branches: a lava tube off the rim; a cooled flow across the east flank, molten and shut on lap 1, open from lap 2. Last lap: ash, a red sky, and lava bombs (with impact sounds). Ridged flanks and glowing cracks beside the road.
  - Storm Coast (3.2 km, laps about 49-55 s), the Supernova finale: harbour village (cottages with slate roofs, lit windows), cliff road, lighthouse with a sweeping beam, the sea bridge with a drawbridge that lifts into a ramp (a tilting moving deck), the island, the breakwater where waves shove you sideways. Calm on lap 1, rain and lightning on lap 2, full storm on the last lap (screen flashes, thunder). Branch: a cliff tunnel.
  - Cars: 8 (Zephyr and Vortex SR replaced Rotor GT and Aurora on 2026-11-13, keeping their ids and stats; then Stiletto V12, Goblin V12, Cheetah, Mohawk, Patriot XR, Meridian GT); every one takes your paint and faces the right way; combined wheel meshes are split so every car's wheels turn; headlight and tail-light glows, and a beam at night.
  - Rivals tuned per difficulty (speed and catch-up); unfinished rivals get a projected time at the end; last place draws stronger items.
  - No crowds or grandstands anywhere; full-width start line; loops enter and leave a full deck apart; the corkscrew has lit rails and hoops.
  - Roads: ground always under every road (no hill through a hairpin), side roads meet the road they join flush, no rails, edge lights or troughs across another road, ragged ground and broken slabs at road gaps.
  - Night tracks (Manor, Galleon, Carnival) have glowing strips and lamps along both road edges.
  - Race extras: lap-2 and last-lap banners per track (`TrackDef.news`), slow motion when you win, your best lap as a ghost car in single races (saved per track), surface effects (dust on dirt and snow, spray in water, sparks on steel), a loading card with the track's picture, blurb and a tip, track pictures on the menu tiles (`public/previews`), a turntable on the car screen, a podium at the end of a cup, a Restart / Choose another track choice after a single race.
  - Test runs open the game with `?mute`, which forces the volume to 0.

- Round of 2026-11-13:
  - New cars: Zephyr (cartoon sports car, RCC Design, CC BY) and Vortex SR (supercar, SINNIK, CC BY; interior removed and cut to about 90 k triangles). `CarInfo.wheels` names wheel nodes for models that don't call them wheels.
  - Track select rebuilt with cup tabs and smaller cards; a real pause menu.
  - Skyline Cranes: rivals now use the crane lift (wider mouth, a rail along the inside of the split, rails at the gate and the landing, rivals wait at the gate instead of being "rescued").
  - Solar Crown: the camera rolls with the car through the corkscrew.
  - Storm Coast: a lighter lap 1 (paler sky, thinner fog), red-and-white kerbs, brighter verges, an asphalt sea bridge, and a wind farm out in the bay whose blades spin faster as the storm builds.
  - Sky Islands: the rock masses under the islands no longer poke out of the cliff faces; glass decks are frosted so the low sky doesn't glare off them.

## Next
1. Playtest all four cups by hand: length, forks, jumps, items, tricks, the new tracks, rival difficulty.
2. Check the new sounds (thunder, lava bombs) and the sound mix in general.
3. Mars Colony is the heaviest track to draw; trim it further if it stutters.

## Rebuild round of 2026-11-13
Every race must look great and play like nothing else: the theme has to change how you drive, not just the scenery.
- Minimap: round, centred on your car and turning with it (the way you face is up), the road ahead lit in the track's colour, rivals as dots, N on the rim; zooms out a little at speed (ui/RadarMap.ts).
- Volcano Run, rebuilt round the eruption: off the beach into a cave at the mountain's foot, a tunnel under the crater and a spiral (about 2.3 turns) up inside the young cone, lit by lava in the cracks; out of the cone's side onto the vent, which erupts and throws you over the lava lake and the crater rim onto a long landing ramp, then the old descent (lava-river bridge, steam vent). The throw grows every lap; on the last lap the cone erupts by itself. Lap about 53-56 s.
- Mars Colony: the crater is now a terraced open-pit mine (benches banded in rock colours). The haul road spirals down the east wall to the floor and climbs out up a ramp cut in the west wall; a bucket-wheel excavator, conveyors and haul trucks (moving solids) on the floor. The Robot Bridge straight across the pit is shut on lap 1 while robots weld it; from lap 2 two of its sections are panels that robot arms swing in for 6 s and out for 3 (green, flashing, red lamps): time it or drop into the pit. Laps about 59-62 s.
- Hollow Manor: the Long Gallery on the drive, a round barrel-vaulted hall the road rolls round inside: floor, wall, ceiling, the far wall, floor (roll on the points, the deck kept 8.5 m from the hall's axis). Chandeliers, carpet, the dining tables and clocks stay on the real floor and ceiling, so up top the dining room hangs over your head.
- Midnight Carnival: rebuilt as a circus on two trains crossing the desert at night. The trains stand still and the desert, cacti, telegraph poles and mesas stream past. Forward along train A over the boxcar roofs (or inside the cars), through the big top, round the loop inside the Ferris wheel car, over the gangway between the engines, back down train B through its boxcars and a leap between cars, over the rear gangway. Lap 2: low bridges sweep down train A and shove anyone on the roofs back (with a warning). Last lap: the canyon bridge, the ground drops away. Off the train is a rescue (sea 1.2).
- Desert Run (new): the expressway, straight over the big dune (blind crest, a leap), the old buried highway or the paved bypass, the oasis on wooden bridges, then the ridge road in the crosswind or the dry riverbed. Sand drifts over the corners from lap 2 (a racer through a drift clears a rut for 1.4 s, so following close is quicker); the dust storm on the horizon closes in and swallows the last lap (orange fog, glowing road edges); a flash flood comes down the riverbed on the last lap.
- Splash Falls (new): a water park in the sun. Up round Mount Splash; the drop slide (a steep half-pipe) or the lazy river; the wave pool (swell pushes you sideways); the whirlpool's rim; home through the tube slides. Running-water sheets on every slide; currents push you on, harder every lap, waves bigger, whirlpool faster.
- Tornado Plains (new): farmland, gold light under a black sky; the farm track through the big barn and over the ford. A tornado on a fresh random path each race: far out on lap 1, across the road on lap 2, a second one on the last lap. Its pull drags you from 70 m; its core lifts you (about 12 m) and throws you along.
- Solar Crown graphics: a star-burst sun with a wide halo, cyan neon road edges, darker brushed-metal decks, banded hull modules, rockier asteroids, less glare.
- Engine fix: after a car is pushed back from a wall, the ground under it is read again (it kept the old reading, which in a tunnel was the hill high above: cars were snapped up onto the mountain).
- Menu pictures redone for the new and rebuilt tracks; the Frontier Cup sits fourth so the Supernova Cup stays the finale.

## Rework round of 2026-11-15
Each of these replaces the 2026-11-13 description above where they differ.
- Deep Blue: big glass tubes 16 m across that you can drive all the way round (`tube` on points; the car's angle round the tube follows steering). Too slow for a wall and you slide back down instead of falling. Three sections: a gentle first tube to learn it, a fast twisting tube that dives and climbs, and a technical tube through the sunken city where pressure gates close off part of the circle (wider from lap 2). The lane lights flicker and fail on the last lap. Rivals ride the walls too (inside of bends, the open side of the gates). Laps about 44-48 s.
- Hollow Manor: the Long Gallery is a hall that rolls about its long axis while you drive round inside it, faster each lap (0.22 / 0.38 / 0.55 rad/s). Tables, clocks and chandeliers turn with it as obstacles and change each lap. Laps about 46-54 s.
- Volcano Run: a cave, then a lift on rails straight up a shaft through the middle of the young cone (speed held at 22-27 m/s), and the eruption fires you out of the top at a fixed, fair speed. Only the show grows each lap. A wide landing ramp, ash and lava debris on the way down from lap 2. Laps about 47-53 s, still under the 60-65 s target.
- Splash Falls, rebuilt: a dome mountain with a 50 m tower on top, seen from everywhere. Up the mountain road, then the Plunge (a straight tube slide down the face into a splash pool) or the Corkscrew (out along the ridge on legs and one full spiral down to the bowl). The bowl has two exits, the banked wall or the chute down its middle. Then the lazy river, where the current carries you, and the Boomerang shortcut: a kicker over a ditch at the lagoon's edge. Too slow and you drive through the ditch and out, with no rescue. Three waterfalls. Lap 2 the water runs faster; the last lap the bowl spins harder. Laps about 51-58 s.
- Sounds (synthesized loops, `k.loop(name, level)` on the build kit): the tornado's roar by distance, the circus trains' rumble and wheel clack, rushing water near the Splash slides and river, and a growl that builds as you ride the Volcano lift before the eruption blast.
- Solar Crown: the deck is dark gunmetal-blue steel instead of near-white (`road.steel` / `road.steelMetal`).
- Rivals don't brake for bends inside closed tubes; the tube carries them round.
- Road tone fix: `tone` and `sheen` given as plain numbers (0.95, 0.5) were read as colour codes, which came out pure black, so those asphalt roads showed only reflections. A number up to 4 is now a brightness multiplier (Build.ts `shade`). Roads re-checked by eye: Cranes, Desert, Galleon, Manor, Mars, Splash, Storm, Tornado, Volcano, Carnival. Mars's dirt is now tinted dusty tan (0xcc9e80); Cranes's steel deck darkened like Solar Crown's.
- Deep Blue lengthened to about 51-58 s: a wider first tube, and the sunken-city tube is a long loop north; the maintenance tube winds through the kelp so it stays a fair shortcut. The whirlpool and currents point at the right road points again.
- Volcano Run lengthened: the shore road runs on round two western headlands and over a short causeway along the waterline.
- Graphics pass on every race (2026-11-15), all in the shared pipeline so it costs almost nothing per frame (the game runs on Intel Iris Xe, so no ambient occlusion): sharpening in the grade pass (kept inside the neighbours' range, off while the screen streaks at speed); a film contrast curve and vibrance (`uCurve`, `uVibrance`); fog thinned to 55% close to the camera and building to full by 180 m; bloom threshold raised from 1 to 1.25 so white paint in the sun no longer glows. Per track: road lift retuned on Storm, Splash, Desert and Tornado (it had been set while the tone bug made the asphalt black); Bobsleigh exposure and snow tints brought down so the snow has shape; Splash kerbs and edge lines toned down. Before and after sheets are in `shots/`.
- Graphics round 2 (2026-11-15), the five weakest tracks: Deep Blue's water and fog colour deepened from cyan to blue so distance reads as depth; Ghost Galleon Bay and Haunted Manor given real moonlight (`sun: 8, hemi: 2.9`, was 1.35 / 1.9) and lighter terrain tints, so the land beside the road is no longer black; Galleon's sky top turned navy against the teal horizon; Splash Falls sky made a full blue (`mix: 1`, deeper top) where it was grey-white; Volcano saturation up. Before and after in `shots/graphics_round2.jpg`.
- Rival and rescue fixes (2026-11-15, after an all-track run with a recorder on every rescue):
  - Rival "mistakes" on an open deck: the open-edge check looked only at the road ~60 m ahead, so on an unrailed roof with a railed deck ahead a mistake ran the car 13 m wide, straight off the side. It now checks where the car is as well (`Rival.ts`, `openL`/`openR`/`openW`). Carnival went from 3-5 rival rescues a race to none; Cranes and Solar Crown also clean.
  - Tornado Plains: the big barn's collision walls were turned the wrong way (`-yaw`), lying across the farm track; rivals drove into them and were rescued. Fixed.
  - Midnight Carnival: the second roof run ends one car sooner (`ROOFS[1]` to -212) with a longer, wider ramp down to the Ferris wheel car.
  - Rescue: a car more than 20 m below the road (a pit, a canyon floor) is picked up from up to 150 m away instead of 60, so nobody sits on the floor of the Mars pit for ten seconds.
  - Still seen, all at boost-only leaps or timed gaps: Ghost Galleon Bay 0.44-0.48 of the lap, Cosmos Bay 0.91, The Great Dam 0.68, Mars robot bridge.
  - Ghost Galleon Bay: wooden decks darkened (`road.wood: 0.38`, a new `RoadStyle.wood`). Menu pictures retaken for Deep Blue, Galleon, Manor, Splash and Volcano.
- Road-obstruction scan of all 19 tracks (2026-11-15): `__clutter` for visible objects plus a solid probe across five lanes of every road. Main roads are clear everywhere. One real fault: Mars Colony's lap-1 "bridge closed" barrier stood at the fork and blocked four of the main road's five lanes; it now stands down the bridge where it has left the main road (Mars went from 2-3 rescues a race to none). The Mars haul trucks' solids also sat on the start line until the first frame; they start far away now. Everything else the probe found is deliberate: the two shortcut obstacles on each side route (`shortcutRisk.ts`), Blossom's drift gate, the Dam's flood gate, Manor's gallery doors and cellar boards.
- Wonder Cup, four new tracks (2026-11-16): Canyon Cable, Clockwork Tower, Paper City, Beanstalk. Each is built from engine pieces already proven elsewhere (moving decks, force zones, branches, surface patches); none needed new physics.
  - Canyon Cable (`canyon`, 3.4 km, laps 54-57 s). Rim road, a ledge road down the canyon wall, the ford, back up the far wall, then home across 230 m of air on a stream of moving flat-deck gondolas (`cableway`). The timber trestle is the safe, longer branch. Lap 2 the gondolas sway; last lap a flash flood drags you at the ford. Fixed during testing: the tower legs stood inside the road's edge at the lips and stopped cars dead; gondolas widened to 12.5 m.
  - Clockwork Tower (`clock`, 2.9 km, laps 47-58 s). Inside a clock the size of a cathedral. Three meshed gears lie in the road (swirl zones): the side turning your way carries you, the other holds you back, so you weave. A pendulum's bob is the bridge over a gap, swinging across the road. Then a spiral down round the mainspring. The Long gallery is the safe branch. Lap 2 the gears speed up and the pendulum swings wider; last lap the clock strikes every seven seconds and the gears reverse.
  - Paper City (`paper`, 3.7 km, laps 51-56 s). A pop-up town of folded card on a cream page. Flaps in the road fold up into ramps on a cycle, and the river bridge is two leaves of a page that lift. The road runs straight down one face of an origami mountain; the Foothill road goes round it. Lap 2 the page turns and a second, taller town pops up; last lap ink blots on the road hold you (mud patches). The first version had a paper-plane glide off the mountain, dropped because the mountain's slope is gentle and gliders landed on the hillside below the glide line and were rescued.
  - Beanstalk (`beanstalk`, 3.5 km, laps 62-66 s: a little over target, the spiral climb is slow). Out of a cottage garden, twice round a giant beanstalk up through the clouds, along a cloud road where two gaps are bridged by giant leaves that bob like springs, through a castle on the clouds (or round its battlements), and one long descent home. Lap 2 wind above the clouds and the leaves bob harder; last lap the giant's footsteps shake the sky and jolt the leaves.
  - All four are in the new Wonder Cup, with menu pictures in `public/previews`.

## Round of 2026-11-16 (after the Wonder Cup)
- Removed Paper City and Tornado Plains from the game (asked for). Their source and menu pictures were moved out of the project to `../removed-tracks/`, not deleted. The Wonder Cup is gone: Canyon Cable and Beanstalk joined the Frontier Cup, Clockwork Tower the Eclipse Cup. 21 races.
- Biome rules for scenery (`art/foliage.ts` `BIOME_RULES`). Every track now declares `biome` (temperate, coastal, tropical, snow, arid, volcanic, urban, underwater, space, indoor, fantasy, haunted). `forest()`, `grass()`, `Dresser.trees()`, `crowns()` and leafy scanned props are checked against it: a species the biome doesn't allow is swapped (oak to dead on a volcano, pine to dead in a desert) or dropped, grass in arid and volcanic land takes dry straw or ash colours, and a sea floor, a star or an indoor track gets no plants at all. Each swap logs a `[biome]` warning. A greenhouse passes `indoor: true` (Mars's dome garden). Fixed by hand as well: Volcano's green oaks by the sea are now burnt snags, Canyon Cable's rim pines are bleached dead trees and its scrub is dry.
- Beanstalk climbs much higher: the spiral rises 10 m per eighth of a turn (was 6.6) on a 72 m radius, so the cloud road and castle are at about 165-176 m (were 112-122); the stalk is 330 m tall; the descent is one steady plunge. Laps 63-70 s.
- Deep Blue rebuilt as one continuous tube race: every stretch is a big 16 m tube that you drive all the way round (the road is hidden inside them, `road.hideInTube`), and the tube floor is darker glass in lit panels. The tubes climb over the reef, plunge 70 m into the trench and swoop back up. Where the ways fork they meet in tall glass pressure halls with steel collars on each tube mouth. Branches are narrower tubes: the Wreck tube straight through the galleon, the Maintenance tube low under the kelp. Pressure gates (bulkheads across part of the circle) in the galleon tube, the trench and the sunken city; they close further from lap 2, and on the last lap the galleon's gates lose their locks and roll to and fro round the tube. The old jump over a broken tube, the whirlpool basin, the vent field and the currents are gone (they belonged to the open road). 3.4 km, laps 51-59 s, no rescues.
- Clockwork Tower re-laid with real climbs, drops and S-bends: the east climb sweeps up 30 m to a fourth gear, a turntable in the hairpin at the top; the far side drops away in an S; over the escapement, a steeper spiral down the mainspring nearly to the floor, and a winding climb back up through the frame. The road is flat and unbanked under every gear (a banked road left the gear plates standing 1.5 m proud, and cars hit them). 3.1 km, laps 56-64 s, no rescues.

- Roadside scenery layer (`art/roadside.ts`, 2026-11-16). Why most tracks looked empty: nothing was failing to load; the tracks simply asked for very few props (Galleon 76, Neon 100, Cranes 112, Beanstalk 110, Splash 180 along 3+ km), and some scanned props come at real size (a moon rock is 0.5 m) so at the old scales they were pebbles. Now every outdoor track gets a shared layer from its biome after its own build, in three bands each side: near (shrubs, flowers, stones, stumps, kerbside furniture), mid (boulders, single trees), far (tree clumps, big rocks). Props are sized in metres from the model's own bounds and stood on their foot; rocks take the land's tint (red on Mars, black on the volcano, tan in the desert). Nothing is placed on roads, over tunnels or tubes, in water, on steep slopes or up cliffs above the road. 600-1,900 extra pieces per track. Off for tracks that dress themselves fully or have no open ground (`roadside: { skip: true }`: Dam, Blossom, Rainforest, Sky, Clock, Deep, Solar); thinner on Bay; Splash fenced to its land. Cranes gets none (it races on roofs). Two-lap races on 13 tracks after the change: no player falls, crash counts unchanged.
- Road clutter sweep of all 21 races (2026-11-16). The cause of props "reappearing" on the road: scanned props are drawn only near the camera, so their batches start hidden, and the clean-up pass (`tidyProps`) skipped hidden batches. Anything in a batch that was still hidden at load (most of them) was never taken off the road and switched on as you drove up. Now every batch is tidied, and a prop is also taken away if it leans more than half a metre over the road's edge. That alone removed 222 pieces from Rainforest Run's roads, 50 from Sky Islands, 24 from Blossom Pass. The dev scanner `__clutter` had the same blind spot; it now checks hidden batches, the corners of each prop's footprint, and ignores triangles the road carver has already dropped. Other fixes: Clockwork Tower's brass columns stood a metre inside the road edge (34 crashes in a 3-lap race, now 2) and are now outside it and kept off forks; one Sky Islands ruin column stood in the lane; Hollow Manor's house walls and corner towers were solid all the way down through the Cellar vault under the house (invisible walls along and across it); solids can now start at a height (`floor` on `addPost`/`addBox`). `__race` takes `routes: 'all' | 'none'` to force every branch or none, and logs where the player crashed. Every race was run for 3 laps both ways (42 races): all finish, no errors, every branch driven except Midnight Carnival's "Inside the cars" and Hollow Manor's Cellar, which the test driver will not take (both scanned clean). Remaining solids in lanes are all deliberate: Neon's alley crates, Cranes' swinging loads, Manor's gallery doors and hedge maze, Deep Blue's pressure gates, Mars's storm dunes, the shortcut booms.

## Playtest fixes (2026-11-21)
From the playtest notes on the first three cups.
- Cars: the Vortex SR was facing backwards (`turn: true`). Wheels never take the body paint on any model: tyres black, rims silver (HQ models included).
- Start line: laid on the road's own surface from kerb to kerb (it was a raycast drape that missed part of the width).
- Deep Blue: tubes now drive with the car's real engine, nitro, boost pads and flames (`Car.pathSpeed`), so they're no slower than the road and the nitro flame never sticks. Boost rings in the tubes (pads now kick inside tube mode). A car reaching a tube in the air goes straight into tube mode, so it can no longer land on the hidden road under the glass and drive off its open edge (the way out of the tube). The giant ribcage is gone; sea-floor scenery stays 16 m clear of every tube. From lap 2 every pressure gate rolls to and fro round the tube; on the last lap the galleon's swing much further.
- Volcano Run: the sea round the island is molten lava (water style `lava`: dark crust plates with glowing seams), and the lifeguard tower is gone; scene brighter. The cave: the orange glow sprite and the ring of rocks at the mouth hung into the road and are gone; the bore is one continuous rough basalt skin, warm near the floor. Engine-wide: the ground over every tunnel is kept clear of the bore (it came down through the roof at a mountain's foot), and an opening is cut in the ground mesh at each tunnel mouth (`terrainMaterial` portals). Scattered scenery is never placed beside tunnel or tube stretches.
- Camera: rock between the camera and the car pulls the camera in (`unblockCamera`), on every track. Out of the volcano's shaft it stayed behind in the rock.
- Trees: the near and far versions of each tree are now the same tree (same seed, same random draws, the far one just draws fewer parts), so the swap at the edge of a forest cell no longer turns one tree into another.
- Rain: no drops painted on the lens; the falling streaks are fainter. Blossom's petals are real tumbling petal shapes (`petals()`), not round dots.
- Shield: a thin, close energy field with a hexagon lattice at the rim. Item icons: dark glass discs, thin coloured ring, clean line symbols.
- Neon traffic glides between road samples (it hopped 2 m at a time).
- Drifting: Space is the drift key. Steer while holding it above ~16 m/s and the car slides in that direction until you let go; steering into the slide tightens it, away widens it; letting go pays the drift boost. Brake is S / Down only (brake + steer still powerslides). Space in the air still does a trick.
- Bobsleigh: the summit chalets, flags and crowd are replaced with snow pine forest round the start and finish. The Forest trail has a lit timber gate over its entrance and an arrow board on the main road before the split.
- The Great Dam: the town blocks at the start are replaced with woods; trees are kept inside the ring of mountains.
- Clockwork Tower: the floor under the galleries has great flat gears turning, axles, drive shafts and pools of lamplight.
- Midnight Carnival is on a new "Coming Soon" shelf (not raceable, its picture shows); the Eclipse Cup is Dam, Cranes, Mars, Clock.

## Second round of playtest fixes (2026-11-21)
- Volcano Run: the dark shards on the beach straight were the "rock stacks" in the lava sea: the coast-rocks model is a flat 60 m spread of rocks and it was scaled 4-10x, so each stack reached hundreds of metres, across the road. They're boulders now. Storm Coast placed the same model the same way; it's at real size there now.
- Volcano Run's lava tube, rebuilt: an arch of piled dark rock round the mouth with a lintel stone; a faceted basalt bore (each face shaded by which way it turns, warm low down, dark in the roof), only ever wider than the road needs; heavy rock ribs every 16 samples; thin glowing seams of lava wandering through the walls; lava channels along both wall feet; rocks hanging from the roof with their tips always 6 m or more over the road; small warm glows on the walls; lamps up the shaft and a ring of lamps round the way out at the top.
- Deep Blue's "grey slab" was a rival's car right against the camera (they roll round the tube walls past it). Any rival within 3.6 m of the camera hides until it moves off.
- Trees: four shapes per species instead of two; flared roots at the foot; the crown filled out with leaf cards over its outer shell (lit on top, shaded under and inside) so it reads as one canopy, not clumps at the branch ends; each clump a touch warmer or cooler; a denser leaf texture with a dark under-layer. Near and far are still the same tree.
- Gliding (every track): while the wings are out, a glider holds at least the airspeed it needs to reach the road beyond from its height, so a slow launch (after a crash) no longer falls short. A version that also steered the glider was tried and made Volcano worse, so it was taken out.
- The Great Dam: the Service bridge has one boost strip, not two, its end is wider, and a rail runs round the outside of the merge bend (a right-hander); test runs on nitro went off there into the hillside and then fell short of the gorge.
- Cosmos Bay: the falls were at the Pier fork, not the jump: drivers heading for the pier cut the corner and dropped into the water beside its narrow root. The root is now a wide apron (24 m, narrowing to 16). A second boost strip sits on the pier ramp (the first one's kick ran out before the lip). The drawbridge lifts lower (3 m, 4.5 m from lap 2).
- Bobsleigh: the Forest trail now leaves on the left-hander before the old turn-off: the chute bends left and the trail carries straight on into the trees, with the gate dead ahead (it left at a right angle through a notch in the wall).
- Road clutter pass (`tidyProps`), engine-wide: when it takes a prop off a road it now removes that prop's collision post too (a tree's picture gone but its trunk left behind was an invisible wall), and it never adds a post that would touch any road at that height.
- Still open: on Volcano, gliders off the crater sometimes drift wide and hit the hillside beside the landing ramp, and rivals sometimes miss the steam-vent jump; the Dam's broken bridge landing scrapes at speed; the test car brushes the left rail on the tunnel bend before the volcano shaft.

## Third round of playtest fixes (2026-11-24)

Done:
- Menu: Grand Tour tab removed; Meridian GT car and Canyon Cable race removed (Frontier Cup now has 3 races until a replacement is chosen).
- Wheels: tyres black and rims silver on every car, whatever colours the model shipped with.
- Start line: now spans the full road on every track (the prop clean-up pass was cutting it away).
- Trees: the far version keeps every leaf clump (no more trees changing as you approach), switch-over has hysteresis, leaf coverage held steady across mipmaps.
- Items: "?" in every item crystal; HUD shows the item's name and what it does, and a "?" roulette while rolling; clearer icons.
- Shield: rebuilt as a crisp geodesic dome; turns with the car (works upside down / in loops).
- Bomb: now a Time Bomb. Dropped, it ticks 5 s (red ring shows its reach), then hits every car inside 7.5 m.
- Falling off a bridge (e.g. Dam service bridge): the drone takes you as soon as you're clearly over the edge.
- Rain removed from The Great Dam and Skyline Cranes.
- Clockwork Tower: the pendulum's bob hangs below the deck (it stood up through the road); rod ends in an arch over the deck.
- Beanstalk: sunflowers removed. Storm Coast: start-village houses removed; pale grey-violet storm sky; lightning from lap 1, bigger and more often.
- Mars Colony: hole above the Lava tube mouth fixed (clean-up pass no longer cuts the ground; tunnel-mouth cut is an arch); robot-bridge verge no longer lies over the main road.
- Gravel verges are never laid over another road (any height difference).

Waiting on the user: Splash Falls rework, Volcano ramp/jump rework, Finale idea, Canyon Cable replacement, Deep Blue/Dam asset screenshots, Desert second road, rival roster (12 drivers).
- Rivals: a roster of 12 drivers (Rival.ts ROSTER), five per race, the same five for a whole cup, a fresh mix after each single race. Each has a style (aggressive, drifter, defender, shortcut, top speed, precise, bully, erratic, saver, jumper, rookie, veteran) and home tracks where they're 2.5% quicker. Tracks can set `rivalPace` (Deep Blue 0.95).

## Fourth round of playtest fixes (2026-11-25)
- All tracks: no round floating dots, ever (`drift` draws streaks only). Rivals in a race are five different car models. Time bomb also blows on touch. No items while spinning. Shut shortcuts are left off the mini map. Colours unlock from kart wins (`scoreKart`). Skinned car models are posed to plain meshes (`bakeSkin`) or they vanish when baked.
- Swinging barriers are off on Deep Blue, Hollow Manor and Ghost Galleon (and Dam, Mars, Clockwork already).
- Cosmos Bay: hairpin climb through the town (55-60 s laps), no booms. Manor: rolling gallery 316 m long. Rival trim via `Car.setTrim`. Start gantry legs, loop supports and the crane frame stand clear of the road.
- Deep Blue: straight start, tube gates stop you dead. Volcano: ramp camera, `glideSink` flight. Clockwork: bob sweeps across a fixed bridge. Desert: no wind, storm to the flag. Manor: no ghosts, rain from the start. Galleon: no town, woods instead.

## Wonder Cup (2026-11-25): Salt Mirror, Crystal Cavern
- Salt Mirror: deck 'mirror' is driven on but not drawn; the track's own sky shader is also what the water reflects. Wakes set each racer's `pace`/`slick`; rivals aim with `lineHint`.
- Crystal Cavern: notes chain by colour; 5 opens the light bridge for 9 s (never taken from under a car). `Heart` branch opens on the last lap.
- `TrackDef.intro` gives a track its own fly-in shots. `k.note`, `k.layers`, `k.light` are new kit calls.
- Wonder Cup is four races: Geyser Basin (racer-driven vents via `Racer.launch`, the Giant on the last lap), Canopy Swing (plates A/B/C turn the bridge, walls and rope; `Racer.swingQ` scores a let-go), Crystal Cavern, Salt Mirror.

## Fairness and lap pass (2026-11-25)
- Rivals: stay inside the narrowest part of the road ahead, come back from an open edge, follow `lineHint` through bends (not inside tubes: it cost Deep Blue 10 s a lap).
- Cranes: loads leave one side open and rivals use it; wider railed run-up to the glide; lift up for longer and rivals only set off for it when it will be up. Canopy: walls never rise in front of a committed car, slower smaller bell, Sun Stair longer (saves about 4 s). Galleon: tunnel S-bends (saves about 3 s), railed decks and quay. Crystal, Clockwork shortened; Storm, Manor, Cranes lengthened; Sky's first leap railed.
- `__audit(id, n)` and `__cut(id, branch, n)` in devtools measure falls/hits and what a shortcut saves.

## Playtest fixes (2026-11-26)
- Dart: a spinning finned blade with a light streak. Race select: `app.wantId` (the track still loading) decides whether a preview loads.
- Tubes: S reverses (Racer.stepTube), only rivals or the throttle creep forward. Deep Blue halls are open decks (no vault, ribs or strip lights), roads narrow to each collar; swimmers, ribs, rocks and columns keep clear of every tube.
- Volcano: cave mouth is one rock arch (no piles), hillsides capped beside the road to the vent. Clockwork: floor is one calm stone disc; the far plane sits 12 m lower (they z-fought). Desert: no booms, sand-coloured storm. Manor: cellar is a lofted stone passage with gatehouses, `tunnelHill: false`. Galleon: `wade` (shallows after the cave are driveable, slower).

## Playtest round and ten new races (2026-12-01)

Rules from this round: new races lap in 60–90 s (never under 60); existing races stay 50–60 s (Volcano 60–65).

- Everywhere: trees no longer stand on steep slopes, float, or sit inside rocks and buildings (`forest()` checks the ground under each one). Rails stop where another road meets them; anything placed on a shortcut road is cleared (low props and placed models too, hidden whole rather than cut); raised shortcut roads keep the hills back from their edges. Shortcut barrier arms are off unless a track asks (`booms: true`). The shield is a smooth energy bubble. The menu preview is a real, silent race with camera cuts. No rain under a bright sky (Cosmos Bay's random rain and Sky Islands' streaks are gone).
- Coming Soon: Splash Falls, Storm Coast, Solar Crown, Geyser Basin (unchanged).
- Per race: Cosmos Bay (no lighthouse, no houses at the start), Blossom Pass (pink petal ground), Bobsleigh (no huts), Deep Blue (no repeating rings, no hills through the tubes, smooth reversing in tubes), Dam (cleared shortcut ends), Skyline Cranes (no netting on the main road), Desert Run (no fuel stop, no palms), Beanstalk (open start, arms under the deck), Hollow Manor (no rain indoors, haunted trees, no crypt, wider fork, ramp rails), Galleon (signs at the forks).
- Canopy Swing: a road that closes lets anyone on it finish; it shuts to everyone else at once; a fall on a shut road puts you level on the open one; walls are solid once visible.
- Crystal Cavern: no note crystals on the road, the climb is a normal road, the light bridge stays open, new mushrooms. Salt Mirror: no huts or quarry blocks, salt-flat plants, smooth flamingos, more water.
- New races (Wonder, Dream and Legend Cups, Supernova): Meteor Plateau (craters that stay), Shrink Lab (shrink and grow by route), Glacier Calving (the cliff road's shelf falls, waves on the beach), Sky Whale (breathing back, blowhole launch, banking), Hourglass (sand changes the roads, the turn), The Gallery (painted worlds with their own physics), Dragon's Hoard (shared noise meter, fire), Pocket Planet (curving world, moon jump), Event Horizon (slow time on the inner lanes), Three Ages (a different age every lap).

## Rework (2026-12-01, later)

- Deleted: Shrink Lab, Glacier Calving, Three Ages, Dragon's Hoard.
- Meteor Plateau: new road (chicane, slab jumps over a chasm, a half-pipe round the crater, a loop, a corkscrew); meteors and craters kept.
- Sky Whale: new sculpted whale (head, jaw, throat grooves, eye, flippers, dorsal fin, flukes, mottled bumpy skin with a rim of light) and a calf alongside: glide off the brow onto its back and ride it to the mother's tail.
- Pocket Planet: track lifted 60 m (anything below -80 is rescued, which kept rescuing cars on the far loops); the outer planet shell is open over the track (it covered the canyon); bigger moons; longer lap; a narrow rail-less ridge; the moon jump always open; a car found below the road is put back on it.
- Clockwork Tower: lamps no longer stand on the road where the shortcut meets it.

## Four new races (2026-12-01, latest)

- Deleted: Sky Whale.
- Shattered Mirror (Dream Cup, `tracks/mirror.ts`): mirror shards in a dawn sky over a mirror lake that shows your car upside down. Banked shards, two short drop jumps (their size is kept while the layout is scaled), a standing mirror shard to ride along, a sliver deck that drifts across a gap (further each lap), and the Glass spine shortcut. Glowing cut edges on every piece of glass.
- The Wave (Dream Cup, `tracks/wave.ts`): one 90 m wave breaking at sunset. Across the swell, through the barrel (a tube of water, light through its walls), up the shoulder, along the crest over the barrel, straight down the face. Closeout: whitewater chases along the tube behind you and tumbles you if it catches you (faster on the last lap). The wave is lofted from one profile and carved down under the road; the road is drawn as water (`deck: 'mirror'` hides the engine's deck).
- Snakes and Ladders (Dream Cup, `tracks/snakes.ts`): a 100-square board floating in the clouds; the road across it is painted onto the board. Two ladders (steep climbs between wooden stiles) and two snakes whose bodies are the road: a chain of moving decks that ripple (harder on lap 2, a great hump on the last lap). The road line over each snake moves with the body, and invisible rails run along its flanks. The second snake passes over the first.
- Lightning Bolt (Legend Cup, `tracks/bolt.ts`): a zigzag road of light inside a storm. Two forks are shortcuts that live, flicker, go out (dropping anyone on them back to the main bolt) and strike again, dying faster as the race goes on. Two breaks in the bolt: the road flickers ahead of each and you jump to the next strike.
- Tested (3 laps, muted): Mirror 61.7–65.2 s, Wave 70.3–78.4 s, Snakes 69.8–73.0 s, Bolt 71.4–74.8 s; 0 falls for the test driver on all four, nothing on the road.

## Full playthrough review (2026-12-01): to do

The review is coming race by race. Nothing here is done yet.

**All races**
- Black patches on the road (big dark squares, not drift marks) show on every race. Find what draws them and remove them so the road is clean. Real drift marks can stay.
- Remove the white starting lines (the grid lines the cars line up on at the start) on every race.
- In-race exit button: show a pause icon instead of the X.
- Mini map after the finish: keep it moving (your car and the rivals keep being tracked) for as long as it is on screen, until the results screen.

**Cosmos Bay**
- Remove every house along the road, everywhere on the track, not just the one in the screenshot.
- Remove the castle (round stone tower by the water), everywhere it appears.

**Rainforest Run**
- Remove all palm trees.
- Remove the small cardboard crates by the road.
- Fix the rocks that poke out of the banks badly.
- Remove grass clumps floating in the air.
- Remove the small castle-like stone pillars.
- Remove the small huts on stilts. Don't replace them with anything.

**Blossom Pass**
- Swap every green tree for the pink blossom trees already in the game.
- Remove the houses (dark-roofed buildings).
- Leave the blossom leaves alone for now.

**Neon City**
- Agreed 2026-12-02: replace them with lit-up flying taxis (glowing underlights, headlights, tail-light trails) flying in lines along glowing sky lanes between the towers; a few lanes dip low over the road. Scenery only: nothing to dodge, nothing on the road.

**Deep Blue**
- The ribbed rib-cage look outside the shortcut tubes must go: make them plain, smooth tubes. (Raised five times; fix it for good.)

**Volcano Run**
- Remove the rail lines on the climb up the volcano; the car drives the road freely.
- Black road patches (covered by "All races").

**Bobsleigh Peak**
- Remove the small brown bushes (brown scrub clumps in the snow) from the whole race.
- Remove the bare black trees borrowed from Volcano Run.
- Remove the lone dark-blue post/tower with the red stripe by the road (seen once per lap).
- The black-and-white sign board faces the wrong way; turn it to face the drivers.

**Sky Islands**
- Many props were added that weren't there before; strip them back. Remove:
  - the cardboard crates;
  - the small windmill / windmill house;
  - the stone columns and arches and the blue brick dome (look borrowed from another race);
  - the brown wooden post (with its wire) that stands in the road.

**The Great Dam**
- No changes; only the all-race road fix.

**Skyline Cranes**
- Props still cross the road where the shortcuts join (thin beams/lines across the road, two places). Clear them, then re-test.

**Mars Colony**
- Remove the cardboard crates.
- Remove the science-lab dome you drive through (glass dome, tunnel of arches and the trees inside) completely, with its invisible wall. The road stays open desert there.

**Clockwork Tower**
- A prop still crosses the road where the shortcut joins (thin line across the road). Clear it.

**All races (from the second batch)**
- Bug: the place showed "0th/6" once and the item box didn't show what you picked up. Gone after a restart. Find the cause and fix it.
- Shortcut joins: props still cross the road where shortcuts start and end on several races. Check every shortcut join on every race.

**Desert Run**
- No changes.

**Beanstalk** (castle towers in the clouds)
- Clear the props where the shortcut starts and ends.
- The flat bright-green area after the long slope down looks bad and the car sinks into it in places. Fix it.

**Hollow Manor**
- Remove the black triangular building.
- Inside the moving ring, the road part is too slow (about 80 when the ring is 160). Make it about three quarters of normal speed (about 120 at 160).

**Ghost Galleon Bay**
- Remove the crates (this race only, as with the others named).

**Canopy Swing**
- A prop sits on the road (seen before too). Remove it.
- Just before a shortcut, the car goes through the side wall and falls. Make the wall solid.

**Crystal Cavern**
- A stalactite/rock still hangs into the road, and a crystal sticks into the road. Remove everything that crosses the road. (Asked before.)

**Salt Mirror**
- Some white structures look half-built. Check whether they're meant to look like that, and fix them if not.
- At night a hard seam line runs down the sky, as if two skies meet. Remove it.

**Meteor Plateau**
- On the spiral, the cars look like they sink into the road. Fix it.
- The big 360° loop can't be seen. Make it visible.

**Race list changes**
- Delete The Wave completely.
- Move Hourglass to Coming Soon.
- Delete Geyser Basin and Splash Falls everywhere, including Coming Soon.

**Shattered Mirror**
- Lighting is too bright; turn it down so the road reads.
- The car wobbles on the side-wall ride and won't stay on it. Fix it.
- Agreed 2026-12-02 surroundings: huge floating mirror shards around the track, each reflecting a different world (sunset, night sky, the race from another angle); a slow orbiting ring of glass dust; the empty giant mirror frame in the distance. All well clear of the road; overall light darker.

**Snakes and Ladders**
- Much better-looking snakes (they look poor now).
- On several ramps the car goes into or under the board. Fix it.
- Agreed 2026-12-02 tokens: four big tokens (blue, red, yellow, green) on the flat board road only; every few seconds one hops forward a few squares, in order blue, red, yellow, green; a hop arrow shows before it lands; hitting one spins you out.
- Agreed 2026-12-02 snake tails: each lap every snake tail lands on a different square (some nearer the finish, some further back). The tail square glows before you ride the snake. Same landing for every car on that lap.

**Lightning Bolt**
- The cars are badly placed on the start grid (same on Pocket Planet). Fix both.
- A disappearing shortcut must let a car that's already on it finish it. Close the entry first; only remove it once nobody is on it.
- Agreed 2026-12-02 mechanic: storm strikes hit the road ahead after a warning flash. A strike either opens a new bolt branch for a few seconds (shortcut) or breaks a section into a gap with a boost left to jump it. Strike spots change every lap. A car hit by a strike gets a speed burst, not a crash.

**After all fixes**
- Re-run every race to check the road fix and the cleared shortcuts.

**Event Horizon**
- The black hole looks like a sun. Make it read as a black hole: a dark centre, a thin bright ring and bent light around it.
- Remove the anchor posts and cables under both sides of the road. Same road in the same place, just floating.
- On the shortcut a car with 157 top speed can't pass about 103. Find out whether that's a cap or a bug; if a bug, fix it.

**Pocket Planet**
- Remove the two moons in the sky.
- In places the car can drive under the road, or through mountains and cliffs, because road and ground don't meet. Close every such gap.
- The shortcut can't be finished: every car on it is taken back by the recovery drone. Fix it so it works.
- Start grid placement (with Lightning Bolt, above).

**The Gallery: rebuild as "paintings inside paintings" (chosen 2026-12-02; possibly the final race)**
- Lap 1: start in Gallery 1; at the fork pick one of three paintings (easy/long, moderate, hard/short). The pen-drawn black-and-white world and the current blue painting are two of them; the third is to choose (the green-and-yellow-tree one goes). Each painting is sealed: no view of the others.
- Leaving a painting: burst out through its frame, the camera pulls back and Gallery 1 turns out to be a painting hanging in a bigger, stranger Gallery 2. Land there.
- Lap 2: Gallery 2 (tilted walls, building-sized frames, chessboard floor) with three different paintings to choose from.
- Lap 3: pull back again into the endless white space where the giant pen draws everything, including the earlier galleries. The finish line is the pen's signature in the corner of the canvas.
- Never the same road twice. Rivals pick paintings by their style. Laps stay 60–90 s.
- Agreed 2026-12-02 layout: Lap 1 Gallery 1, classic museum (marble, gold frames, warm light): easy = current blue painting, moderate = pen-drawn black-and-white road, hard = ink wash (black brush-stroke road, red sun, no walls). Lap 2 Gallery 2, twisted gallery: easy = stained-glass cathedral (coloured glass in light beams), moderate = starry-night swirl (road curls along brush strokes), hard = pop art (bold colours, comic panels, sharp turns). Lap 3: the pen white canvas, one shared final run as the pen draws the road, finish at its signature. Zoom-outs are about 2 s camera pull-backs while you keep driving.
**Review done** (Storm Coast is Coming Soon).

### Progress (2026-12-02)
Done and checked in the game (autopilot races finish with no falls unless noted):
- Race list: The Wave, Geyser Basin and Splash Falls deleted (files moved out of the project); Hourglass on the Coming Soon shelf; Dream Cup is now Shattered Mirror and Snakes and Ladders.
- Every race: square tarmac patches and the grid boxes removed; pause icon replaces the X (opens the pause menu); mini map live after the finish; "0th/6" fixed (exiting or restarting while rivals were still loading left a stale player out of the race list); shortcut joins cleaned (side road's slab edge no longer laid over the main road; road clean-up now checks thin slivers along their edges).
- Cosmos Bay houses and fort tower; Rainforest palms, crates, stilt huts, ruined columns (grass and small props now sit on the drawn ground; mossy rocks kept off the river banks); Blossom pines now cherry, houses gone; Deep Blue wreck ribs and glass seam rings gone; Volcano rails gone (the climb is a free-steering haul); Bobsleigh bare black trees gone; Sky Islands crates, windmills, ruins and dome, mooring posts; Mars crates, road dome, its wall, airlocks and hoops (open desert road there); Hollow Manor boathouse (the black triangular roof); Ghost Galleon crates; Crystal Cavern crystals and stalactites kept clear of the road along their whole length.
- Canopy Swing: a main road's wall now holds a car that already counts as on a side road at a fork.
- Salt Mirror: night-sky seam removed. Meteor Plateau: the loop's hoop is drawn. Event Horizon: anchor posts gone; black hole has a dark shadow, a thin photon ring and a cooler orange disc. The inner lanes' speed limit (about 103) is the race's slow-time mechanic, not a bug.
- Pocket Planet: moons gone; the canyon shortcut is now a bridge arching over the canyon (the long jump could never land). Grid slots now sit on the road surface (Bolt, Planet and all).
- Lightning Bolt: a car on a fork that goes out gets to finish it; storm strikes (warning leader, then either a short-lived Strike branch or a broken road with a launch strip; a car under a strike gets a speed burst).
- Shattered Mirror: lighting down; wall ride steadier (car sits on the panel, a brief steer away no longer drops you); other-world shards (sunset, night, one real mirror), glass-dust ring, the giant empty frame.
- Snakes and Ladders: road never dips under the board (it went 1.75 m under at the ramp feet); glossy snakes with slit-pupil eyes, brows, nostrils, new skin; four hopping tokens with warning ring and arrow; the moved tail (from lap 2 a second snake lands further on, its square glowing).
- Neon City: lit flying taxis in glowing sky lanes, some dipping low over the road.

Still to do:
- (done) The Gallery rebuilt as paintings inside paintings: three nested ways (hard inside, moderate the main road, easy round the outside) sealed by painted walls; lap 1 Gallery One (Blue Painting, pen drawing, ink wash), lap 2 Gallery Two (stained glass, starry swirl, pop art), last lap the pen's canvas (pencil road drawn ahead of the leader, side paintings painted over, signature at the line). Pull-back frame at each new lap. Laps about 58-67 s (easy about 80 s). Rivals now honour their first choice where two ways leave the same fork.
- Need the user's pointer: Bobsleigh brown bushes, the blue post with the red stripe and the backwards sign (not found in my views); Hollow Manor "moving ring" (the rolling hall measures full speed inside); Canopy Swing prop on the road; Salt Mirror half-built white structures; Meteor spiral sinking.
