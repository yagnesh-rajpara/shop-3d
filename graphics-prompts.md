# AURELIA: graphics upgrade prompts

Kaise use karein: har naye chat mein pehle **Prompt 0** paste karo, phir ek time par **ek** effect ka prompt. Har effect test karke commit karo, tabhi agla shuru karo.

Duplicate keywords ek saath kar diye hain (procedural noise / noice, normal mapping / maping).

---

## Prompt 0: Project context (hamesha pehle)

```text
You are working on AURELIA, a 3D jewellery showroom built with Three.js 0.180 + Vite, plain JavaScript, WebGLRenderer.

Layout: room 12 x 19 x 3.6 units. L-shaped service counter on the west and north walls, sofas on the east wall, entrance in the south wall. The client walks, sits on a chair, and a salesperson (rigged GLB, src/salesperson.js) shows pieces on a velvet tray.

Files: src/main.js (renderer, loop), src/room.js (walls, floor, ceiling, lights), src/furniture.js (counter, chairs, sofas, plants), src/materials.js (shared MAT, GEMS, GLASS, procedural canvas textures), src/jewelry.js (pieces, busts), src/tray.js, src/inspector.js (second renderer for the 360 viewer), src/layout.js (floor plan).

Already present: ACES Filmic tone mapping, PCF soft shadows, procedural canvas textures with bump and roughness maps, a PMREM environment.

Rules:
1. No external image or model downloads. Generate textures in code, using the seeded rand() in src/rng.js.
2. Must hold 60 fps on a mid laptop and 30 fps on a phone. The salesperson model already has about 874k triangles.
3. Put each effect in its own module with an on/off switch in a single quality settings object (low / medium / high).
4. Respect prefers-reduced-motion for anything animated.
5. Keep the current look: white, charcoal grey, gold. Effects must be subtle, never hide the jewellery.
6. Do not break walking, sitting, the tray, clicking on pieces, or the 360 viewer.
7. When done, run the build, open it in the browser, show before/after screenshots and report the frame time.
```

---

## 1. Procedural Noise

```text
Create src/noise.js with seeded value noise, Perlin/simplex noise, fBm (configurable octaves, lacunarity, gain), Worley/cellular noise and domain warping, as JS functions for canvas textures and as matching GLSL chunks for shaders. All must tile seamlessly. Use it to replace the random circles and stripes now in the plaster, marble and velvet textures. Done when no visible repetition shows on the 12 x 19 floor and the same seed always gives the same result.
```

## 2. Procedural Textures

```text
Rebuild the textures in src/materials.js as a texture factory using src/noise.js. Each material returns a matched set: albedo, height, normal, roughness. Materials: grey veined marble floor (domain-warped veins, grout lines), white Venetian plaster walls, charcoal matte panels, cream boucle fabric, dark velvet, brushed gold, travertine. Cache the results, pick 1024 or 512 by quality level, and generate them without freezing the page for more than 300 ms.
```

## 3. Normal Mapping

```text
Add a heightToNormal(canvas, strength) helper (Sobel filter, wrapping edges, OpenGL-style green channel) and replace every bumpMap with a normalMap. Tune normalScale per material: marble very low, plaster low, boucle high, brushed gold anisotropic-looking. Keep normal textures in linear colour space. Verify under a grazing light that no seams or inverted bumps appear.
```

## 4. Displacement Mapping

```text
Use displacement only where the silhouette matters: fluted wall panels behind the niches, the boucle chair and sofa cushions, and the counter front. Subdivide just those geometries (stay under 60k extra triangles in total), drive displacementMap from the same height textures, add matching custom depth material so shadows follow the displaced shape, and set displacementBias so nothing floats or gaps. Disable on the low quality level.
```

## 5. Roughness Map

```text
Give every large surface a roughness map that tells a story: polished marble with faint wear paths where customers walk (entrance to counter), fingerprints and smudges near the counter edge, satin lacquer with slight variation, brushed gold with directional streaks. Keep values physically plausible and confirm gems and metals still sparkle.
```

## 6. Alpha Mask

```text
Use alphaMap with alphaTest (not blending) for: olive leaves, a gold laser-cut jali screen near the entrance, the lace edge of a velvet runner, and the AURELIA logo cut-out. Generate masks procedurally, add alphaToCoverage for smooth edges, and add customDepthMaterial so shadows show the cut pattern.
```

## 7. ACES Filmic Tone Mapping

