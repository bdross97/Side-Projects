// @name Sea & sky
// @pack meridian
// Slow cloud banks over open water. The sea is a rippling mirror of the sky, in its own color.
// @param cycles int 1 1 4 "Cloud changes per loop"
// @param clouds float 0.6 0 1 "Clouds"
// @param swell float 0.5 0 1 "Sea swell"
// @param waves int 3 1 8 "Wave cycles per loop"
// @param glitter float 0.6 0 1 "Glitter path"
// @param sun_drift float 0.5 0 1 "Sun drift"
// @param line float 0.85 0 1 "Line brightness"
// @param line_width float 0.3 0 1 "Line thickness"
// @param glow float 0.45 0 1 "Line glow"
// @param pulse float 0.4 0 1 "Line pulse on beat"
// @param color_a color #04101f "Deep sky"
// @param color_b color #0b3a5a "Deep sea"
// @param color_c color #1f7f9c "Horizon"
// @param color_d color #86cfe0 "Clouds"
// @param color_e color #f3fbff "Sun and line"
uniform float p_cycles, p_clouds, p_swell, p_waves, p_glitter, p_sun_drift;
uniform float p_line, p_line_width, p_glow, p_pulse;
uniform vec3 p_color_a, p_color_b, p_color_c, p_color_d, p_color_e;

vec2 sun_at() {
    return vec2(sin(loop_angle(1.0)) * p_sun_drift * 0.8 * half_frame().x, 0.48 + 0.08 * cos(loop_angle(1.0)));
}

vec3 sky(vec2 p, float disc) {
    float y = max(p.y, 0.0);
    vec3 col = mix(p_color_c * 0.8, p_color_a, smoothstep(0.0, 0.85, y));
    float n = loop_fbm(vec2(p.x * 0.9, y * 4.5 + 3.0), max(1.0, floor(p_cycles + 0.5)), 4);
    float cloud = smoothstep(0.02, 0.5, n) * p_clouds * smoothstep(0.02, 0.2, y);
    col = mix(col, p_color_d * (0.55 + 0.6 * y), cloud * 0.8);
    float d = length(p - sun_at());
    col += p_color_e * exp(-d / 0.32) * 0.28;
    col = mix(col, p_color_e, disc * (1.0 - smoothstep(0.075, 0.085, d)) * (1.0 - cloud * 0.5));
    return col;
}

vec3 image() {
    vec2 p = centered();
    vec3 col;
    if (p.y >= 0.0) {
        col = sky(p, 1.0);
    } else {
        float depth = -p.y;
        float P = max(1.0, floor(p_waves + 0.5));
        // Waves bunch up toward the horizon, like looking across water.
        vec2 w = vec2(p.x * (1.5 + 0.6 / (depth + 0.25)), 1.2 / (depth + 0.12));
        float n = loop_noise(vec3(w, u_phase * P), P);
        float n2 = loop_noise(vec3(w * 2.3 + 7.0, u_phase * P * 2.0), P * 2.0);
        float amp = p_swell * (0.03 + depth * 0.32);
        vec3 mirror = sky(vec2(p.x + n * amp, depth + (n + n2 * 0.5) * amp * 0.7), 0.0);
        col = mix(mirror, p_color_b, 0.35 + 0.4 * smoothstep(0.0, 0.9, depth));
        vec2 s = sun_at();
        float path = exp(-abs(p.x - s.x) / (0.07 + depth * 0.32));
        // Fine horizontal dashes of light, tighter toward the horizon.
        float dash = loop_noise(vec3(p.x * (2.5 + 1.2 / (depth + 0.1)), depth * 34.0 + 3.0 / (depth + 0.14), u_phase * P * 2.0), P * 2.0);
        col += p_color_e * smoothstep(0.12, 0.42, dash) * path * p_glitter * 1.3;
    }
    return horizon_line(col, p.y, p_color_e, p_line, p_line_width, p_glow, p_pulse);
}
