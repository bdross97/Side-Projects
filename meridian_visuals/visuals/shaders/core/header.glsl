#version 330
// Shared header for generators and effects.
//
// LOOP RULE: anything that moves must be built from u_phase (0..1 over the
// loop) times a whole number, or from u_beat. Then the last frame flows
// straight back into the first.
in vec2 uv;                  // 0..1, origin bottom-left
out vec4 frag;               // premultiplied alpha
uniform sampler2D tex;       // input image (effects only)
uniform vec2 u_resolution;   // output size in pixels
uniform float u_phase;       // 0..1 through the loop
uniform float u_beats;       // beats in the loop (bars * 4)
uniform float u_beat;        // beats elapsed since loop start (fractional)
uniform float u_frame;       // frame index within the loop

#define TAU 6.28318530718
#define PI 3.14159265359
