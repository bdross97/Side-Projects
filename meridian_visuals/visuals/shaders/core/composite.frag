#version 330
// Layer `src` onto the stack so far (`dst`), both premultiplied alpha, with
// a blend mode (the standard W3C / Photoshop formulas).
in vec2 uv;
out vec4 frag;
uniform sampler2D dst;
uniform sampler2D src;
uniform float opacity;
uniform int mode;

vec3 blend(vec3 cs, vec3 cb) {
    if (mode == 1) return cs + cb;                                   // add
    if (mode == 2) return cs + cb - cs * cb;                          // screen
    if (mode == 3) return cs * cb;                                    // multiply
    if (mode == 4) return mix(2.0 * cs * cb, 1.0 - 2.0 * (1.0 - cs) * (1.0 - cb),
                              step(0.5, cb));                         // overlay
    if (mode == 5) return (1.0 - 2.0 * cs) * cb * cb + 2.0 * cs * cb; // soft light
    if (mode == 6) return abs(cs - cb);                               // difference
    if (mode == 7) return max(cs, cb);                                // lighten
    if (mode == 8) return min(cs, cb);                                // darken
    return cs;                                                        // normal
}

void main() {
    vec4 d = texture(dst, uv);
    vec4 s = texture(src, uv) * opacity;
    vec3 cs = s.a > 0.0 ? s.rgb / s.a : vec3(0.0);
    vec3 cb = d.a > 0.0 ? d.rgb / d.a : vec3(0.0);
    if (mode >= 2 && mode != 6) { cs = min(cs, vec3(1.0)); cb = min(cb, vec3(1.0)); }
    vec3 rgb = s.rgb * (1.0 - d.a) + d.rgb * (1.0 - s.a) + s.a * d.a * blend(cs, cb);
    frag = vec4(rgb, s.a + d.a * (1.0 - s.a));
}
