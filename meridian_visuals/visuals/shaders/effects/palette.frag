// Gradient map: brightness picks a color from the 5-color palette.
uniform vec3 pal[5];
uniform float amount, spread, offset, cycles;
vec3 gradient(float t) {
    float x = clamp(t, 0.0, 1.0) * 4.0;
    int i = int(min(floor(x), 3.0));
    return mix(pal[i], pal[i + 1], smoothstep(0.0, 1.0, x - float(i)));
}
void main() {
    vec4 c = texture(tex, uv);
    if (c.a <= 0.0) { frag = vec4(0.0); return; }
    vec3 rgb = c.rgb / c.a;
    float t = (clamp(luma(rgb), 0.0, 1.0) - 0.5) * spread + 0.5;
    t += offset + u_phase * floor(cycles + 0.5);
    t = 1.0 - abs(1.0 - mod(t, 2.0));            // bounce back and forth through the palette
    frag = vec4(mix(rgb, gradient(t), amount) * c.a, c.a);
}
