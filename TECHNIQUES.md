# Rendering and ride audit

Numbers follow the supplied checklist. Approximations are identified so future work can target the differences.

| # | Technique | Current implementation or gap |
|---|---|---|
|1|HDRI|[Poly Haven daylight HDRI](https://polyhaven.com/a/kloofendal_48d_partly_cloudy_puresky) (CC0), prefiltered with capped solar highlights and procedural fallback.|
|2|Soft shadows|Filtered directional shadow map with a local moving coverage area.|
|3|AO|Material occlusion maps and shaded edges, no screen-space pass.|
|4|Global illumination|Three diffuse exchanges per street cross section at route load. Road, facade and canopy patches use estimated view factors and solar exposure. The result modulates vertex and instance colours. Static approximation without moving-object bounce or per-pixel ray tracing.|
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
|19|Emissive bloom|Desktop menu lens diffuses bright highlights locally. No separate emissive render pass.|
|20|Volumetric fog|Single scattering through the sun shadow map over the first 17 m on standard street and town materials. Nine ray samples on desktop, three on mobile, plus distance haze.|
|21|Depth of field|Desktop menu samples scene depth with focus at eight metres. Riding keeps the centre sharp and adds speed blur to the environment only.|
|22|Camera damping|Interpolated rider camera with braking and landing response.|
|23|Squash and stretch|Suspension compression and rebound substitute for deforming rigid parts.|
|24|Coyote time|75 ms late hop window on side decks. Mandatory roof launches keep their original trajectory.|
|25|Hitstop|50 ms initial impact hold before the rider falls. Hard collisions end the run.|
|26|Secondary motion|Suspension and rider motion respond to road inputs.|

## Optional lines

Every bend has a continuous raised outer line with a five metre transition at either end. Ride or skid for four metres on the raised line and exit cleanly for 18 base coins and 0.8 m/s extra speed. The inner lane stays flat across the road. Each route also has a separate optional jump on a straight with a 53 cm rise over 4.6 m. The full-width ramps and rooftop gap launches remain in place.
