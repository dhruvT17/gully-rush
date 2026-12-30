# Gully Rush • Downhill

A solo Three.js and Vite desktop game. Deliver a tiffin on Bazaar Lane before the 60-second timer expires.

## Run

Use Node 22.14 or compatible. Run npm ci and npm run dev. For static hosting run npm run build and serve dist. For a single offline file run node offline.mjs. Use node handling-check.mjs and node profile-check.mjs for the physics and save checks.

## Ride

Enter starts. A/D or arrows steer, W pedals and S brakes. Space hops and Shift skids. Q lifts the front end visually and E ducks. H clears dogs in range. M toggles sound. P pauses and lets you disable camera lean. R restarts. Finish or time out to bank the coins earned during a run. Restarting discards the current run. The browser stores the wallet, upgrade levels, lean preference and best time per origin.

## Develop

main.js runs the game loop and menus. physics.js advances the bike at 120 Hz. world.js builds the instanced town and landscape.js renders the road, lighting and distant hills. cockpit.js draws the bike. audio.js synthesizes effects during play. progress.js handles saves and shop purchases.

[Production plan](PLAN.md) · [Solo asset queue](modeling.csv) · [Current art references](art/downhill)

Use Blender/fit.py in the Blender Scripting workspace for the grip and axle guides. Blender/Build-Props.ps1 launches a fresh Blender process for the prop generator. The generator resets the active scene, so use that background launcher. Its five exports still need verification in Blender. The drafts in public/models are reference files. The running game currently uses procedural meshes.
