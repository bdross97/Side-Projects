// @name Rainfall
// @pack meridian
// Soft rain streaks with ripples where drops land.
// @param density float 30 8 90 "Drops"
// @param speed int 2 1 6 "Falls per loop"
// @param slant float 0.12 -0.5 0.5 "Wind slant"
// @param length float 0.35 0.05 0.9 "Streak length"
// @param splash float 0.5 0 1 "Puddle ripples"
// @param color_a color #06121c "Sky"
// @param color_b color #4f87a6 "Rain"
// @param color_c color #f2fbff "Glints"
uniform float p_density, p_speed, p_slant, p_length, p_splash;
uniform vec3 p_color_a, p_color_b, p_color_c;

vec3 image() {
    vec2 p = centered();
    vec2 ext = u_resolution / min(u_resolution.x, u_resolution.y);
    vec3 col = mix(p_color_a * 1.5, p_color_a, smoothstep(-1.0, 1.0, p.y));
    for (int k = 0; k < 3; k++) {
        float fk = float(k);
        float sc = p_density / 10.0 * (1.0 + fk * 0.7);
        vec2 q = vec2((p.x - p.y * p_slant) * sc, p.y * sc * 0.2);
        float period = ceil(ext.y * sc * 0.2 * 2.0) + 2.0;
        q.y += u_phase * period * floor(p_speed + 0.5) * (fk + 1.0);
        vec2 cell = floor(q);
        vec2 cw = vec2(cell.x, mod(cell.y, period));
        float h = hash31(vec3(cw, fk));
        if (h > 0.5) continue;
        vec2 loc = fract(q) - vec2(0.5 + (hash31(vec3(cw, fk + 3.0)) - 0.5) * 0.7, hash31(vec3(cw, fk + 6.0)) * 0.5);
        float streak = (1.0 - smoothstep(0.03, 0.08, abs(loc.x))) * step(0.0, loc.y)
                     * (1.0 - smoothstep(0.0, p_length, loc.y));
        col += mix(p_color_b, p_color_c, h) * streak * (0.35 + fk * 0.25);
    }
    // ripples on the ground
    if (p.y < -0.55) {
        vec2 rp = vec2(p.x * 4.0, (p.y + 0.55) * 12.0);
        vec2 id = floor(rp);
        vec2 f = fract(rp) - 0.5;
        float beat = floor(u_beat + hash31(vec3(id, 9.0)));
        float on = step(0.5, hash31(vec3(id, beat)));
        float r = fract(u_beat + hash31(vec3(id, 9.0))) * 0.5;
        float ring = (1.0 - smoothstep(0.0, 0.04, abs(length(f * vec2(1.0, 3.0)) - r))) * (1.0 - r * 2.0);
        col += p_color_c * ring * on * p_splash * 0.6 * smoothstep(-0.55, -0.75, p.y);
    }
    return col;
}
