# Gully Rush / Downhill

![Visual target](art/enduro.png)

Run npm ci with Node 22, then npm run dev. Open the local address Vite prints. Use npm run build for Cloudflare Pages with dist as the output directory.

## Bazaar Lane prototype

Press Enter to ride. A/D or arrows steer, W pedals, S brakes, Space hops, P pauses and R restarts. Reach the gold gate within 60 seconds. Dogs cost 3 seconds, crates and walls cost 8. Hop a dog for 15 coins and finish for 50. The browser saves the best time.

The 480 m test uses procedural scenery and a separate 3D cockpit. The three GLBs in public/models are Blender drafts. Import them via File > Import > glTF 2.0. Running node models.mjs overwrites those drafts.

## Production

See [the plan](PLAN.md) and [modeling assignments](modeling.csv). Use the sheets in art/downhill for the current style. The original low-poly sheets in art are earlier studies. All reference images stay outside the game bundle.
