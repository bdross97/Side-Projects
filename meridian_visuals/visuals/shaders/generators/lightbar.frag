// @name Light bar
// @pack techoma
// Off-road LED light bar and pods: lamps, flares and beat-synced patterns.
// @param lamps int 12 2 30 "Lamps"
// @param height float 0.0 -0.8 0.8 "Bar height"
// @param width float 1.4 0.4 1.9 "Bar width"
// @param flare float 0.6 0 1.5 "Lens flare"
// @param pattern int 1 0 3 "Pattern (0 all, 1 chase, 2 alternate, 3 random)"
// @param haze float 0.3 0 1 "Beam haze"
// @param color color #fffef5 "Light color"
uniform float p_lamps, p_height, p_width, p_flare, p_pattern, p_haze;
uniform vec3 p_color;

vec3 image() {
    vec2 p = centered();
    float N = floor(p_lamps + 0.5);
    float beat = floor(u_beat);
    float pat = floor(p_pattern + 0.5);
    float v = 0.0;
    float spacing = p_width * 2.0 / N;
    for (int i = 0; i < 30; i++) {
        float fi = float(i);
        if (fi >= N) break;
        vec2 c = vec2(-p_width + spacing * (fi + 0.5), p_height);
        float on = 1.0;
        if (pat == 1.0) on = mod(fi - floor(u_beat * 2.0), 4.0) < 1.0 ? 1.0 : 0.15;
        else if (pat == 2.0) on = mod(fi + beat, 2.0) < 1.0 ? 1.0 : 0.1;
        else if (pat == 3.0) on = step(0.5, hash31(vec3(fi, beat, 3.0))) * 0.9 + 0.1;
        on *= 0.7 + 0.3 * beat_pulse(4.0);
        vec2 d = p - c;
        vec2 hs = vec2(spacing * 0.38, spacing * 0.22);
        vec2 q = abs(d) - hs;
        float lamp = 1.0 - smoothstep(0.0, 0.004, length(max(q, 0.0)));
        float glow = exp(-dot(d, d) / (spacing * spacing * 0.5));
        float streak = exp(-abs(d.y) / 0.008) * exp(-abs(d.x) / (0.6 * p_flare + 0.01)) * p_flare;
        v += (lamp * 1.5 + glow * 0.6 + streak * 0.5) * on;
    }
    float beam = exp(-abs(p.y - p_height) * 4.0) * smoothstep(p_width + 0.4, p_width - 0.2, abs(p.x)) * p_haze;
    return p_color * (v + beam * 0.4);
}
