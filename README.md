# Gully Rush • Downhill

A solo Three.js and Vite game for desktop and landscape mobile browsers. Deliver a tiffin on Bazaar Lane (60 s), Temple Steps (70 s) and Rooftop Run (80 s). Beat each delivery timer to unlock the next route. Each personal best records quarter-distance splits for the next attempt.

## Run

Use Node 22.14 or compatible. Run npm ci and npm run dev. For static hosting run npm run build and serve dist. For a single offline file run node offline.mjs. Use node handling-check.mjs, node camera-check.mjs and node profile-check.mjs for the physics, camera and save checks.

## Downloads and mobile play

Serve the production build over HTTPS or localhost. Choose Play online to load assets for the current session. Download for offline play saves the current build and assets in browser storage. Reopen the same address to use the saved version. The standalone HTML includes the assets directly. On mobile, hold the steering buttons on the left and use the right controls for brake, hop and pedal. Pause is at the top right. The game requests landscape fullscreen when supported and prompts for rotation otherwise.

Render resolution adapts to measured frame time. Mobile uses smaller sun shadows and updates them less frequently. Physics runs at 120 Hz. The [surface scans](materials/README.md) include paving, plaster, timber, masonry and leather. aggregate.js generates the concrete surface from a seeded mix of grit, wear and scanned detail. Blender/hillside.py builds the storefronts, awnings, trays, street lamps, trees, retaining stones and rain channels. The camera adjusts the road view and cockpit independently using the same rider posture, brake pressure and suspension response.

## Ride

Enter starts. A/D or arrows steer, W pedals and S brakes. Space hops and Shift skids. Q lifts the front end to soften stair impacts and E ducks. H clears nearby dogs and rabbits. Hold E before a clothesline. Approach a roof gap straight and pedal over the lip for an automatic jump. M toggles sound. V toggles the HUD. On a phone, use Pause and Hide HUD to keep just the bike computer and touch controls. P pauses and lets you disable camera lean and stair shake or enable peripheral speed blur. R restarts. Finish or time out to bank the coins earned during a run. Restarting discards the current run. The browser stores the wallet, upgrade levels, lean preference and best time per origin.

## Develop

main.js runs the game loop and menus. physics.js advances the bike at 120 Hz. camera.js interpolates between physics samples and damps head rotation separately from suspension. world.js builds the instanced town and landscape.js renders the road, lighting and distant hills. cockpit.js draws the bike. audio.js synthesizes effects during play. progress.js handles saves and shop purchases.

[Production plan](PLAN.md) · [Solo asset queue](modeling.csv) · [Current art references](art/downhill)

Use Blender/fit.py in the Blender Scripting workspace for the grip and axle guides. Blender/Build-Props.ps1 launches a fresh Blender process for the prop generator. The generator resets the active scene, so use that background launcher. Blender 5.3.1 generated the editable scene and five game props under Blender/Generated. The display and visible head tube use procedural geometry. The sleeves and cable housings come from Enduro.glb. The gloves, fingers, riser, levers, crown, lowers and front wheel come from Enduro.glb. Edit route.js for course layout.


## Enduro assets

Open Blender/Generated/Enduro.blend for the full bike. Save manual edits separately. Running Blender in background with --factory-startup -P Blender/bike.py rebuilds both the scene and GLB from bike.py and hands.py. The named front assembly meshes, four risers, shifters, brake controls, three spare tread profiles and full-face helmet use vertex colours in the GLB. The rear wheel and chassis stay in Blender. Keep the named pivots intact when modifying geometry. The rider camera looks down at the bars from above and behind the stem. The wheel hub sits at the fork dropouts, with the same rake and travel as the lowers. Rider posture, cornering and braking change the framing. Both views use the same sun shadow map. Desktop renders road and bike through a single wide-angle lens pass. Phones bypass that pass when speed blur is off.

## Hillside town kit

Blender/hillside.py creates Blender/Generated/Hillside.blend and Hillside.glb, plus Limewash.png and Spray.png. Rebuilding overwrites the generated files, so keep a separate copy of hand edits. The Blender file contains reusable pieces, with placement and scaling handled by world.js. The browser shares each mesh between instances. Doors, street lamps and pennants are part of the kit. Tree bark and cutout leaf sprays share the same transform. The house shell uses scanned plaster. Stone parapets follow the grade with level masonry courses. TrailingIvy instances attach to the capstones. Roof, shop, balcony, window and drainpipe placement follows the slope.

See [the next playtest plan](NEXT.md) for the proposed handling, art and audio work.

## Bike workshop and ride feedback

Open the workshop, choose a component and drag its 3D preview to rotate it. Stock and all three upgrade levels are available for inspection. The arrow compares the equipped part with the preview. Purchases unlock in order, equip automatically and persist in this browser. Select any owned tier and press Fit to swap for free. Fitted and unlocked levels are saved separately.

All 24 previews now use Blender geometry. Run Blender in background with --factory-startup -P Blender/equipment.py to regenerate Blender/Generated/Equipment.blend and Equipment.glb. These supply 19 assemblies with separate material finishes. Enduro.glb supplies the four tread choices and full-face helmet. The riding view shares the workshop horn, handlebar and wheel meshes. Three.js animates the wrist pivots, updates the bike computer and places the street meshes. The rider sees a visor edge, the matching shifter and a drivetrain speed count, since the helmet shell and cassette sit outside the first-person view.

Steering assist defaults to Light. Press P to switch to Strong for more help following corners, or to toggle stair feedback and the live graph separately. Cyan tracks speed and gold tracks fork response. The front suspension absorbs stair impacts while the camera stays steadier.

Run node wall-check.mjs to compare neutral drift in both modes, check repeated steering inputs in Strong mode and check for contacts on speed-controlled runs without steering. These are scripted checks, not player completion rates.
