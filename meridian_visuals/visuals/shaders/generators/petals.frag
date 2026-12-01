// @name Petal fall
// @pack meridian
// Petals drifting down and tumbling through the air.
// @param density float 5 2 16 "Density"
// @param speed int 1 1 4 "Falls per loop"
// @param size float 1.8 0.3 3 "Petal size"
// @param sway float 0.5 0 1 "Sway"
// @param color_a color #1e1418 "Background"
// @param color_b color #c97f98 "Petals"
// @param color_c color #fff3f5 "Petal highlights"
uniform float p_density, p_speed, p_size, p_sway;
uniform vec3 p_color_a, p_color_b, p_color_c;

vec3 image() {
    vec2 p = centered();
    vec2 ext = u_resolution / min(u_resolution.x, u_resolution.y);
    vec3 col = mix(p_color_a * 1.4, p_color_a, smoothstep(-1.0, 1.0, p.y));
    for (int k = 0; k < 3; k++) {
        float fk = float(k);
        float sc = p_density * (0.6 + fk * 0.5) * 0.5;
        float period = ceil(ext.y * sc * 2.0) + 2.0;
        vec2 g = p * sc;
        g.y += u_phase * period * floor(p_speed + 0.5) * (fk + 1.0);
        g.x += sin(p.y * 2.0 + loop_angle(1.0) + fk) * p_sway * 0.6;
        vec2 cell = floor(g);
        for (int j = -1; j <= 1; j++) {
            vec2 id = cell + vec2(0.0, float(j));
            vec2 iw = vec2(id.x, mod(id.y, period));
            float h = hash31(vec3(iw, fk));
            if (h > 0.45) continue;
            vec2 pos = id + vec2(0.2 + 0.6 * hash31(vec3(iw, 1.0)), hash31(vec3(iw, 2.0)));
            float spin = loop_angle(floor(hash31(vec3(iw, 3.0)) * 3.0) + 1.0) + h * TAU;
            vec2 d = rot2(spin) * (g - pos);
            d.y *= 1.0 + 0.8 * abs(sin(spin));                        // tumbling flattens the petal
            float r = 0.12 * p_size * (0.7 + 0.5 * hash31(vec3(iw, 4.0)));
            float e = length(d / vec2(r, r * 0.55));
            float petal = 1.0 - smoothstep(0.85, 1.0, e);
            vec3 pc = mix(p_color_b, p_color_c, smoothstep(0.6, -0.2, d.y / r) * 0.6);
            col = mix(col, pc * (0.6 + fk * 0.25), petal);
        }
    }
    return col;
}
