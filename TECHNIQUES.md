# Rendering and ride audit

Numbers follow the supplied checklist. Approximations are identified so future work can target the differences.

| # | Technique | Current implementation or gap |
|---|---|---|
|1|HDRI|Procedural valley environment and filtered studio lighting, no photographic HDR capture.|
|2|Soft shadows|Filtered directional shadow map with a local moving coverage area.|
|3|AO|Material occlusion maps and shaded edges, no screen-space pass.|
|4|Global illumination|Sky and ground fill approximate bounce. No dynamic GI.|
|5|Fresnel|Standard material reflections plus grazing-angle leaf highlights.|
|6|PBR|Standard materials on roads, stucco and cockpit. Foliage uses cheaper diffuse shading.|
|7|Normal maps|Scanned surface relief, stronger on street paving.|
|8|Procedural noise|Generated leaf variation, plaster offsets and paving wear.|
|9|Subsurface scattering|Backlit foliage approximation only.|
|10|Decals|Surface markings and ramp arrows use geometry.|
|11|GPU instancing|Repeated architecture and ramp boards share draws.|
|12|Vertex wind|Shader gusts move cloth and foliage.|
|13|Gerstner waves|Deferred until there is an open water surface.|
|14|Caustics|Deferred with water.|
|15|Planar reflections|Deferred until reflective or wet routes.|
|16|GPU particles|CPU emits tyre dust into a ring buffer. Vertex shader computes flight and fade.|
|17|Tone mapping|Renderer output transform.|
|18|Color grading|Cockpit composite and route-specific lighting.|
|19|Emissive bloom|Deferred for night scenes.|
|20|Volumetric fog|Exponential distance haze only.|
|21|Depth of field|Deferred to preserve obstacle clarity.|
|22|Camera damping|Interpolated rider camera with braking and landing response.|
|23|Squash and stretch|Suspension compression and rebound substitute for deforming rigid parts.|
|24|Coyote time|No dedicated grace window. Roof lips launch automatically.|
|25|Hitstop|Crash feedback and camera motion only, no simulation freeze.|
|26|Secondary motion|Suspension and rider motion respond to road inputs.|

## Optional lines

Each route has five side decks. Follow the painted chevron for a low launch, or stay central to bypass it. The decks follow local road curvature. The launch heading anticipates half the upcoming turn over a short flight, then stays fixed until touchdown. Test with node handling-check.mjs. The landing check starts at the middle of each lip at 10 m/s, so fast or poorly aligned approaches can still strike walls.
