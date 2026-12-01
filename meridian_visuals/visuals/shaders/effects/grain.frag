// Film grain, scaled to resolution so the preview matches the export.
uniform float amount, size;
void main() {
    vec4 c = texture(tex, uv);
    float px = max(1.0, size * u_resolution.y / 1080.0);
    vec2 cell = floor(gl_FragCoord.xy / px);
    float n = (hash31(vec3(cell, u_frame)) + hash31(vec3(cell + 71.0, u_frame)) - 1.0);
    float mid = 1.0 - abs(luma(c.rgb / max(c.a, 1e-4)) - 0.5);   // strongest in midtones
    frag = vec4(max(c.rgb + n * amount * mid * c.a, 0.0), c.a);
}
