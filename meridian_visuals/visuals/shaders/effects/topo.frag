// Trail-map treatment: turns brightness into topographic contour lines.
uniform sampler2D soft;     // smoothed copy: contours follow big shapes, not fine texture
uniform float levels, width, amount, cycles;
uniform vec3 color;
void main() {
    vec4 c = texture(tex, uv);
    float l = luma(texture(soft, uv).rgb);
    float v = l * floor(levels + 0.5) + u_phase * floor(cycles + 0.5);
    float d = abs(fract(v + 0.5) - 0.5);
    float pxd = d / max(fwidth(v), 1e-5);
    float w = width * u_resolution.y / 1080.0;
    float major = mod(floor(v + 0.5), 5.0) < 0.5 ? 1.8 : 1.0;      // every 5th line heavier, like a map
    float line = 1.0 - smoothstep(w * major - 0.75, w * major + 0.75, pxd);
    vec3 rgb = mix(c.rgb, c.rgb * 0.12, amount) + color * line;
    frag = vec4(rgb, max(c.a, line));
}
