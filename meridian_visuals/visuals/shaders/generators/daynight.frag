// @name Day & night
// @pack meridian
// A second line sweeps across the frame. Wherever it passes, sky and ground trade colors, day for night.
// @param sweeps int 2 1 8 "Round trips per loop"
// @param softness float 0.1 0.01 0.5 "Sweep softness"
// @param edge float 0.7 0 1 "Sweep line brightness"
// @param detail float 0.55 0 1 "Clouds and ground"
// @param cycles int 1 1 4 "Detail changes per loop"
// @param line float 0.85 0 1 "Line brightness"
// @param line_width float 0.3 0 1 "Line thickness"
// @param glow float 0.45 0 1 "Line glow"
// @param pulse float 0.4 0 1 "Line pulse on beat"
// @param color_a color #070c1e "Night"
// @param color_b color #1c2a5a "Night land"
// @param color_c color #d0632a "Day land"
// @param color_d color #f5b461 "Day sky"
// @param color_e color #fff1cf "Lines"
uniform float p_sweeps, p_softness, p_edge, p_detail, p_cycles;
uniform float p_line, p_line_width, p_glow, p_pulse;
uniform vec3 p_color_a, p_color_b, p_color_c, p_color_d, p_color_e;

vec3 scene(vec2 p, float n, float night) {
    float y = abs(p.y);
    float shade = 1.0 + (n - 0.1) * p_detail * 1.3;
    vec3 day_up = mix(p_color_d, p_color_c, 0.35 + 0.4 * y) * 0.8;
    vec3 night_up = mix(p_color_b, p_color_a, smoothstep(0.0, 0.8, y));
    vec3 day_down = mix(p_color_c, p_color_b, smoothstep(0.0, 0.9, y));
    vec3 night_down = mix(p_color_d * 0.55, p_color_c * 0.4, smoothstep(0.0, 0.7, y));
    vec3 up = mix(day_up, night_up, night);
    vec3 down = mix(day_down, night_down, night);
    return (p.y >= 0.0 ? up : down) * shade;
}

vec3 image() {
    vec2 p = centered();
    float above = step(0.0, p.y);
    float n = loop_fbm(vec2(p.x * 1.2, abs(p.y) * 5.0 + above * 11.0), max(1.0, floor(p_cycles + 0.5)), 4);
    float fronts = 2.0 * max(1.0, floor(p_sweeps + 0.5));
    float w = u_phase * fronts - uv.x + 0.5;
    // A triangle wave: the sweep line sits wherever it crosses 0.5, and
    // each pass flips the side it arrives on between day and night.
    float tri = abs(fract(w * 0.5) * 2.0 - 1.0);
    float night = smoothstep(0.5 - p_softness, 0.5 + p_softness, tri);
    vec3 col = scene(p, n, night);
    float aspect = u_resolution.x / min(u_resolution.x, u_resolution.y) * 2.0;
    float dist = abs(tri - 0.5) * aspect;
    col += p_color_e * p_edge * exp(-dist / 0.012) * (1.0 - 0.6 * exp(-abs(p.y) / 0.4));
    col += p_color_e * p_edge * 0.22 * exp(-dist / 0.14);
    return horizon_line(col, p.y, p_color_e, p_line, p_line_width, p_glow, p_pulse);
}
