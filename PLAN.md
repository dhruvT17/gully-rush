# Downhill production plan

## Ride feel

The [Genoa POV](https://www.youtube.com/watch?v=Ad2IzyWsNUY) shows a visible front tyre on the approach to a steep drop. Near 1:22, close stone walls frame the line. Use the tyre to aim and let the town open up to a distant valley after confined sections. The [Genoa course](https://www.redbull.com/int-en/events/red-bull-genova-cerro-abajo-2026) mixes stairs, hairpins and alleys. [Valparaíso](https://www.bicycling.com/bikes-gear/a20048027/red-bull-valparaiso/) adds roof launches and successive stair flights. Build original Indian hill routes around those transitions.

## Handling playbook

Brake on the straight before the arrow. A tighter radius or higher speed increases required lateral acceleration (speed squared divided by radius). Release the brake as you turn in to leave grip for steering. Use a short Shift input to slide the rear, then release and straighten for the exit. Line up before takeoff because the airborne bike keeps its heading. Lift with Q over the first stair tread and watch the landing beyond the tyre.

The keyboard model assists heading along the course. Tune grip, steering and braking in physics.js at 120 Hz independently of rendering. See [fixed time steps](https://new.gafferongames.com/post/fix_your_timestep/) and [cycling physics](https://homepages.abdn.ac.uk/nph120/meteo/cycling.pdf). The route dimensions are design choices.

## Solo build order

1. Run node handling-check.mjs after course changes. Ride both courses without upgrades and compare braking before and during a bend. Test the first stair drop with camera shake on and off.
2. Profile frame times on integrated graphics and check sightlines at narrow turns. Compare the near-camera gloves and building facades with art/downhill.
3. Add rabbit encounters, Rooftop Run, laundry clearance and gap recovery. Restore sequential unlocks after testing all three courses. Check saves with node profile-check.mjs before deployment.

## Solo modeling

Work down modeling.csv in order. The Approach column identifies models that can share generators. Start with the bike, slope, one house, dog and cart together. Use a metre per unit, Z up, travel along +Y, applied transforms and ground-centre origins. Track pieces pivot at entry centre with matching exit anchors. Export selected assets as GLB with default Y up and filenames from the Model column. Keep the Idle and Run clips in place. Use simple separate collision volumes.

Match the Enduro concept with turquoise enamel, matte black rubber, orange cloth, warm timber, painted plaster and worn stone. Bake grain, stitching, carved patterns and masonry into shared material maps. Keep the silhouette, brake levers, tyre tread and near balconies in geometry. Use repeated instances for windows, pots and flags. Use layered distant ridge cards. Aim for 2 MB for cockpit, 4 MB for town, 2 MB for roads, 2 MB for hazards and animals, 2 MB for sound and 2 MB for code and UI. Measure compressed transfers before release.
