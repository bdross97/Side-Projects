// @name Erosion
// @pack meridian
// Topographic terraces and contour lines on a slowly reshaping landscape.
// @param scale float 1.2 0.3 5 "Landscape scale"
// @param levels int 9 3 30 "Contour levels"
// @param cycles int 1 1 4 "Reshaping cycles per loop"
// @param drift float 0.3 0 1.5 "Drift"
// @param width float 1.2 0.3 5 "Line width"
// @param fill float 0.7 0 1 "Terrace fill"
// @param color_a color #241612 "Low ground"
// @param color_b color #b4673f "Mid ground"
// @param color_c color #f3e2c7 "High ground / lines"
uniform float p_scale, p_levels, p_cycles, p_drift, p_width, p_fill;
uniform vec3 p_color_a, p_color_b, p_color_c;

vec3 image() {
    vec2 p = centered() * p_scale;
    p += vec2(cos(loop_angle(1.0)), sin(loop_angle(1.0))) * p_drift;   // circular drift = seamless
    float n = clamp(loop_fbm(p, p_cycles, 5) * 0.75 + 0.5, 0.0, 1.0);
    float L = floor(p_levels + 0.5);
    float v = n * L;
    float terrace = floor(v) / L;
    vec3 col = ramp3(p_color_a, p_color_b, p_color_c * 0.85, mix(n, terrace, p_fill));
    float d = abs(fract(v + 0.5) - 0.5);
    float px = d / max(fwidth(v), 1e-6);
    float w = p_width * u_resolution.y / 1080.0;
    float line = 1.0 - smoothstep(w - 0.75, w + 0.75, px);
    return mix(col, p_color_c, line * 0.85);
}
