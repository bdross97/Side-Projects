// Digital glitch: random blocks jump sideways and tear color, re-rolled on a
// beat grid so it lands in time.
uniform float amount, block, rate, shift, split;
void main() {
    float step_id = floor(u_beat * rate);
    vec4 base = texture(tex, uv);
    if (hash31(vec3(step_id, 3.0, 7.0)) > amount) { frag = base; return; }
    float bs = max(block * 0.01 * u_resolution.y, 2.0);
    vec2 cell = floor(uv * u_resolution / vec2(bs * 4.0, bs));
    float h = hash31(vec3(cell, step_id));
    if (h > amount * 0.7) { frag = base; return; }
    float dx = (hash31(vec3(cell.yx, step_id + 11.0)) - 0.5) * shift * 0.02;
    vec2 st = mirror_uv(uv + vec2(dx, 0.0));
    vec2 so = vec2(split * 0.01, 0.0);
    vec4 c = texture(tex, st);
    c.r = texture(tex, mirror_uv(st + so)).r;
    c.b = texture(tex, mirror_uv(st - so)).b;
    frag = c;
}
