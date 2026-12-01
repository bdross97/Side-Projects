// @name Canopy light
// @pack meridian
// Sunlight dappling through swaying leaves, with soft light shafts.
// @param scale float 1.6 0.5 6 "Leaf size"
// @param sway float 0.35 0 1 "Sway"
// @param cycles int 1 1 4 "Sways per loop"
// @param sun float 1.0 0 2 "Sunlight"
// @param rays float 0.4 0 1 "Light shafts"
// @param color_a color #07150c "Shade"
// @param color_b color #2f6b3a "Leaves"
// @param color_c color #f6e7b0 "Sun"
uniform float p_scale, p_sway, p_cycles, p_sun, p_rays;
uniform vec3 p_color_a, p_color_b, p_color_c;

vec3 image() {
    vec2 p = centered();
    float a = loop_angle(p_cycles);
    vec2 sw = vec2(sin(a + p.y * 1.3), cos(a + p.x * 0.9)) * p_sway * 0.12;
    float n = loop_fbm((p + sw) * p_scale, p_cycles, 5);
    float leaves = smoothstep(-0.3, 0.25, n);
    float n2 = loop_fbm((p + sw * 1.6) * p_scale * 1.6 + 7.0, p_cycles, 2);
    float spots = smoothstep(0.05, 0.45, -n2) * (1.0 - leaves * 0.8);
    vec3 col = mix(p_color_a, p_color_b, leaves * (0.75 + 0.25 * n2));
    float flicker = 0.75 + 0.25 * sin(loop_angle(p_cycles * 2.0) + p.x * 3.0 + p.y * 2.0);
    col += p_color_c * ((1.0 - leaves) * 0.45 + spots * 0.8) * p_sun * flicker;
    vec2 d = normalize(vec2(0.45, -1.0));
    float s = dot(p, vec2(-d.y, d.x));
    float wob = loop_noise(vec3(s * 2.0, 0.0, u_phase * 2.0), 2.0);
    float shaft = pow(0.5 + 0.5 * sin(s * 9.0 + wob * 3.0), 6.0) * smoothstep(1.4, -0.6, p.y);
    return col + p_color_c * shaft * p_rays * 0.35;
}
