// @name Ridgelines
// @pack techoma
// Stacked mountain-profile lines, like a wireframe range, kicking on the beat.
// @param lines int 28 6 60 "Lines"
// @param amplitude float 0.35 0 1 "Peak height"
// @param detail float 4 1 12 "Ruggedness"
// @param cycles int 1 1 4 "Reshapes per loop"
// @param kick float 0.4 0 2 "Kick on beat"
// @param width float 1.2 0.4 4 "Line width"
// @param color color #ffffff "Line color"
uniform float p_lines, p_amplitude, p_detail, p_cycles, p_kick, p_width;
uniform vec3 p_color;

vec3 image() {
    vec2 p = centered();
    float N = floor(p_lines + 0.5);
    float P = max(1.0, floor(p_cycles + 0.5));
    float span = 1.6;
    float w = p_width * u_resolution.y / 1080.0;
    float amp = p_amplitude * (1.0 + p_kick * beat_pulse(5.0));
    float v = 0.0;
    float covered = 0.0;
    for (int i = 0; i < 60; i++) {           // front (bottom) to back (top): nearer lines hide farther ones
        float fi = float(i);
        if (fi >= N) break;
        float y0 = -span * 0.5 + fi / max(N - 1.0, 1.0) * span;
        float env = exp(-p.x * p.x * 2.5);                       // tallest in the middle
        float n = loop_noise(vec3(p.x * p_detail, fi * 0.37, u_phase * P), P) * 0.7
                + loop_noise(vec3(p.x * p_detail * 2.7, fi * 1.1, u_phase * P * 2.0), P * 2.0) * 0.3;
        float y = y0 + max(n, -0.2) * amp * env;
        float e = p.y - y;
        float pxd = abs(e) / max(fwidth(e), 1e-5);
        float line = (1.0 - smoothstep(w - 0.75, w + 0.75, pxd)) * (1.0 - covered);
        v = max(v, line);
        covered = max(covered, step(e, 0.0));                    // anything below this ridge is hidden
    }
    return p_color * v;
}
