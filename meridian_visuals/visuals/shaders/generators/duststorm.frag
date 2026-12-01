// @name Dust storm
// @pack techoma
// Wind-driven dust and grit streaming across, backlit.
// @param gusts int 4 2 12 "Gust length"
// @param speed int 1 1 4 "Passes per loop"
// @param density float 0.6 0 1 "Density"
// @param grit float 0.5 0 1 "Grit"
// @param backlight float 0.6 0 1.5 "Backlight"
// @param color_a color #050505 "Dark"
// @param color_b color #7d705e "Dust"
// @param color_c color #ece4d6 "Light"
uniform float p_gusts, p_speed, p_density, p_grit, p_backlight;
uniform vec3 p_color_a, p_color_b, p_color_c;

vec3 image() {
    vec2 p = centered();
    float T = floor(p_gusts + 0.5);
    float S = floor(p_speed + 0.5);
    // streaming along x: the noise repeats every T units on x, and the field
    // moves a whole number of repeats per loop, so it loops seamlessly
    float x = p.x * 1.2 - u_phase * T * S;
    float d1 = loop_noise(vec3(p.y * 2.0, 1.0, x), T);
    float d2 = loop_noise(vec3(p.y * 5.0 + d1, 4.0, x * 2.0), T * 2.0);
    float dust = smoothstep(-0.4, 0.6, d1 * 0.7 + d2 * 0.4) * p_density;
    float light = exp(-dot(p - vec2(0.6, 0.35), p - vec2(0.6, 0.35)) * 1.5) * p_backlight;
    vec3 col = mix(p_color_a, p_color_b, dust) + p_color_c * light * (0.3 + dust * 0.7);
    vec2 g = vec2(p.x * 30.0 - u_phase * 30.0 * 4.0 * S * 2.0, p.y * 60.0);
    vec2 id = floor(g);
    float h = hash31(vec3(mod(id.x, 240.0), id.y, 5.0));
    vec2 f = fract(g) - 0.5;
    float streak = step(h, 0.08 * p_grit) * (1.0 - smoothstep(0.1, 0.25, abs(f.y))) * (1.0 - abs(f.x) * 1.6);
    return col + p_color_c * max(streak, 0.0) * 0.7;
}
