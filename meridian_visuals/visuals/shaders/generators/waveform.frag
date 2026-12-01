// @name Waveform
// @pack techoma
// Oscilloscope lines: stacked waves scrolling and kicking on the beat.
// @param lines int 5 1 16 "Lines"
// @param spacing float 0.25 0.02 1 "Line spacing"
// @param amplitude float 0.25 0 1 "Height"
// @param frequency int 3 1 16 "Waves across"
// @param cycles int 2 1 16 "Scrolls per loop"
// @param harmonics float 0.5 0 1 "Jaggedness"
// @param kick float 0.6 0 2 "Kick on beat"
// @param width float 1.5 0.5 6 "Line width"
// @param color color #ffffff "Line color"
uniform float p_lines, p_spacing, p_amplitude, p_frequency, p_cycles, p_harmonics, p_kick, p_width;
uniform vec3 p_color;

vec3 image() {
    vec2 p = centered();
    float N = floor(p_lines + 0.5);
    float f = floor(p_frequency + 0.5);
    float amp = p_amplitude * (1.0 + p_kick * beat_pulse(5.0));
    float w = p_width * u_resolution.y / 1080.0;
    float v = 0.0;
    for (int k = 0; k < 16; k++) {
        float fk = float(k);
        if (fk >= N) break;
        float y0 = (fk - (N - 1.0) * 0.5) * p_spacing;
        float x = p.x * PI * f * 0.5;
        float ph = loop_angle(p_cycles) + fk * 0.7;
        float y = sin(x + ph) + p_harmonics * 0.5 * sin(3.0 * x - 2.0 * ph + fk)
                + p_harmonics * 0.25 * sin(7.0 * x + ph * 3.0);
        float e = p.y - y0 - amp * y * (0.6 + 0.4 * cos(fk * 1.3));
        float px = abs(e) / max(fwidth(e), 1e-6);
        v += 1.0 - smoothstep(w - 0.75, w + 0.75, px) + exp(-px / (w * 5.0)) * 0.25;
    }
    return p_color * v;
}
