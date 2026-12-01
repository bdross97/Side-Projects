// @name Migration
// @pack meridian
// Flocks of soft particles drifting across the frame in layers of depth.
// @param density float 9 3 30 "Density"
// @param speed int 1 1 4 "Screen crossings per loop"
// @param sway float 0.25 0 1 "Sway"
// @param size float 0.6 0.1 2 "Particle size"
// @param streak float 2.5 1 8 "Streak length"
// @param twinkle float 0.4 0 1 "Twinkle on beat"
// @param color_a color #120d26 "Sky"
// @param color_b color #8a4f7d "Far particles"
// @param color_c color #f9d8a7 "Near particles"
uniform float p_density, p_speed, p_sway, p_size, p_streak, p_twinkle;
uniform vec3 p_color_a, p_color_b, p_color_c;

// One depth layer of particles. The field scrolls a whole number of tiles
// per loop and the random layout repeats every `period` tiles, so the loop
// is seamless with no visible repetition on screen.
float particles(vec2 p, float scale, float crossings, float seed, out float tone) {
    vec2 ext = u_resolution / min(u_resolution.x, u_resolution.y);
    float period = ceil(ext.x * scale * 2.0) + 2.0;
    vec2 g = p * scale;
    g.x += u_phase * period * crossings;
    g.y += sin(p.x * 1.3 + loop_angle(1.0) + seed) * p_sway * scale * 0.3;
    vec2 cell = floor(g);
    float best = 0.0;
    tone = 0.0;
    for (int j = -1; j <= 1; j++)
    for (int i = -1; i <= 1; i++) {
        vec2 c = cell + vec2(i, j);
        vec2 cw = vec2(mod(c.x, period), c.y);
        float h = hash31(vec3(cw, seed));
        if (h > 0.55) continue;                              // empty cell
        vec2 pos = c + vec2(hash31(vec3(cw, seed + 1.0)), hash31(vec3(cw, seed + 2.0)));
        vec2 d = g - pos;
        d.x /= p_streak;                                     // stretch along travel
        float r = p_size * 0.12 * (0.5 + hash31(vec3(cw, seed + 3.0)));
        float b = exp(-dot(d, d) / (r * r));
        float tw = 1.0 + p_twinkle * beat_pulse(4.0) * step(0.5, hash31(vec3(cw, seed + 4.0)));
        if (b * tw > best) { best = b * tw; tone = hash31(vec3(cw, seed + 5.0)); }
    }
    return best;
}

vec3 image() {
    vec2 p = centered();
    vec3 col = mix(p_color_a, p_color_a * 1.6 + p_color_b * 0.1, smoothstep(-1.0, 1.0, p.y));
    float sp = floor(p_speed + 0.5);
    for (int k = 0; k < 3; k++) {
        float fk = float(k);
        float tone;
        float b = particles(p, p_density * (2.2 - fk * 0.6), sp * (fk + 1.0), fk * 17.0, tone);
        vec3 pc = mix(p_color_b, p_color_c, clamp(fk * 0.4 + tone * 0.4, 0.0, 1.0));
        col = mix(col, pc, clamp(b * (0.45 + fk * 0.3), 0.0, 1.0));
    }
    return col;
}
