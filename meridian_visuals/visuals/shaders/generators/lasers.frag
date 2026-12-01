// @name Lasers
// @pack techoma
// A fan of laser beams sweeping in time, through haze.
// @param beams int 9 1 24 "Beams"
// @param spread float 1.6 0.05 3 "Fan spread"
// @param sweep float 0.35 0 1.5 "Sweep amount"
// @param sweep_cycles int 2 1 8 "Sweeps per loop"
// @param origin float -1.1 -1.5 1.5 "Source height"
// @param width float 0.6 0.1 4 "Beam width"
// @param haze float 0.35 0 1 "Haze glow"
// @param chase float 0.5 0 1 "Beams alternate on beat"
// @param color color #ffffff "Beam color"
uniform float p_beams, p_spread, p_sweep, p_sweep_cycles, p_origin, p_width, p_haze, p_chase;
uniform vec3 p_color;

vec3 image() {
    vec2 p = centered();
    vec2 o = vec2(0.0, p_origin);
    float N = floor(p_beams + 0.5);
    float up = p_origin < 0.0 ? 1.0 : -1.0;
    float w = p_width * 2.0 / min(u_resolution.x, u_resolution.y);   // ~pixels -> centered units
    float beat = floor(u_beat);
    float v = 0.0;
    for (int i = 0; i < 24; i++) {
        float fi = float(i);
        if (fi >= N) break;
        float t = N > 1.0 ? fi / (N - 1.0) - 0.5 : 0.0;
        float ang = t * p_spread + p_sweep * sin(loop_angle(p_sweep_cycles) + fi * 0.6);
        vec2 dir = vec2(sin(ang), cos(ang) * up);
        vec2 rel = p - o;
        float along = dot(rel, dir);
        if (along < 0.0) continue;
        float d = abs(rel.x * dir.y - rel.y * dir.x);
        float on = mod(fi + beat, 2.0) < 1.0 ? 1.0 : 1.0 - p_chase;
        float core = 1.0 - smoothstep(w, w * 2.5, d);
        float glow = exp(-d / (w * 12.0)) * p_haze;
        v += (core + glow) * on * smoothstep(0.0, 0.3, along);
    }
    return p_color * v;
}
