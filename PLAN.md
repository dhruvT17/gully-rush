# Downhill production plan

## Ride feel

The [Genoa POV](https://www.youtube.com/watch?v=Ad2IzyWsNUY) shows a visible front tyre on the approach to a steep drop. Near 1:22, close stone walls frame the line. Use the tyre to aim and let the town open up to a distant valley after confined sections. The [Genoa course](https://www.redbull.com/int-en/events/red-bull-genova-cerro-abajo-2026) mixes stairs, hairpins and alleys. [Valparaíso](https://www.bicycling.com/bikes-gear/a20048027/red-bull-valparaiso/) adds roof launches and successive stair flights. Build original Indian hill routes around those transitions.

The prototype runs at 120 physics steps per second. Gravity follows local grade, drag increases with speed and braking takes distance. Start at 8 m/s and cap speed at 16 m/s. Steering eases in and loses lateral authority at speed. Keep the camera looking ahead, limit roll to roughly 4 degrees and ease the fork back after landing. The three 3 m ramps launch automatically. Space buffers a hop for 100 ms. Test the first dog at 40 m and first ramp at 104 m.

## Build order

1. Test Bazaar Lane with keyboard and no upgrades. Measure braking distance, animal clearance and frame time. Add Shift skid, Q front lift, E duck and H horn. Keep W/S and arrows, Space, pause and R restart. Add adjustable lean and stair shake. Use a continuous track centreline with tangent and lateral offset for true 90-degree turns before route 2.
2. Finish Bazaar Lane with gentle bends, jumps, dogs and roadside obstacles. Add the tiffin doorway and the full rewards loop. Each hit resets the multiplier. Dog or rabbit contact costs 3 seconds and the animal runs away. Cart, wall or scooter contact costs 8 seconds with a fall and nearby respawn. Time running out ends the run.
3. Award 10 coins for a clean slide, 10 for a sharp turn, 15 for an animal jump, 5 for a near miss and 50 for early delivery. Chain up to 5x. Save coins, upgrades and best times locally. Give tyres, gears, brakes, handlebars, safety kit and horn three levels each at 100, 250 and 500 coins. Tune grip, top speed, stopping distance, steering, recovery and penalty, and horn range and cooldown respectively.
4. Temple Steps has 70 seconds, 4 m lanes, rabbits, stair flights with landings and signed 90-degree turns. Start with a short staircase. Use a smooth collision ramp with visual tread impulses. For a 16 m/s entry and 6 m/s target at 7 m/s² braking, allow at least 16 m of braking plus 8 m of reaction space. Place the first arrow 25 m before the turn and test it at full speed.
5. Rooftop Run has 80 seconds, 3 m lanes, gaps, duckable laundry and shortcuts. Give the first 2 m gap a clear landing and safe bypass. Test the slowest successful approach with stock gear. Later routes keep 90 seconds each for wet hairpins on Monsoon Drop and moving carts on Night Delivery. Chase view and crash replay follow the first release.
6. Finish title, route selection, shop, ride, pause and results screens. Show timer, coins, combo, speed, progress and contextual controls. Award 1–3 stars by delivery time and unlock the next route on success. Add rolling, pedalling, braking, skid, stair rattle, jump, crash, horn, bark, coin and music audio. Verify all three routes with stock gear, comprehension within ten seconds, 60 fps on a laptop and a first load below 15 MB.

## Blender handoff

Fill the Owner column in modeling.csv. Reference names map to art/downhill PNGs. Start with the bike, slope, one house, dog and cart together. Use a metre per unit, Z up, travel along +Y, applied transforms and ground-centre origins. Track pieces pivot at entry centre with matching exit anchors. Export selected assets as GLB with default Y up and filenames from the Model column. Keep the Idle and Run clips in place. Use simple separate collision volumes.

Match the Enduro concept with turquoise enamel, matte black rubber, orange cloth, warm timber, painted plaster and worn stone. Bake grain, stitching, carved patterns and masonry into shared material maps. Keep the silhouette, brake levers, tyre tread and near balconies in geometry. Use repeated instances for windows, pots and flags. Use layered distant ridge cards. Aim for 2 MB for cockpit, 4 MB for town, 2 MB for roads, 2 MB for hazards and animals, 2 MB for sound and 2 MB for code and UI. Measure compressed transfers before release.
