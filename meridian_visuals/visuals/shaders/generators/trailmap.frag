// @name Trail map
// @pack techoma
// Topographic map with a GPS trail being driven: route, marker and grid.
// @param scale float 1.4 0.4 5 "Terrain scale"
// @param levels int 16 4 40 "Contour lines"
// @param laps int 1 1 4 "Laps per loop"
// @param trail float 1.0 0 1 "Trail brightness"
// @param grid float 0.35 0 1 "Map grid"
// @param width float 1.0 0.4 4 "Line width"
// @param color color #ffffff "Ink"
uniform float p_scale, p_levels, p_laps, p_trail, p_grid, p_width;
uniform vec3 p_color;

float terrain(vec2 q) {          // static landscape
    float s = 0.0, a = 0.5;
    for (int i = 0; i < 5; i++) { s += a * loop_noise(vec3(q, 0.0), 1.0); q = q * 2.03 + 11.7; a *= 0.5; }
    return s;
}
vec2 route(float t) {            // closed trail loop, t in 0..1
    float a = t * TAU;
    float r = 0.62 + 0.14 * sin(3.0 * a + 1.0) + 0.07 * sin(5.0 * a + 2.0);
    return vec2(cos(a) * 1.25, sin(a) * 0.8) * r;
}

vec3 image() {
    vec2 p = centered();
    float w = p_width * u_resolution.y / 1080.0;
    float h = terrain(p * p_scale) * 0.5 + 0.5;
    float v = h * floor(p_levels + 0.5);
    float pxd = abs(fract(v + 0.5) - 0.5) / max(fwidth(v), 1e-5);
    float major = mod(floor(v + 0.5), 5.0) < 0.5 ? 1.8 : 1.0;
    float contour = (1.0 - smoothstep(w * major - 0.75, w * major + 0.75, pxd)) * (major > 1.0 ? 0.55 : 0.28);
    vec2 gq = p * 4.0;
    vec2 gd = abs(fract(gq + 0.5) - 0.5) / max(fwidth(gq), vec2(1e-5));
    float grid = (1.0 - smoothstep(w * 0.6 - 0.75, w * 0.6 + 0.75, min(gd.x, gd.y))) * p_grid * 0.3;
    // trail: distance to the route polyline, brighter just behind the marker
    float tm = fract(u_phase * floor(p_laps + 0.5));
    float best = 1e9, best_t = 0.0;
    const int N = 96;
    vec2 a = route(0.0);
    for (int i = 1; i <= N; i++) {
        float t1 = float(i) / float(N);
        vec2 b = route(t1);
        vec2 ab = b - a, ap = p - a;
        float k = clamp(dot(ap, ab) / dot(ab, ab), 0.0, 1.0);
        float d = length(ap - ab * k);
        if (d < best) { best = d; best_t = t1 - (1.0 - k) / float(N); }
        a = b;
    }
    float dpx = best * min(u_resolution.x, u_resolution.y) * 0.5;
    float behind = fract(tm - best_t);                         // 0 = right behind the marker
    float dash = step(0.5, fract(best_t * 60.0));
    float trail = (1.0 - smoothstep(w * 1.5, w * 1.5 + 1.5, dpx))
                * mix(0.35 * dash, 1.0, exp(-behind * 6.0)) * p_trail;
    vec2 m = route(tm);
    float md = length(p - m) * min(u_resolution.x, u_resolution.y) * 0.5;
    float marker = 1.0 - smoothstep(w * 5.0, w * 5.0 + 1.5, md);
    float ring_r = w * (8.0 + 30.0 * beat_phase());
    float ring = (1.0 - smoothstep(0.0, 1.5 + w, abs(md - ring_r))) * (1.0 - beat_phase());
    return p_color * clamp(contour + grid + trail + marker + ring * 0.8, 0.0, 1.5);
}
