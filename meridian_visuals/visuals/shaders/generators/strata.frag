// @name Strata
// @pack meridian
// Bands of color leave the line and travel outward, one set of colors above it and another below, like sky over layered ground.
// @param density float 5 1 16 "Bands"
// @param cycles int 2 1 8 "Bands passing per loop"
// @param wobble float 0.45 0 1 "Wobble"
// @param edge float 0.45 0 1 "Band edge"
// @param calm float 0.75 0 1 "Darken near the line"
// @param seed int 1 1 40 "Pattern"
// @param line float 0.85 0 1 "Line brightness"
// @param line_width float 0.3 0 1 "Line thickness"
// @param glow float 0.45 0 1 "Line glow"
// @param pulse float 0.4 0 1 "Line pulse on beat"
// @param color_a color #0e0a1f "Deep ground"
// @param color_b color #3a1c3a "Ground"
// @param color_c color #c8482e "Low sky"
// @param color_d color #f6a64a "High sky"
// @param color_e color #fff0cf "Line"
uniform float p_density, p_cycles, p_wobble, p_edge, p_calm, p_seed;
uniform float p_line, p_line_width, p_glow, p_pulse;
uniform vec3 p_color_a, p_color_b, p_color_c, p_color_d, p_color_e;

vec3 image() {
    vec2 p = centered();
    float above = step(0.0, p.y);
    float v = abs(p.y);
    float P = max(1.0, floor(p_cycles + 0.5));
    float n = loop_fbm(vec2(p.x * 1.1 + p_seed * 3.7, v * 1.2 + above * 9.0), 1.0, 3);
    float bend = v + n * p_wobble * 0.5 * smoothstep(0.0, 0.5, v);
    float b = bend * floor(p_density + 0.5) - u_phase * P;
    float f = fract(b);
    float idx = floor(b);
    // Colors repeat every P bands, so the bands leaving match those arriving.
    float t = mod(idx, P) / P;
    float wave = 0.5 + 0.5 * cos(TAU * t + above * 1.3);
    float hard = smoothstep(0.0, 0.02 + (1.0 - p_edge) * 0.5, f) * smoothstep(1.0, 1.0 - 0.02 - (1.0 - p_edge) * 0.5, f);
    vec3 band = above > 0.5 ? mix(p_color_c, p_color_d, wave) * 0.82 : mix(p_color_a * 1.6, p_color_b * 1.6, wave);
    vec3 col = mix(band * 0.55, band, hard);
    col = mix(col, mix(p_color_a, band, 0.2), (1.0 - smoothstep(0.0, 0.42, v)) * p_calm);
    col *= 1.0 + 0.25 * beat_pulse(5.0) * exp(-v * 1.5);
    return horizon_line(col, p.y, p_color_e, p_line, p_line_width, p_glow, p_pulse);
}
