// @name Aurora
// @pack meridian
// Curtains of northern lights rippling over a starry sky.
// @param bands int 3 1 6 "Curtains"
// @param height float 0.5 0 1 "Curtain height"
// @param flow int 1 1 4 "Ripples per loop"
// @param shimmer float 0.5 0 1 "Shimmer"
// @param stars float 0.5 0 1 "Stars"
// @param color_a color #050a18 "Night sky"
// @param color_b color #2bd18f "Aurora"
// @param color_c color #c56cf0 "Aurora tops"
uniform float p_bands, p_height, p_flow, p_shimmer, p_stars;
uniform vec3 p_color_a, p_color_b, p_color_c;

vec3 image() {
    vec2 p = centered();
    vec3 col = mix(p_color_a * 1.6, p_color_a * 0.6, smoothstep(-1.0, 1.0, p.y));
    vec2 g = floor(uv * vec2(u_resolution.x / u_resolution.y, 1.0) * 220.0);
    float star = step(0.995, hash31(vec3(g, 1.0)));
    col += star * p_stars * (0.5 + 0.5 * sin(hash31(vec3(g, 2.0)) * TAU + loop_angle(2.0)));
    float P = max(1.0, floor(p_flow + 0.5));
    float N = floor(p_bands + 0.5);
    for (int i = 0; i < 6; i++) {
        float fi = float(i);
        if (fi >= N) break;
        float x = p.x * 0.8 + fi * 1.7;
        float wave = loop_noise(vec3(x * 1.1, fi * 3.1, u_phase * P), P) * 0.35
                   + sin(x * 2.0 + loop_angle(P) + fi) * 0.08;
        float base = -0.15 + fi * 0.16 + wave;
        float h = p.y - base;
        float curtain = smoothstep(0.0, 0.04, h) * exp(-max(h, 0.0) / (0.2 + p_height * 0.6));
        float rays = 0.55 + 0.45 * loop_noise(vec3(x * 9.0, fi, u_phase * P * 2.0), P * 2.0);
        curtain *= mix(1.0, rays, p_shimmer);
        col += mix(p_color_b, p_color_c, smoothstep(0.0, 0.6, h)) * curtain * 0.7;
    }
    return col;
}
