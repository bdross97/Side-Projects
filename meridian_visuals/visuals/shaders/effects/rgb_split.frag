// Pull the red and blue channels apart (chromatic aberration).
uniform float amount, angle, pulse;
void main() {
    float amt = amount * 0.01 * (1.0 + pulse * 3.0 * beat_pulse(6.0));
    vec2 off = vec2(cos(radians(angle)), sin(radians(angle))) * amt
             * vec2(u_resolution.y / u_resolution.x, 1.0);
    vec4 r = texture(tex, mirror_uv(uv + off));
    vec4 g = texture(tex, uv);
    vec4 b = texture(tex, mirror_uv(uv - off));
    frag = vec4(r.r, g.g, b.b, max(g.a, max(r.a, b.a)));
}
