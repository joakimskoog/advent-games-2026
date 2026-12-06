# WebGL techniques this game needs

Only what a 2D pixel-art puzzle with a soft glow needs. Structure follows Voidlight: `src/` parts concatenated by a build script into one HTML file, textures generated in code, `stats()` for tests.

## Chunky pixels at any screen size
- Render the scene into a low-resolution framebuffer (the "art" resolution) and blit it to the canvas with `NEAREST` filtering at an **integer** device-pixel scale. Integer scale keeps every art pixel the same size (no shimmering).
- Scale = `floor(min(deviceW / sceneW, deviceH / sceneH))`; the art framebuffer is `ceil(device / scale)` so it always covers the screen.
- Moving sprites snap to art pixels automatically, which keeps the chunky look during slides and pops.

## Code-drawn atlas
- Draw every sprite into a `Uint8Array` with our own primitives (rect, disc, ellipse, polygon, thick line, rounded rect, 1 px outline pass) and upload it once as an RGBA texture.
- Tiles are baked complete (body, bevel, icon, number) so drawing a tile is one quad.
- A separate small radial texture with `LINEAR` filtering gives soft glows.

## Sprite batching
- One dynamic vertex buffer (position, uv, colour), one index buffer, flush only when the texture or blend mode changes. The whole frame is around 10 draw calls.

## Soft glow (bloom) driven by an emissive mask
- The scene framebuffer's **alpha channel is the emissive mask**: normal sprites erase it under themselves (`blendFuncSeparate(SRC_ALPHA, ONE_MINUS_SRC_ALPHA, ZERO, ONE_MINUS_SRC_ALPHA)`), additive glows add to it (`SRC_ALPHA, ONE, ONE, ONE`).
- Bloom = `rgb * a` downsampled to half resolution, blurred horizontally and vertically (9 taps), then added in the final blit. Light-coloured tiles stay crisp; flames, sparkles and the star glow.
- The art framebuffer is tiny (about 200x420 on a phone), so the bloom costs almost nothing.

## Background
- One full-screen fragment shader: wooden planks with hashed colour per plank, grain, seams, a warm light pool behind the board and candle-light flicker, quantised with an ordered dither for a pixel-art look.

## Audio (Web Audio, no files)
- FM bell (carrier + 3.5x modulator with decaying index) plus an inharmonic partial; pitch rises on a major pentatonic ladder per tier.
- Sleigh-bell jingle = a few very short high sine pings + a high-passed noise tick.
- Generated impulse response (decaying stereo noise) in a `ConvolverNode` for a cosy room.
- iPhone Safari: create/resume the `AudioContext` and play a 1-sample buffer inside the "Tap to start" handler.

## Performance budget (iPhone Safari, 60 fps)
- `alpha: false`, `antialias: false` context; device pixel ratio capped at 3.
- No per-frame allocations in the render path (preallocated `Float32Array`).
- Under 15 draw calls and under 1,000 quads per frame.
