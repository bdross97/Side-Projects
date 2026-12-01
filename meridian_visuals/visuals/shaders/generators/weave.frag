// @name Horizon weave
// @pack meridian
// Ribbons of light cross back and forth over the line, one color above it and another below, flashing where they cross.
// @param ribbons int 5 1 8 "Ribbons"
// @param cycles int 1 1 4 "Sweeps per loop"
// @param height float 0.55 0.1 1 "Ribbon height"
// @param waves float 1.6 0.5 5 "Waves across"
// @param fill float 0.5 0 1 "Fill to the line"
// @param flash float 0.4 0 1 "Flash at crossings"
// @param line float 0.85 0 1 "Line brightness"
// @param line_width float 0.3 0 1 "Line thickness"
// @param glow float 0.45 0 1 "Line glow"
// @param pulse float 0.4 0 1 "Line pulse on beat"
// @param color_a color #0e0a1f "Background"
// @param color_b color #1f7f9c "Below the line"
// @param color_c color #5a4f9a "Below, far"
// @param color_d color #f6a64a "Above the line"
// @param color_e color #fff0cf "Line"
uniform float p_ribbons, p_cycles, p_height, p_waves, p_fill, p_flash;
uniform float p_line, p_line_width, p_glow, p_pulse;
uniform vec3 p_color_a, p_color_b, p_color_c, p_color_d, p_color_e;

vec3 image() {
    vec2 p = centered();
    vec3 col = p_color_a;
    float side = smoothstep(-0.01, 0.01, p.y);
    float N = floor(p_ribbons + 0.5);
    float P = max(1.0, floor(p_cycles + 0.5));
    float crossing = 0.0;
    for (int i = 0; i < 8; i++) {
        float fi = float(i);
        if (fi >= N) break;
        float s = fi / max(1.0, N);
        float dirn = mod(fi, 2.0) < 0.5 ? 1.0 : -1.0;
        float x = p.x * p_waves * (0.8 + s * 0.8) + fi * 2.1;
        float y = p_height * (0.55 + 0.45 * sin(fi * 1.9 + 0.4))
                * (sin(x + dirn * loop_angle(P * (1.0 + mod(fi, 2.0)))) * 0.75 + sin(x * 0.53 - loop_angle(P) + fi) * 0.25);
        float d = p.y - y;
        vec3 tint = mix(mix(p_color_b, p_color_c, s), p_color_d * (0.65 + 0.5 * s), side);
        float core = exp(-abs(d) / 0.008);
        float aura = exp(-abs(d) / 0.07);
        col += tint * (core * 1.1 + aura * 0.3);
        // Color between the ribbon and the line.
        float between = step(0.0, p.y * y) * step(abs(p.y), abs(y));
        col += tint * between * p_fill * 0.16 * (0.3 + 0.7 * abs(p.y) / max(abs(y), 0.02));
        crossing += exp(-abs(y) / 0.035) * exp(-abs(p.y) / 0.03);
    }
    col += p_color_e * crossing * p_flash * 1.1;
    return horizon_line(col, p.y, p_color_e, p_line, p_line_width, p_glow, p_pulse);
}
