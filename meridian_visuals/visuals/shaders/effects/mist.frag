// Low rolling mist / fog banks.
uniform float density, height, scale, cycles;
uniform vec3 color;
void main() {
    vec4 c = texture(tex, uv);
    vec2 p = centered();
    vec2 drift = vec2(cos(loop_angle(1.0)), sin(loop_angle(1.0))) * 0.5;
    float n = loop_fbm(p * scale * vec2(0.6, 1.4) + drift, cycles, 5);
    float fog = smoothstep(-0.35, 0.55, n);
    fog *= mix(1.0, smoothstep(0.8, -1.0, p.y), height);       // hug the ground
    fog = clamp(fog * density, 0.0, 1.0);
    frag = vec4(mix(c.rgb, color * max(c.a, fog), fog), max(c.a, fog));
}
