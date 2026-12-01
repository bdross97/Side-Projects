// Warp the image with flowing noise (heat haze, water, melting).
uniform float amount, scale, cycles, pulse;
void main() {
    float P = max(1.0, floor(cycles + 0.5));
    vec2 p = centered() * scale;
    vec2 d = vec2(loop_noise(vec3(p, u_phase * P), P),
                  loop_noise(vec3(p + vec2(31.7, 11.3), u_phase * P), P));
    float amt = amount * 0.01 * (1.0 + pulse * 2.0 * beat_pulse(6.0));
    vec2 off = d * amt * vec2(u_resolution.y / u_resolution.x, 1.0);
    frag = texture(tex, mirror_uv(uv + off));
}
