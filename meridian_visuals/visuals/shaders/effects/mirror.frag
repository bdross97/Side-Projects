// Mirror / kaleidoscope.
uniform float mode, segments, cycles, zoom;
void main() {
    vec2 p = centered();
    if (mode < 0.5) p.x = -abs(p.x);                   // left half reflected
    else if (mode < 1.5) p.y = abs(p.y);               // top half reflected
    else if (mode < 2.5) p = vec2(-abs(p.x), abs(p.y)); // quad
    else {
        float n = max(2.0, floor(segments + 0.5));
        float seg = TAU / n;
        float a = atan(p.y, p.x) + loop_angle(cycles);
        a = mod(a, seg);
        a = abs(a - seg * 0.5);
        p = length(p) * vec2(cos(a), sin(a));
    }
    p /= zoom;
    frag = texture(tex, mirror_uv(centered_to_uv(p)));
}
