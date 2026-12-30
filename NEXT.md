# Next playtest | From arcade handling to a more convincing descent

Keep the current version as a comparison. Make changes on the approach to the 22-step Bazaar drop and the 90-degree Temple turn at 81 m first. Compare the same input replay and camera positions before rolling changes across the routes.

## 1. Separate rider intent from bike response

The current simulation has keyboard assistance, two suspension responses and limited grip. Log speed, road curvature, steer angle, lean angle, lateral error, wheel speeds and both axle loads at each physics tick. Compare coasting, trail braking, steering reversal, rear lock, release and landing. Use the [Meijaard bicycle benchmark](https://arendschwab.com/assets/tudelft/Publications/meijaard2007linearized.pdf#page=14) to understand coupled lean and steer near upright travel. Its linear assumptions do not cover a stair impact or a locked tyre. Test those independently with front and rear contact sampling, load transfer and combined longitudinal and lateral grip. Keep keyboard assistance adjustable. Verify repeatable runs at 30, 60 and 120 render frames per second.

## 2. Evaluate the rider camera independently

Replay a run with a fixed horizon, then introduce limited head roll, turn anticipation and pitch damping one at a time. Compare against the [Genoa reference](https://www.youtube.com/watch?v=Ad2IzyWsNUY&t=67s). Keep the landing, front contact line and warning sign readable at 16:9 and 16:10. Compare fork and wrist response to telemetry before adding blur.

## 3. Upgrade materials and lighting by screen time

Start with tyre, glove seams and lever pivots, then paving, kerbs, door recesses, plaster corners, shop displays, tree bases, dogs, carts and the delivery doorway. Check each at riding distance and close up. Use [physically based roughness and normal maps](https://threejs.org/docs/pages/MeshStandardMaterial.html) on the largest surfaces. Bake static occlusion under eaves and behind shutters. Keep a tight [sun shadow map](https://threejs.org/manual/en/shadows.html) near the rider. Test moving shadows for stair shimmer and measure the cost of alpha-tested foliage. Simplify distant canopies before increasing shadow resolution.

## 4. Design an audio mix

Use separate [Web Audio gain stages](https://developer.mozilla.org/en-US/docs/Web/API/Web_Audio_API/Using_Web_Audio_API) for bicycle, town, warning cues and original instrumental music. Drive tyre noise from speed and surface, freehub clicks from coasting, brake noise from slip and suspension hits from compression velocity. Fade music under warnings. Provide independent mute controls and start playback only after player input.

## Release checks

Compare both stock routes, pause and restart, save migration and shop purchases. Record frame times on an ordinary laptop, including the first fast descent and route switch. Target 16.7 ms per frame and under 15 MB first load. Document measured results separately from targets. Human playtesting is required before claiming realistic handling.
