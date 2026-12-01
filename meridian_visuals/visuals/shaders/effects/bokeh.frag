// Out-of-focus light orbs (like sun through leaves or city lights).
uniform float amount, size, count, cycles;
uniform vec3 tint;
void main() {
    vec4 c = texture(tex, uv);
    vec2 p = centered() * count * 0.5;
    vec3 add = vec3(0.0);
    vec2 cell = floor(p);
    for (int j = -1; j <= 1; j++)
    for (int i = -1; i <= 1; i++) {
        vec2 id = cell + vec2(i, j);
        float h = hash31(vec3(id, 3.0));
        if (h > 0.45) continue;
        float k = floor(hash31(vec3(id, 4.0)) * 2.0) + 1.0;          // 1 or 2 orbits per loop
        vec2 orbit = vec2(cos(loop_angle(cycles * k) + h * TAU), sin(loop_angle(cycles * k) + h * 9.0)) * 0.25;
        vec2 ctr = id + 0.5 + (vec2(hash31(vec3(id, 5.0)), hash31(vec3(id, 6.0))) - 0.5) * 0.5 + orbit;
        float r = size * (0.25 + 0.5 * hash31(vec3(id, 7.0)));
        float d = length(p - ctr);
        float disk = 1.0 - smoothstep(r * 0.85, r, d);
        float edge = smoothstep(r * 0.6, r * 0.95, d) * disk;            // brighter rim, like real bokeh
        add += tint * (disk * 0.5 + edge * 0.5) * (0.4 + 0.6 * hash31(vec3(id, 8.0)));
    }
    add *= amount;
    frag = vec4(c.rgb + add * (vec3(1.0) - min(c.rgb, vec3(1.0))), max(c.a, clamp(max(add.r, max(add.g, add.b)), 0.0, 1.0)));
}
