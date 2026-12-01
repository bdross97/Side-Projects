// @name Meadow
// @pack meridian
// Tall grass swaying in gusts of wind against the sky.
// @param blades float 70 20 200 "Blades"
// @param height float 0.7 0.2 1.4 "Grass height"
// @param wind float 0.45 0 1 "Wind"
// @param gusts int 1 1 4 "Gusts per loop"
// @param color_a color #f1d9b0 "Sky"
// @param color_b color #1d3b30 "Grass (back)"
// @param color_c color #8fb39a "Grass (front, lit)"
uniform float p_blades, p_height, p_wind, p_gusts;
uniform vec3 p_color_a, p_color_b, p_color_c;

vec3 image() {
    vec2 p = centered();
    vec2 ext = u_resolution / min(u_resolution.x, u_resolution.y);
    float yb = p.y + ext.y;                                  // height above the bottom edge
    vec3 col = mix(p_color_a, p_color_a * 0.7, smoothstep(0.0, 2.0 * ext.y, yb));
    for (int L = 0; L < 3; L++) {
        float fl = float(L);
        float dens = p_blades * (1.6 - fl * 0.45) / 10.0;
        float hh = p_height * (0.55 + fl * 0.25);
        vec3 lc = mix(p_color_b, p_color_c, fl / 2.0);
        float x = p.x * dens;
        float cover = 0.0;
        for (int n = -2; n <= 2; n++) {
            float i = floor(x) + float(n);
            float h = hash31(vec3(i, fl, 1.0));
            float root = (i + h) / dens;
            float bh = hh * (0.6 + 0.4 * hash31(vec3(i, fl, 2.0)));
            float t = clamp(yb / bh, 0.0, 1.0);
            float gust = 0.5 + 0.5 * sin(loop_angle(p_gusts) - root * 1.4 + fl);
            float bend = p_wind * (0.15 + 0.35 * gust) * (0.7 + 0.6 * h);
            float bx = root + bend * t * t * bh;
            float w = (0.5 / dens) * (1.0 - t) * 0.8;
            float inside = step(yb, bh) * (1.0 - smoothstep(w * 0.7, w, abs(p.x - bx)));
            cover = max(cover, inside * (0.6 + 0.4 * t));
        }
        col = mix(col, lc * (0.7 + 0.3 * cover), step(0.01, cover));
    }
    return col;
}
