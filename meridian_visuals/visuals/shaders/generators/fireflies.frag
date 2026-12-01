// @name Fireflies
// @pack meridian
// Glowing fireflies wandering over a dusk meadow, blinking with the beat.
// @param density float 6 2 18 "Density"
// @param wander float 0.6 0 1 "Wander"
// @param blink float 0.6 0 1 "Blink on beat"
// @param glow float 1.0 0.3 3 "Glow size"
// @param horizon float -0.45 -1 0.5 "Meadow height"
// @param color_a color #0b0f1e "Dusk"
// @param color_b color #14261a "Meadow"
// @param color_c color #f6ff9e "Fireflies"
uniform float p_density, p_wander, p_blink, p_glow, p_horizon;
uniform vec3 p_color_a, p_color_b, p_color_c;

vec3 image() {
    vec2 p = centered();
    vec3 col = mix(p_color_a * 1.8, p_color_a, smoothstep(p_horizon, 1.0, p.y));
    float ground = smoothstep(p_horizon + 0.02, p_horizon - 0.02,
                              p.y + 0.03 * sin(p.x * 7.0) + 0.02 * sin(p.x * 23.0));
    col = mix(col, p_color_b, ground);
    vec2 g = p * p_density * 0.5;
    vec2 cell = floor(g);
    float light = 0.0;
    for (int j = -1; j <= 1; j++)
    for (int i = -1; i <= 1; i++) {
        vec2 id = cell + vec2(i, j);
        float h = hash31(vec3(id, 1.0));
        if (h > 0.5) continue;
        float k1 = floor(hash31(vec3(id, 2.0)) * 2.0) + 1.0;
        float k2 = floor(hash31(vec3(id, 3.0)) * 2.0) + 1.0;
        vec2 path = vec2(sin(loop_angle(k1) + h * TAU), cos(loop_angle(k2) + h * 17.0)) * 0.45 * p_wander;
        vec2 pos = id + 0.5 + path;
        float r = 0.08 * p_glow;
        float d2 = dot(g - pos, g - pos);
        float on = step(0.4, hash31(vec3(id, floor(u_beat))));
        float bright = mix(0.8, (0.25 + on * beat_pulse(2.5)) * 1.4, p_blink);
        light += (exp(-d2 / (r * r)) + 0.25 * exp(-d2 / (r * r * 16.0))) * bright;
    }
    return col + p_color_c * light;
}
