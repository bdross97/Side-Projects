// Kicked-up dust: drifting grit and a low haze.
uniform float amount, size, wind, haze;
uniform vec3 color;
void main() {
    vec4 c = texture(tex, uv);
    vec2 p = centered();
    vec2 ext = u_resolution / min(u_resolution.x, u_resolution.y);
    float grit = 0.0;
    for (int k = 0; k < 2; k++) {
        float fk = float(k);
        float sc = 18.0 + fk * 14.0;
        float period = ceil(ext.x * sc * 2.0) + 2.0;
        vec2 g = p * sc;
        g.x -= u_phase * period * floor(wind + 0.5) * (fk + 1.0);
        g.y += sin(p.x * 2.0 + loop_angle(1.0) + fk) * 1.5;
        vec2 cell = floor(g);
        vec2 cw = vec2(mod(cell.x, period), cell.y);
        float h = hash31(vec3(cw, fk + 20.0));
        if (h < 0.3) {
            vec2 pos = cell + vec2(hash31(vec3(cw, 1.0)), hash31(vec3(cw, 2.0)));
            vec2 d = g - pos;
            d.x *= 0.5;                                                  // streak with the wind
            float r = size * 0.15 * (0.5 + h * 2.0);
            grit += exp(-dot(d, d) / (r * r)) * (0.5 + fk * 0.5);
        }
    }
    float P = max(1.0, floor(wind + 0.5));
    float hz = smoothstep(-0.2, 0.7, loop_noise(vec3(p * vec2(0.8, 2.0), u_phase * P), P) * 0.5 + 0.3)
             * smoothstep(0.6, -1.0, p.y) * haze;
    float a = clamp((grit + hz) * amount, 0.0, 1.0);
    frag = vec4(mix(c.rgb, color * max(c.a, a), a), max(c.a, a));
}
