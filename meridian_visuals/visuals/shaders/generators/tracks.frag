// @name Tire tracks
// @pack techoma
// Two treaded tire tracks rolling toward you through dirt.
// @param travel int 6 1 24 "Tread passes per loop"
// @param spacing float 0.55 0.2 1.2 "Track spacing"
// @param tread float 6 2 16 "Tread density"
// @param dirt float 0.6 0 1 "Dirt texture"
// @param horizon float 0.15 -0.5 0.8 "Horizon"
// @param color_a color #050505 "Shadow"
// @param color_b color #3d362d "Dirt"
// @param color_c color #ece4d6 "Tread highlight"
uniform float p_travel, p_spacing, p_tread, p_dirt, p_horizon;
uniform vec3 p_color_a, p_color_b, p_color_c;

vec3 image() {
    vec2 p = centered();
    float dy = p_horizon - p.y;
    if (dy <= 0.0) return mix(p_color_a, p_color_b * 0.4, smoothstep(0.3, 0.0, -dy));   // dusk sky
    float z = 0.4 / dy;                           // distance into the scene
    float x = p.x * z;
    float T = floor(p_travel + 0.5);
    float zz = z * p_tread / 4.0 + u_phase * T;   // scrolls a whole number of tread rows: seamless
    float n = loop_noise(vec3(x * 3.0, 0.5, zz * 1.0), T) * 0.5
            + loop_noise(vec3(x * 9.0, 2.5, zz * 3.0), T * 3.0) * 0.25;
    vec3 col = mix(p_color_a, p_color_b, 0.5 + n * p_dirt);
    for (int s = -1; s <= 1; s += 2) {
        float cx = float(s) * p_spacing;
        float lx = (x - cx) / 0.18;               // across the tire, -1..1
        if (abs(lx) < 1.0) {
            float chevron = fract(zz * 2.0 + abs(lx) * 0.6);
            float lug = step(0.55, chevron) * step(0.12, abs(lx));
            float rut = 1.0 - lx * lx;
            col = mix(col * 0.55, p_color_c * (0.3 + 0.7 * rut), lug * 0.85);
        }
    }
    float fog = exp(-z * 0.35);
    return col * fog;
}
