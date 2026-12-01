uniform float exposure, contrast, saturation, temperature, tint, hue;
void main() {
    vec4 c = texture(tex, uv);
    if (c.a <= 0.0) { frag = vec4(0.0); return; }
    vec3 rgb = c.rgb / c.a;                          // un-premultiply
    rgb *= exp2(exposure);
    rgb *= vec3(1.0 + 0.18 * temperature, 1.0 + 0.04 * temperature - 0.15 * tint,
                1.0 - 0.22 * temperature);
    rgb = hue_rotate(rgb, hue);
    rgb = (rgb - 0.45) * contrast + 0.45;
    rgb = mix(vec3(luma(rgb)), rgb, saturation);
    frag = vec4(max(rgb, 0.0) * c.a, c.a);
}
