# Gully Rush • Downhill

A solo Three.js and Vite desktop game. Deliver a tiffin on Bazaar Lane (60 s) or Temple Steps (70 s). Both are unlocked for playtesting.

## Run

Use Node 22.14 or compatible. Run npm ci and npm run dev. For static hosting run npm run build and serve dist. For a single offline file run node offline.mjs. Use node handling-check.mjs and node profile-check.mjs for the physics and save checks.

## Ride

Enter starts. A/D or arrows steer, W pedals and S brakes. Space hops and Shift skids. Q lifts the front end to soften stair impacts and E ducks. H clears dogs in range. M toggles sound. P pauses and lets you disable camera lean and stair shake. R restarts. Finish or time out to bank the coins earned during a run. Restarting discards the current run. The browser stores the wallet, upgrade levels, lean preference and best time per origin.

## Develop

main.js runs the game loop and menus. physics.js advances the bike at 120 Hz. world.js builds the instanced town and landscape.js renders the road, lighting and distant hills. cockpit.js draws the bike. audio.js synthesizes effects during play. progress.js handles saves and shop purchases.

[Production plan](PLAN.md) · [Solo asset queue](modeling.csv) · [Current art references](art/downhill)

Use Blender/fit.py in the Blender Scripting workspace for the grip and axle guides. Blender/Build-Props.ps1 launches a fresh Blender process for the prop generator. The generator resets the active scene, so use that background launcher. Blender 5.3.1 generated the editable scene and five game props under Blender/Generated. The town, sleeves, display, hoses and visible head tube use procedural geometry. The gloves, fingers, riser, levers, crown, lowers and front wheel come from Enduro.glb. Edit route.js for course layout.


## Enduro assets

Open Blender/Generated/Enduro.blend for the full bike. Save manual edits separately. Running Blender in background with --factory-startup -P Blender/bike.py rebuilds both the scene and GLB from bike.py and hands.py. The ten named front assembly meshes use vertex colours in the GLB. The rear wheel and chassis stay in Blender. Keep the named pivots intact when modifying geometry. The cockpit camera shortens the apparent fork length for tyre visibility. The physics wheelbase is independent of that projection.

## Hillside town kit

Blender/hillside.py creates Blender/Generated/Hillside.blend and Hillside.glb, plus Limewash.png and Spray.png. Rebuilding overwrites the generated files, so keep a separate copy of hand edits. The Blender file contains reusable pieces, with placement and scaling handled by world.js. The browser shares each mesh between instances. Tree bark and cutout leaf sprays share the same transform. The house shell uses the limewash map for colour and fine surface relief. Roof, shop, balcony, window and drainpipe placement follows the slope.

See [the next playtest plan](NEXT.md) for the proposed handling, art and audio work.
