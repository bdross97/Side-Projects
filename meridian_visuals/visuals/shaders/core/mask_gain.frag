#version 330
// Scale a blurred mask so its strongest point reaches 1 (thin lettering
// still makes a solid halo).
in vec2 uv;
out vec4 frag;
uniform sampler2D tex;
uniform float gain;
void main() { frag = vec4(clamp(texture(tex, uv).a * gain, 0.0, 1.0)); }
