// Trails: blend the previous output (slightly zoomed/rotated/hue-shifted)
// under the current frame.
uniform sampler2D prev;
uniform float decay, zoom, rotate, hue_drift, mode;
void main() {
    vec4 c = texture(tex, uv);
    float aspect = u_resolution.x / u_resolution.y;
    vec2 p = uv - 0.5;
    p.x *= aspect;
    p = rot2(radians(rotate)) * p / (1.0 + zoom * 0.01);
    p.x /= aspect;
    vec2 puv = p + 0.5;
    vec4 pr = vec4(0.0);
    if (all(greaterThanEqual(puv, vec2(0.0))) && all(lessThanEqual(puv, vec2(1.0))))
        pr = texture(prev, puv);
    pr = vec4(hue_rotate(pr.rgb, hue_drift), pr.a) * decay;
    if (mode < 0.5) frag = max(c, pr);                 // lighten
    else if (mode < 1.5) frag = c + pr;                // add (glowy, can blow out)
    else frag = c + pr * (1.0 - c.a);                  // only behind transparent areas
}