```text
ACES is already on in src/main.js (exposure 0.96). Improve it: move to an EffectComposer pipeline ending in OutputPass so tone mapping is applied exactly once, add a smooth auto-exposure between the entrance and the seated close-up, and a light colour grade that keeps whites neutral and gold warm. Give me a debug toggle to compare ACES, AgX and Neutral side by side.
```

## 8. Emissive Bloom

```text
Add selective bloom with UnrealBloomPass: only ceiling downlights, gold cove strips, niche light strips and gem glints should glow. Use a separate bloom layer or a high luminance threshold so white walls never bloom. Render bloom at half resolution. Add a tiny animated star glint on diamonds when the view angle changes. Switch bloom off on low quality.
```

## 9. Volumetric Fog

```text
Add volumetric light cones under the ceiling spotlights using cone meshes with a custom additive shader: fade by distance and view angle, soft intersection with the depth buffer, slow drifting dust from 3D noise. Add very light height-based fog near the far wall. It must stay barely visible and never wash out the jewellery or block mouse picking.
```

## 10. Fresnel Rim Light

```text
Add a reusable Fresnel function through onBeforeCompile. Use it for: a soft rim on the glass showcases (more opaque and reflective at grazing angles), a gold rim highlight on the piece or chair under the pointer instead of only changing the cursor, and a faint rim on the salesperson to separate them from the wall. Expose colour, power and intensity.
```

## 11. Water Caustics

```text
Improvise caustics for a jewellery shop: (a) a slim water feature with a gold basin beside the entrance, with an animated water surface and real caustic light on its floor and the wall behind it; (b) very faint moving "diamond fire" caustics on the velvet tray under the selected gem, tinted by the gem colour. Use animated Worley noise in a shader, not video or images. Pause both when off screen or when reduced motion is on.
```

## 12. Planar Reflection

```text
Add one planar reflection for the polished marble floor using a customised Reflector: half resolution, blurred by the floor roughness map, strength driven by Fresnel so it is weak underfoot and stronger far away. Add a full-length mirror beside the sofas for try-on. Never have more than two reflection renders in a frame, exclude small objects from them, and fall back to the environment map on low quality.
```

## 13. Subsurface Scattering

```text
Add cheap subsurface scattering (wrap lighting plus thickness-based back light, no multi-pass) to: the salesperson's skin (mask by texture colour so the suit is unaffected), pearls, leaves and lamp shades. For gemstones use MeshPhysicalMaterial transmission, ior, thickness and attenuationColor only on the piece being inspected, because transmission is expensive.
```

## 14. Soft Directional Shadows

```text
Improve shadows: fit the sun's shadow camera tightly to the room, compare PCFSoft, VSM and a PCSS shader (contact-hardening), fix acne and peter-panning with bias and normalBias, and render the shadow map only when something moves. Add soft contact shadows under chairs, sofas, jewellery and the salesperson.
```

## 15. Ambient Occlusion

```text
Add GTAOPass (three/examples/jsm/postprocessing/GTAOPass.js) with a radius suited to this room so corners, counter base, niches and chair legs gain depth without dirty halos on white walls. Exclude glass and additive light cones. Also bake a cheap AO texture for floor and walls, used alone on low quality.
```

## 16. Fractal Tree (improvised)

```text
Create src/fractalTree.js: a seeded recursive (L-system style) tree generator with depth, branch angle, length falloff, thickness falloff, twist and gravity bend. Use InstancedMesh for branches and leaves. Make three versions:
1. A golden "jewellery tree" on the counter whose branch tips hold rings and earrings; each piece is clickable like the others.
2. Real-looking olive trees replacing the current ball-shaped plants, with alpha-masked leaves and gentle wind sway.
3. A backlit gold fractal wall art above the sofas that slowly grows when the client enters.
Keep each tree under 25k triangles and add a debug panel to change the seed and depth.
```

---

## Master prompt (sab ek saath, phases mein)

```text
Using the project context above, upgrade the showroom to near-photoreal quality in five phases. Stop after each phase, show screenshots and frame time, and wait for my OK.
Phase 1 (foundation): quality settings, noise library, procedural textures, normal and roughness maps.
Phase 2 (light): soft shadows, ambient occlusion, EffectComposer with ACES, selective bloom.
Phase 3 (surfaces): planar reflection, Fresnel, subsurface scattering, alpha masks, displacement.
Phase 4 (atmosphere): volumetric light cones, caustics, fractal trees.
Phase 5 (polish): tune the quality levels on desktop and phone, make the salesperson model lighter, remove any effect that costs more than it shows.
```
