# Rendering and ride audit

Numbers follow the supplied checklist. Approximations are identified so future work can target the differences.

| # | Technique | Current implementation or gap |
|---|---|---|
|1|HDRI|[Poly Haven daylight HDRI](https://polyhaven.com/a/kloofendal_48d_partly_cloudy_puresky) (CC0), prefiltered with capped solar highlights and procedural fallback.|
|2|Soft shadows|Filtered directional shadow map with a local moving coverage area.|
|3|AO|Material occlusion maps and shaded edges, no screen-space pass.|
|4|Global illumination|HDR sky and ground fill plus a shadow-tested diffuse bounce estimate on standard town and street materials. Uses a fixed warm ground tint, without tracing multiple bounces or reading surface albedo.|
|5|Fresnel|Standard material reflections plus grazing-angle leaf highlights.|
|6|PBR|Standard materials on roads, stucco and cockpit. Foliage uses cheaper diffuse shading.|
|7|Normal maps|Scanned surface relief, stronger on street paving.|
|8|Procedural noise|Rotated macro texture drives stone tone and roughness. Procedural plaster variation and leaf colour.|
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
|19|Emissive bloom|Desktop lens diffuses bright highlights locally. No separate emissive render pass.|
|20|Volumetric fog|Single scattering through the sun shadow map over the first 17 m on standard street and town materials. Nine ray samples on desktop, three on mobile, plus distance haze.|
|21|Depth of field|Menu-only peripheral softening on desktop. No depth-based focus blur.|
|22|Camera damping|Interpolated rider camera with braking and landing response.|
|23|Squash and stretch|Suspension compression and rebound substitute for deforming rigid parts.|
|24|Coyote time|75 ms late hop window on side decks. Mandatory roof launches keep their original trajectory.|
|25|Hitstop|50 ms simulation hold on hard crashes with camera shake enabled.|
|26|Secondary motion|Suspension and rider motion respond to road inputs.|

## Optional lines

Each route has five side decks with a 53 cm rise over 4.6 m. Follow the painted chevron for a low launch, or stay central to bypass it. The decks follow local road curvature. The launch heading follows a speed-dependent chord toward the inside of the landing lane, then stays fixed until touchdown. Test with node handling-check.mjs. The landing check starts at the middle of each lip at 10 m/s, so fast or poorly aligned approaches can still strike walls.
