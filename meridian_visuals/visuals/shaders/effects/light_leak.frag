// Warm film light leaks drifting across the frame.
uniform float amount, size, cycles;
uniform vec3 color_a, color_b;
void main() {
    vec4 c = texture(tex, uv);
    vec2 p = centered();
    vec3 leak = vec3(0.0);
    for (int i = 0; i < 3; i++) {
        float fi = float(i);
        float a = loop_angle(cycles) * (fi == 1.0 ? -1.0 : 1.0) + fi * 2.1;
        vec2 ctr = vec2(cos(a) * 1.3, sin(a * 1.0 + fi) * 0.7) + vec2(fi - 1.0, 0.0) * 0.4;
        float r = size * (0.6 + 0.3 * fi);
        float g = exp(-dot(p - ctr, p - ctr) / (r * r));
        leak += mix(color_a, color_b, fi / 2.0) * g;
    }
    leak *= amount;
    vec3 rgb = c.rgb + leak * (vec3(1.0) - min(c.rgb, vec3(1.0)));   // screen
    frag = vec4(rgb, max(c.a, clamp(max(leak.r, max(leak.g, leak.b)), 0.0, 1.0)));
}
