# meridian visuals

A desktop sandbox for building looping visuals for **meridian** and **The TECHOMA**, then
rendering them to video for club LED walls (handed to the VJ team) and Instagram.

It is not a live tool. You build a composition from layers, preview it at low resolution,
and export tempo-locked loops at full quality.

**Status: Phase 3.**
- Layers: video, photo, 30 generators and logo/text.
- Blend modes and 23 stackable effects, including **Around the logo**, which keeps your logo
  readable wherever it sits.
- Palettes pulled from your photos.
- meridian and TECHOMA style packs: 38 palettes and 30 built-in presets.
- Any slider can move with the beat, bar or loop, or **react to the music**.
- BPM-locked seamless loops exported as H.264 MP4, optionally with audio.

---

## Setup and launch

You need macOS, Python 3.11 and ffmpeg. All three are already on this Mac.

```bash
cd ~/Side-Projects/meridian_visuals
./launch
```

The first run creates a private Python environment in `.venv/` (about 500 MB, around 2 minutes).
After that, `./launch` opens the app straight away.

---

## The window

| Area | What it does |
|---|---|
| **Left: project** | Name, style pack, **BPM** (90–150), **loop length** (4/8/16/32 bars). The grey line shows the exact frame count. |
| **Left: layers** | The stack. Higher in the list draws on top. The tick box shows or hides a layer; double-click renames it. *Global effects* applies to the whole finished frame. |
| **Left: presets** | Ready-made looks for each pack, plus your own. See [Presets](#style-packs-and-presets). |
| **Center: preview** | Plays the loop in real time at reduced size. **Space** plays or pauses. Drag the bar to scrub. Pick the *Preview format* (16:9, 9:16…) and *Quality* here. |
| **Center: audio** | Load a track to hear it with the visuals. See [Previewing with music](#previewing-with-music). |
| **Right: inspector** | Controls for the selected layer. Every section has **Randomize** and **Reset**, and the arrow folds it away. Hover a label for help. |

Undo is **Cmd+Z** and redo is **Cmd+Shift+Z**. One slider drag counts as one undo step. Save is **Cmd+S** and export is **Cmd+E**.

### Layer types

- **Video**: a video clip.
  - *Start at* trims the beginning.
  - *Speed* changes playback rate. On a 120 fps iPhone clip, 0.25 gives smooth 4x slow motion, and the panel tells you the right value for each clip.
  - *Reverse* plays the clip backwards.
  - *Loop seam* sets how the end joins the start. **Crossfade** (the default) blends the last beats into the first so there is no visible jump. **Ping-pong** plays forward then backward. **Hard cut** just jumps.
  - **Framing** (zoom and pan) is stored separately for each aspect ratio. Set the preview format to 9:16 to frame the Reels version without affecting the 16:9 one.
- **Photo**: a still image, including iPhone HEIC.
  - It fills the frame, with framing stored per aspect like video.
  - *Motion* adds a slow move that loops seamlessly: zoom in and out, pan side to side, or drift in a circle.
  - Pair it with the *Slices*, *Displacement* and *Color* effects for treatment.
- **Generator**: a GPU-drawn pattern.
  - meridian (nature):
    - *Flow field*, *Bloom*, *Water ripples*.
    - *Migration*: drifting particle flocks.
    - *Erosion*: morphing topographic contours.
    - *Canopy light*: sun through swaying leaves.
    - *Aurora*, *Rainfall*.
    - *Fireflies*: blinking on the beat.
    - *Meadow*: grass in gusts of wind.
    - *Petal fall*.
  - TECHOMA (techno / off-road):
    - *Tunnel*, *Laser grid*, *Lasers*, *Scan bars*, *Waveform*.
    - *Trail map*: topo map with a GPS route being driven.
    - *Tire tracks*: treads rolling through dirt.
    - *Ridgelines*: stacked mountain profiles.
    - *Light bar*: LED bar and pods, in beat patterns.
    - *Dust storm*.
    - *Compass HUD*: compass, heading tape and tilt gauge.
  - Turn on *Black is see-through* to lay white lines over other layers, or use a blend mode.
  - **Colors from** sets where the colors come from:
    - *My colors* uses the color pickers.
    - *Style pack palette* uses a named palette.
    - *From an image* uses a photo.
    - *Variation* re-arranges the palette, and *Copy to my colors* turns it into editable pickers.
- **Logo / text**: your logo as PNG or SVG (the white meridian SVG is the default), or text in any font, Paladins included.
  - Position, size, rotation and opacity.
  - Animation: pulse on beat, breathe per bar, slow drift, or flicker.
  - Size is measured against the frame's shorter side, so the logo reads the same in 16:9 and 9:16.

Every layer also has an **opacity** and a **blend mode**:

| Mode | Effect |
|---|---|
| Normal | Covers what's below. |
| Add, Screen | Brighten. Good for lights and lines over footage. |
| Multiply | Darkens. |
| Overlay, Soft light | Add contrast and texture. |
| Difference | Inverts where layers overlap. Very TECHOMA. |
| Lighten, Darken | Keep whichever pixel is brighter or darker. |

### Effects

Each layer has its own effect stack, plus a global stack for the whole frame. Use **Add effect**
to add one. Effects run top to bottom; reorder them with ↑ ↓, remove with ✕, and switch one off
with *On*.

| Effect | What it does |
|---|---|
| Color | Exposure, contrast, saturation, warm/cool, tint, hue. |
| Palette map | Recolors by brightness using a palette (pack or image), optionally cycling through it. |
| Hue shift / cycle | Shifts hue, or spins through the rainbow a whole number of times per loop. |
| Invert | Negative. |
| Blur | Soft focus. |
| Glow / bloom | Bright parts glow. |
| Trails / feedback | Echoes of previous frames, optionally zooming, rotating or color-drifting. |
| Mirror / kaleidoscope | Mirror left-right, top-bottom or four-way, or a kaleidoscope with N segments, optionally turning. |
| Displacement | Flowing warp: heat haze, water, melting. Can kick on the beat. |
| **Melt & smudge** | Smears the layer out along swirling paths and molds it back along the same paths. See below. |
| RGB split | Pulls the color channels apart. Can kick on the beat. |
| Glitch | Block jumps and color tears, re-rolled on a beat grid. |
| Strobe | Beat-locked flashes: blackout, white or invert. |
| Slices | Strips that slide, jumping each beat or moving in a wave. |
| Film grain | Grain texture. |
| Vignette | Darkened edges. |
| **Around the logo** | Makes room for your logo. See below. |
| *meridian:* Light leak | Warm film light drifting across. |
| *meridian:* Mist / fog | Rolling ground fog. |
| *meridian:* Bokeh lights | Out-of-focus light orbs. |
| *TECHOMA:* Topo contours | Turns any image into a trail-map of contour lines. |
| *TECHOMA:* Trail shake | A camera jolt on each beat plus engine rumble. |
| *TECHOMA:* Kicked-up dust | Grit and low haze. |

### Melting a photo: *Melt & smudge*

Select a photo layer and click **Melt this photo**, or add the effect to any layer. The picture
smears out in different directions, then molds back along exactly the same paths until it's the
original again. It surges on each pulse of the music and creeps in between.

| Control | What it does |
|---|---|
| Melt distance | How far the image travels at full melt. |
| Swirl size, Turbulence, Pattern | The shape of the streams, and which directions they run. |
| Drip downward | Pulls the melt toward the ground. |
| Smudge | 0 is a clean liquid warp, 1 is long painted streaks. |
| Out-and-back trips per loop | 1 melts over the first half of the loop and returns over the second. |
| Pulses from | The kick in the loaded track, any hit in the track, or the beat grid. |
| Slow drift between pulses | 0 freezes between pulses, 1 is steady speed with no pulsing. |
| Pulse sharpness | How abruptly each surge lands. |

It always returns to the untouched image at the end of each trip, so loops stay seamless even
when real kicks set the pace. With no track loaded it pulses on the beat grid. Exports follow the
part of the track starting at *Bar 1 at*.

### Horizon visuals

Eight meridian generators are built around a line across the exact middle of the frame, so the
line through the logo carries on to both edges. Each has a preset of the same name.

| Generator | What happens around the line |
|---|---|
| **Sun & land** | The sun rises through the line and sets behind rolling land. Sky and land change color with its height. |
| **Sea & sky** | Cloud banks over open water. The sea is a rippling mirror of the sky, with a glitter path under the sun. |
| **Horizon crossing** | Streaks fall and rise through the line and change color as they pass it. Crossings land on the beat and spark the line. |
| **Strata** | Bands of color leave the line and travel outward, one set of colors above and another below. |
| **Horizon weave** | Ribbons cross over and under the line, changing color and flashing where they cross. |
| **Day & night** | A vertical line sweeps across. Wherever it passes, sky and ground trade colors. |
| **Mountain lake** | Peaks stand on the line and mirror in the water while the sky moves through its colors. |
| **Storm line** | Lightning hits the horizon on the beat, and each bolt changes color where it meets the water. |

All eight share **Line brightness**, **Line thickness**, **Line glow** and **Line pulse on beat**. The
palette goes dark to light, and the lightest color becomes the line.

To put your logo exactly on the line, set the logo layer's **Position by** to *Its horizontal line*
and leave Position Y at 0. The app finds the line in the artwork and holds it there at any size,
even while the logo pulses. New meridian logos start this way. *Slow drift* moves the logo off the
line, so use *Pulse on beat*, *Breathe per bar* or none with these.

### Keeping the logo readable: *Around the logo*

Select a logo/text layer and click **Make room for this logo**. Every layer underneath gets the
*Around the logo* effect, and its content then moves around wherever the logo is, even when the
logo is animated or moved:

| Control | What it does |
|---|---|
| Bend around logo | Pushes the content out and around the letters, like water around a rock. |
| Ripples | Rings flowing outward from the logo, a whole number of times per loop. |
| Darken / Soften behind logo | A calm, darker, softer pool right behind the letters. |
| Breathe on beat | The bend swells on each beat. |
| Rim light | A glow traced around the logo's shape. |
| Reach | How far the effect spreads. |

The app works out the logo's shape from the actual letters every frame, so the halo hugs the
word rather than a box.

### Style packs and presets

The **Style pack** sets the starting look for anything you add:

| | meridian | The TECHOMA |
|---|---|---|
| Palettes | moss, bloom, tide, golden hour, erosion, winter, migration dusk, fern, redwood, lavender field, wildflower, autumn maple, sakura, glacier, coral reef, desert bloom, storm front, monsoon green, first light, sun and land, sea and sky, solstice, blue hour, low tide | white on black, steel, ice, red laser, graphite, concrete, carbon, smoke, asphalt, chrome, night trail, **sandstone tacoma**, cement tacoma, magnetic gray tacoma |
| New generator | Flow field, in the pack palette | Tunnel, white on black |
| New logo/text layer | White meridian logo, breathing | "THE TECHOMA" in Paladins, pulsing |

The pack is also the first part of export file names. **Use pack colors** points every generator
and Palette effect at the pack's main palette.

**Presets** are complete looks: the layers plus global effects. Tempo, audio and export settings are
not part of a preset. There are 30 built-in presets:
- meridian (19): bloom, flow, tide, migration, erosion, aurora, canopy, fireflies, petals, rainfall, melt,
  and the [horizon set](#horizon-visuals): sun and land, sea and sky, horizon crossing, strata, horizon weave,
  day and night, mountain lake, storm line.
- TECHOMA (11): grid, tunnel, lasers, scan, waveform, trail map, tracks, ridgelines, light bar,
  dust storm, compass.

Most of them already make room around the logo.

The Tacoma palettes are based on Toyota's paint colors: **Sandstone** (paint code 4V6, also sold
as Quicksand), Cement and Magnetic Gray. Toyota publishes no exact color values, so these are
close approximations of the paint.

| Button | What it does |
|---|---|
| Load | Swaps in the preset's layers. Undo works. |
| Save as… | Saves your current layers as a new preset. |
| Duplicate | Copies a preset so you can edit it. |
| Delete | Removes one of your own presets. |

Your presets are saved in `presets/` and marked *(mine)*. The preset name becomes the project name,
which goes into file names.

### Previewing with music

**Audio → Choose…** loads an MP3, WAV, AIFF, M4A or FLAC. It plays while the preview plays, and the
visuals follow the track: beat 1 of the loop lands on **Bar 1 at**. Set that to a downbeat, like the
drop. You can type the time in, or pause right on the downbeat and click **Set to now**. Make sure
the project BPM matches the track.

The visuals are locked to the music's exact timing, so they never drift however long the track
plays. Pausing or scrubbing the preview moves the track with it.

- **Detect BPM + beat** measures the track's tempo and puts bar 1 on a beat. Dance music has 4
  beats per bar and the detector can't always tell which one is "1". If the visuals' bar 1 lands
  on the wrong beat, use **◀ 1 beat / 1 beat ▶**, or pause on the drop and click **Set to now**.
- The **meters** show what the visuals can react to right now: Kick, Mid, High, Loud and Hits.
- The volume slider only affects the preview.

### Making things move: ∿ modulators

Every number slider has a small **∿** button. Click it to make that value move by itself. It
swings away from where the slider sits, up or down by the *depth*.

| Driven by | Behavior | Use for |
|---|---|---|
| Every beat / 2 beats / bar / 2 bars / 4 bars / once per loop | Pick a shape: smooth wave, triangle, ramp, hit + fade, on/off or random steps. *Times per step* speeds it up. Always lands back where it started, so loops stay seamless. | VJ loops |
| Audio: kick / bass, mids, highs, loudness, hits | Follows the track loaded under the preview. | Instagram, with the audio included |

Some examples:
- Logo size on *kick*.
- Glow intensity on *hits*.
- Tunnel travel on *bar* (a ramp).
- Kaleidoscope zoom as a smooth wave *once per loop*.
- Hue shift on *highs*.

A lit ∿ shows the value is moving, and hovering it says how.

Audio-driven motion follows the music, so a loop that uses it won't repeat exactly. Use it for
Instagram exports with audio, and tempo sources for VJ loops. When exporting, frame 1 lines up
with *Bar 1 at* in the track, the same point the included audio starts from.

Example projects are in `projects/`. Use **File → Open** to load `meridian_bloom.json` or `techoma_grid.json`.

---

## Exporting

**Export…** lets you tick one or more formats and choose a folder. The default folder is `exports/`.
Rendering runs in a separate process, so the app stays usable, and **Cancel** removes half-written files.

- Always 30 fps, H.264 (high quality, CRF 16), BT.709 color, keyframe every second.
- Formats:
  - 1920x1080
  - 3840x2160
  - 1080x1920 (Reels)
  - 1080x1350 (4:5)
  - 1080x1080
- File names: `pack_name_BPMbpm_BARSbars_WxH.mp4`, e.g. `meridian_bloom_124bpm_8bars_1920x1080.mp4`.
- **Include audio** (for Instagram) adds the track from *Bar 1 at*, cut to exactly the loop length
  (AAC 320k). Leave it off for VJ loops.
- With *Trails* on, the exporter quietly renders the end of the loop first so trails are already
  flowing at frame 1, and the loop doesn't visibly reset.

Footage is always rendered from your **original** files at full quality, never from the preview copies.

You can also export from Terminal:
```bash
.venv/bin/python -m visuals.export projects/techoma_grid.json --formats 1080p reels
```

---

## How the tempo sync works

A loop of N bars at a given BPM lasts `N × 4 × 60 / BPM` seconds. At 30 fps that's rarely a whole
number of frames: 8 bars at 124 BPM is 464.5 frames. The app rounds to the nearest frame (465), then
times every beat-driven animation to that rounded length. The result:

- **The loop is seamless.** Frame 465 would be identical to frame 0, so the video wraps with no jump.
  (The last frame deliberately *isn't* a copy of the first, because a duplicated frame would stutter
  on every repeat.)
- **The file's real tempo is a hair off.** For this example it is 123.87 BPM, under 0.2%, and the
  project panel shows the exact figure.

  Tell the VJ team to set the clip to **BPM sync** in Resolume (or "beat snap" / "tempo sync" in
  other software) with the beat count = bars × 4. Their software then stretches the clip to the live
  tempo and the rounding disappears. Some tempos land exactly: 120, 144 and 150 BPM give whole-frame
  bars.

---

## A few graphics concepts, plainly

- **Shader**: a tiny program the graphics card runs once for *every pixel* of every frame, all in
  parallel. Generators and effects are shaders, in the `.frag` files under `visuals/shaders/`.
- **Render target**: an off-screen image on the GPU that a shader draws into. Each layer gets one;
  effects read one and write another; then layers are stacked ("composited").
- **Why loops are seamless**: every generator moves using `u_phase` (0→1 over the loop) times a
  *whole number*, or using beats. For organic noise there's a special noise function whose time axis
  wraps around exactly once per loop, so the texture morphs and lands back where it began.
- **Proxy**: phone video stores only occasional complete frames and the rest as differences, so
  jumping around in it (reverse, slow-mo, crossfades) is slow. On import the app quietly makes a small
  copy where every frame is complete, used only for the preview. These live in `cache/` and are safe
  to delete.
- **Preview vs export**: blur, glow and logo sizes are defined as a percentage of the frame, not in
  pixels, so the 640px preview matches the 4K render.
- **Palettes from photos**: the app shrinks the photo, groups similar pixels (k-means clustering in
  OKLab, a color space where distance matches how different colors look), and keeps the 5 biggest,
  most distinct groups. It always includes a real dark and a real light so generators get proper
  shadows and highlights. The same photo always gives the same palette.
- **Feedback / trails**: each frame blends in a faded copy of the previous output, which is the
  only effect that remembers earlier frames.
- **Audio analysis**: the track is split into frequency bands 120 times a second (an FFT, which
  measures how much energy sits at each pitch). Bass is 30–150 Hz, mids 150–2000 Hz and highs
  2–12 kHz. Each is scaled to that track's own loud and quiet parts, then smoothed like a VU
  meter: an instant rise and a quick fall. "Hits" measures how suddenly new sound appears. Tempo
  comes from how strongly that hit signal repeats at each candidate beat length. Results are
  cached in `cache/analysis/`.

## Adding your own generator

Drop a `.frag` file into `visuals/shaders/generators/`. The header comments become panel controls:

```glsl
// @name My pattern
// @pack meridian
// @param cycles int 1 1 4 "Cycles per loop"
// @param size float 0.5 0 2 "Size"
// @param tint color #ffffff "Color"
uniform float p_cycles, p_size;
uniform vec3 p_tint;

vec3 image() {
    vec2 p = centered();                       // shorter side spans -1..1
    float wave = sin(length(p) * 10.0 - loop_angle(p_cycles));
    return p_tint * (1.0 - smoothstep(0.0, p_size, abs(wave))) * (0.5 + 0.5 * beat_pulse(6.0));
}
```

Helpers available to every generator and effect: `u_phase`, `u_beat`, `beat_phase()`,
`bar_phase()`, `beat_pulse(decay)`, `loop_angle(cycles)`, `loop_noise()`, `loop_fbm()`,
`ramp3()`, `rot2()`, `hue_rotate()` and `hash31()`. See `visuals/shaders/core/header.glsl` and
`common.glsl` for all of them.

List color params dark to light (shadow, mid, highlight), so pack and image palettes map onto them
sensibly; a single color param gets the palette's lightest color. Restart the app to pick up new
files.

---

## Project layout

```
launch                     one-command launcher
visuals/
  timing.py                BPM / bars -> frames
  params.py, schema.py     every control is declared once here; the panel is built from it
  project.py               project JSON, defaults, presets, export file names
  packs.py, palette.py     style packs + palettes, color extraction from photos
  audio.py                 track decoding, playback, and the music-locked preview clock
  analysis.py              kick/mid/high/loudness/hits + tempo detection (numpy)
  mods.py                  ∿ modulators: tempo and audio-driven movement
  media.py, feeds.py       clip probing, proxies, frame access, loop-seam math
  raster.py                logo / SVG / text -> pixels at exact output size
  render/engine.py         the GPU renderer (shared by preview and export)
  export.py                renderer -> ffmpeg -> .mp4 (separate process / CLI)
  shaders/                 GLSL: core passes, effects, generators
  ui/                      PySide6 window, panel widgets, export dialog
  presets/                 built-in presets
presets/                   your saved presets
projects/                  saved projects (.json)
exports/  cache/           output videos, preview proxies (both git-ignored)
tests/                     .venv/bin/python -m unittest discover tests
```

## Known limits

- **iPhone HDR clips look flat or washed out.** This ffmpeg build can't convert HDR to normal color
  properly; the panel flags HDR clips. Workarounds:
  - Use the Color effect (more contrast and saturation).
  - Turn off *Settings → Camera → Record Video → HDR Video* for clips meant for visuals.
- **ProRes, HAP, alpha exports, the club handoff folder and custom sizes** come in Phase 4.
  HAP also needs a different ffmpeg build.
- Trails in the preview restart when you scrub; exports are always exact.

## Machine notes

Tested on this 2018 MacBook Pro. Rendering runs on the Radeon Pro 555X through OpenGL 4.1 (Apple
deprecated OpenGL but still ships it; 4.1 is the ceiling and is all this needs).

Measured render speeds (before encoding):

| Content | 1080p | 4K |
|---|---|---|
| Tunnel + glow | ~120 fps | ~36 fps |
| Flow field + glow (heaviest) | ~21 fps | ~6 fps |

A 16-bar 4K Flow field loop takes about 2.5 minutes. Footage adds a one-time preparation step
per export.
