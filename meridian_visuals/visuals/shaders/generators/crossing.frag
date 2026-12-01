// @name Horizon crossing
// @pack meridian
// Streaks of light fall and rise through the line, changing color as they pass it. Crossings land on the beat and spark the line.
// @param columns int 26 6 60 "Streaks across"
// @param speed int 2 1 6 "Crossings per loop"
// @param length float 0.5 0.1 1.2 "Streak length"
// @param thickness float 0.35 0.05 1 "Streak thickness"
// @param rising float 0.4 0 1 "Share rising upward"
// @param spark float 0.7 0 1 "Spark at the line"
// @param seed int 3 1 40 "Pattern"
// @param line float 0.85 0 1 "Line brightness"
// @param line_width float 0.3 0 1 "Line thickness"
// @param glow float 0.45 0 1 "Line glow"
// @param pulse float 0.4 0 1 "Line pulse on beat"
// @param color_a color #0e0a1f "Background"
// @param color_b color #1f7f9c "Below the line"
// @param color_c color #c8482e "Above the line"
// @param color_d color #f6a64a "Above, bright"
// @param color_e color #fff0cf "Line"
uniform float p_columns, p_speed, p_length, p_thickness, p_rising, p_spark, p_seed;
uniform float p_line, p_line_width, p_glow, p_pulse;
uniform vec3 p_color_a, p_color_b, p_color_c, p_color_d, p_color_e;

vec3 image() {
    vec2 p = centered();
    vec2 half_f = half_frame();
    float side = smoothstep(-0.012, 0.012, p.y);
    vec3 col = p_color_a * mix(0.75, 1.15, side);
    col += mix(p_color_b, p_color_c, side) * exp(-abs(p.y) / 0.55) * 0.18;

    float N = floor(p_columns + 0.5);
    float cw = 2.0 * half_f.x / N;
    float cell = floor((p.x + half_f.x) / cw);
    float reach = half_f.y + p_length * 1.5 + 0.1;
    float beats = max(1.0, floor(u_beats + 0.5));
    float spark = 0.0;
    vec3 light = vec3(0.0);
    for (int j = -1; j <= 1; j++) {
        float c = cell + float(j);
        for (int d = 0; d < 2; d++) {
            vec2 id = vec2(c + 200.0, float(d) + p_seed * 13.0);
            float k = floor(p_speed + 0.5) * (1.0 + floor(hash12(id + 5.0) * 2.0));
            // Each streak reaches the line on a whole beat.
            float hit = floor(hash12(id + 11.0) * beats) / beats;
            float travel = fract(u_phase * k - hit * k + 0.5) * 2.0 - 1.0;
            float dir = hash12(id + 17.0) < p_rising ? 1.0 : -1.0;
            float y = dir * travel * reach;
            float cx = (c + 0.2 + 0.6 * hash12(id + 23.0)) * cw - half_f.x;
            float behind = (y - p.y) * dir;
            float L = p_length * (0.5 + hash12(id + 29.0));
            float along = smoothstep(L, 0.0, behind) * step(0.0, behind + 0.004);
            float w = (0.003 + 0.02 * p_thickness) * (0.5 + 0.5 * along);
            float across = exp(-pow(abs(p.x - cx) / w, 2.0));
            float mixv = hash12(id + 31.0);
            light += mix(mix(p_color_b, p_color_e, 0.2 + 0.2 * mixv) * 1.7, mix(p_color_c, p_color_d, mixv) * 1.2, side) * along * along * across;
            float near = abs(travel) * reach;
            spark += exp(-near * 14.0) * exp(-abs(p.x - cx) / 0.09);
        }
    }
    col += light * 1.25;
    float sp = spark * p_spark * exp(-abs(p.y) / 0.012);
    col += p_color_e * sp * 1.4;
    return horizon_line(col, p.y, p_color_e, p_line, p_line_width, p_glow, p_pulse);
}
