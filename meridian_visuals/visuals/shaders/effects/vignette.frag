uniform float amount, size, softness, roundness;
void main() {
    vec4 c = texture(tex, uv);
    vec2 p = (uv - 0.5) * 2.0;
    p.x *= mix(1.0, u_resolution.x / u_resolution.y, roundness);
    float v = 1.0 - smoothstep(size, size + softness, length(p));
    frag = c * mix(1.0, v, amount);
}
