// @name Mountain lake
// @pack meridian
// Dark peaks stand on the line and mirror in still water, while the sky behind them moves through its colors.
// @param peaks float 0.6 0.2 1 "Peak height"
// @param range float 1.3 0.5 5 "Ruggedness"
// @param seed int 7 1 40 "Mountains"
// @param cycles int 1 1 4 "Sky changes per loop"
// @param ripple float 0.4 0 1 "Water ripple"
// @param ripples int 3 1 8 "Ripple cycles per loop"
// @param sweep float 0.5 0 1 "Light across the peaks"
// @param line float 0.85 0 1 "Line brightness"
// @param line_width float 0.3 0 1 "Line thickness"
// @param glow float 0.45 0 1 "Line glow"
// @param pulse float 0.4 0 1 "Line pulse on beat"
// @param color_a color #0e0a1f "Night and peaks"
// @param color_b color #3a1c3a "Near peaks"
// @param color_c color #c8482e "Sky low"
// @param color_d color #f6a64a "Sky high"
// @param color_e color #fff0cf "Line"
uniform float p_peaks, p_range, p_seed, p_cycles, p_ripple, p_ripples, p_sweep;
uniform float p_line, p_line_width, p_glow, p_pulse;
uniform vec3 p_color_a, p_color_b, p_color_c, p_color_d, p_color_e;

float ridge(float x, float offs) {
    float h = 0.0, a = 0.5, f = p_range;
    for (int i = 0; i < 5; i++) {
        h += a * (1.0 - abs(loop_noise(vec3(x * f + offs, offs * 2.0 + p_seed * 3.3, float(i)), 8.0)));
        f *= 2.05; a *= 0.5;
    }
    // The noise hovers near 1, so keep only what stands above its usual level.
    return max(0.0, (h - 0.68) * 3.4);
}

vec3 land_and_sky(vec2 p) {
    float y = max(p.y, 0.0);
    float a = loop_angle(p_cycles);
    float warm = 0.5 + 0.5 * sin(a);
    vec3 low = mix(p_color_c, p_color_d, warm);
    vec3 high = mix(p_color_a * 1.4, mix(p_color_b, p_color_c, warm), 0.5 + 0.4 * cos(a));
    vec3 col = mix(low, high, smoothstep(0.0, 0.85, y));
    // Far range, then near range. Both reach down to the line.
    float far = ridge(p.x, 0.0) * p_peaks * 0.82;
    float near = ridge(p.x * 0.7, 40.0) * p_peaks * 0.5;
    float beam = exp(-pow((p.x - sin(loop_angle(1.0)) * half_frame().x) / 0.45, 2.0)) * p_sweep;
    col = mix(col, mix(p_color_b * 1.15, low, 0.3 + beam * 0.5), smoothstep(0.004, -0.004, y - far));
    col = mix(col, p_color_a * (1.0 + beam * 0.8) + p_color_b * 0.25, smoothstep(0.004, -0.004, y - near));
    return col;
}

vec3 image() {
    vec2 p = centered();
    vec3 col;
    if (p.y >= 0.0) {
        col = land_and_sky(p);
    } else {
        float depth = -p.y;
        float P = max(1.0, floor(p_ripples + 0.5));
        float n = loop_noise(vec3(p.x * 2.0, 1.4 / (depth + 0.1), u_phase * P), P);
        float amp = p_ripple * (0.012 + depth * 0.14);
        col = land_and_sky(vec2(p.x + n * amp, depth + n * amp * 0.6));
        col = mix(col, p_color_a, 0.25 + 0.4 * smoothstep(0.0, 0.9, depth));
    }
    return horizon_line(col, p.y, p_color_e, p_line, p_line_width, p_glow, p_pulse);
}
