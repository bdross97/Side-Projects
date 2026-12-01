// Shift hue, optionally cycling all the way around a whole number of times per loop.
uniform float offset, cycles;
void main() {
    vec4 c = texture(tex, uv);
    frag = vec4(hue_rotate(c.rgb, offset + 360.0 * u_phase * floor(cycles + 0.5)), c.a);
}
