// @name Storm line
// @pack meridian
// Lightning strikes the horizon on the beat over a dark sea. Each bolt changes color where it meets the water.
// @param every int 2 1 8 "Beats between strikes"
// @param branches float 0.5 0 1 "Jaggedness"
// @param flash float 0.6 0 1 "Sky flash"
// @param decay float 5 1.5 12 "Strike fade speed"
// @param clouds float 0.7 0 1 "Clouds"
// @param cycles int 1 1 4 "Cloud changes per loop"
// @param seed int 5 1 40 "Pattern"
// @param line float 0.85 0 1 "Line brightness"
// @param line_width float 0.3 0 1 "Line thickness"
// @param glow float 0.45 0 1 "Line glow"
// @param pulse float 0.4 0 1 "Line pulse on beat"
// @param color_a color #0b0e12 "Sea"
// @param color_b color #262f3a "Clouds"
// @param color_c color #5a4f9a "Reflection"
// @param color_d color #86cfe0 "Lightning"
// @param color_e color #f3fbff "Line and core"
uniform float p_every, p_branches, p_flash, p_decay, p_clouds, p_cycles, p_seed;
uniform float p_line, p_line_width, p_glow, p_pulse;
uniform vec3 p_color_a, p_color_b, p_color_c, p_color_d, p_color_e;

float bolt_x(float y, float id, float base) {
    float x = base;
    float f = 3.5, a = 0.16 * (0.4 + p_branches);
    for (int i = 0; i < 4; i++) {
        x += a * loop_noise(vec3(y * f, id * 1.7, float(i) + p_seed), 16.0) * smoothstep(0.0, 0.25, y + 0.06);
        f *= 2.1; a *= 0.55;
    }
    return x;
}

vec3 image() {
    vec2 p = centered();
    vec2 half_f = half_frame();
    float y = abs(p.y);
    float above = step(0.0, p.y);
    float P = max(1.0, floor(p_cycles + 0.5));
    float n = loop_fbm(vec2(p.x * 1.1, y * 3.5 + 4.0), P, 5);

    float every = max(1.0, floor(p_every + 0.5));
    float beats = max(1.0, floor(u_beats + 0.5));
    float strike = floor(u_beat / every);
    float age = u_beat - strike * every;
    float count = max(1.0, floor(beats / every));
    float id = mod(strike, count) + p_seed * 31.0;
    float env = exp(-age * p_decay);
    float bx = (hash12(vec2(id + 40.0, 3.0)) * 2.0 - 1.0) * half_f.x * 0.8;

    float glow_here = exp(-abs(p.x - bx) / 0.75) * env * p_flash;
    vec3 sky_c = mix(p_color_b * 0.6, p_color_b * 1.4, smoothstep(-0.3, 0.5, n) * p_clouds);
    sky_c += p_color_d * glow_here * (0.45 + 0.8 * smoothstep(0.0, 0.5, n)) * smoothstep(0.0, 0.2, y + 0.05);
    float swell = 0.5 + 0.5 * loop_noise(vec3(p.x * 2.0, 1.2 / (y + 0.12), u_phase * P * 2.0), P * 2.0);
    vec3 sea_c = p_color_a * 1.2 + p_color_b * swell * 0.55 * exp(-y * 1.4) + p_color_c * glow_here * 0.6 * (0.4 + 0.6 * sin(y * 90.0 + n * 8.0) * 0.5 + 0.5 * n);
    vec3 col = above > 0.5 ? sky_c : sea_c;

    float dist = abs(p.x - bolt_x(y, id, bx));
    float top = above > 0.5 ? half_f.y : 0.42 * half_f.y;
    float reach = 1.0 - smoothstep(top * 0.8, top, y);
    float core = exp(-dist / 0.005) * reach;
    float aura = exp(-dist / 0.04) * reach;
    vec3 tint = above > 0.5 ? p_color_d : p_color_c;
    vec3 hot = above > 0.5 ? p_color_e : mix(p_color_c, p_color_e, 0.5);
    col += (hot * core * 1.6 + tint * aura * 0.5) * env * (above > 0.5 ? 1.0 : 0.65);
    float landing = exp(-abs(p.x - bx) / 0.16) * exp(-abs(p.y) / 0.014) * env;
    col += p_color_e * landing * 1.3;
    return horizon_line(col, p.y, p_color_e, p_line, p_line_width, p_glow, p_pulse);
}
