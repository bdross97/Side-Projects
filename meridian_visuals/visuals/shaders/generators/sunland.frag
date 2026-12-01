// @name Sun & land
// @pack meridian
// A sun rises through the horizon and sets again behind rolling land. The sky and the land change color with its height.
// @param days int 1 1 4 "Sunrises per loop"
// @param arc float 0.6 0 1 "Sun arc width"
// @param sun float 0.22 0.06 0.5 "Sun size"
// @param height float 0.65 0.2 1 "Sun height"
// @param ridges int 4 1 6 "Land layers"
// @param roll float 0.5 0 1 "Land roll"
// @param drift int 1 0 4 "Land drift per loop"
// @param line float 0.85 0 1 "Line brightness"
// @param line_width float 0.3 0 1 "Line thickness"
// @param glow float 0.45 0 1 "Line glow"
// @param pulse float 0.4 0 1 "Line pulse on beat"
// @param color_a color #0e0a1f "Night"
// @param color_b color #3a1c3a "Land"
// @param color_c color #c8482e "Dusk"
// @param color_d color #f6a64a "Sun"
// @param color_e color #fff0cf "Line"
uniform float p_days, p_arc, p_sun, p_height, p_ridges, p_roll, p_drift;
uniform float p_line, p_line_width, p_glow, p_pulse;
uniform vec3 p_color_a, p_color_b, p_color_c, p_color_d, p_color_e;

vec3 image() {
    vec2 p = centered();
    vec2 half_f = half_frame();
    float a = loop_angle(p_days) - PI * 0.5;
    float elev = sin(a);
    vec2 sun = vec2(-cos(a) * p_arc * half_f.x * 0.75, elev * p_height);
    float dawn = exp(-elev * elev * 4.0);
    float day = smoothstep(-0.25, 0.5, elev);

    vec3 zenith = mix(p_color_a, mix(p_color_c, p_color_d, 0.25) * 0.75, day);
    vec3 low = mix(p_color_b * 1.1, mix(p_color_c, p_color_d, day * 0.45), max(dawn, day * 0.7));
    vec3 col = mix(low, zenith, smoothstep(0.0, 0.9, p.y));

    float d = length(p - sun);
    float high = smoothstep(-0.05, 0.6, sun.y);
    vec3 disc = mix(p_color_c * 1.25, mix(p_color_d, p_color_e, 0.5), high);
    col += mix(p_color_c, p_color_d, high) * exp(-d / (p_sun * 1.4)) * 0.65;
    col = mix(col, disc, 1.0 - smoothstep(p_sun - 0.008, p_sun + 0.008, d));

    if (p.y < 0.0) {
        vec3 lit = mix(p_color_c, p_color_d, day) * max(dawn, day);
        float N = floor(p_ridges + 0.5);
        col = mix(p_color_b, lit, 0.3);
        for (int i = 0; i < 6; i++) {
            float fi = float(i);
            if (fi >= N) break;
            float t = (fi + 1.0) / N;
            float k = floor(p_drift + 0.5) * (fi + 1.0);
            float x = p.x + fi * 2.3;
            float top = -t * half_f.y * 0.82
                      + p_roll * 0.13 * (sin(x * 2.1 + loop_angle(k)) + 0.5 * sin(x * 4.7 - loop_angle(k) + fi));
            float inside = smoothstep(0.006, -0.006, p.y - top);
            vec3 body = mix(mix(p_color_b, lit, 0.3 * (1.0 - t)), p_color_a * 0.45, pow(t, 0.75));
            float rim = exp(-max(top - p.y, 0.0) / 0.018) * max(dawn, day) * (1.0 - t * 0.6);
            col = mix(col, body + lit * rim * 0.45, inside);
        }
    }
    return horizon_line(col, p.y, p_color_e, p_line, p_line_width, p_glow, p_pulse);
}
