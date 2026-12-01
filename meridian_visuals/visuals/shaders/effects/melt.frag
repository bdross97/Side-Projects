// Melt & smudge: each pixel follows a path through a swirling flow field and
// shows what's at the end of it. `amount` is how far along the paths we are,
// and nothing else changes, so lowering it retraces the same paths back.
uniform sampler2D soft;          // lightly blurred copy, for smooth streaks
uniform float amount, reach, scale, turbulence, drip, seed, smudge;

// Streams running in different directions. The field never changes over
// time, which is what keeps every path fixed.
vec2 flow(vec2 p) {
    vec2 v = vec2(0.0);
    float f = scale, a = 1.0, total = 0.0;
    float fall = mix(0.25, 0.75, clamp(turbulence, 0.0, 1.0));
    for (int i = 0; i < 4; i++) {
        float ang = seed * 1.37 + float(i) * 2.399;
        vec2 dir = vec2(cos(ang), sin(ang));
        float ph = seed * 3.1 + float(i) * 1.7;
        float across = dot(p, vec2(-dir.y, dir.x));
        v += dir * a * sin(across * f + ph + 1.5 * sin(dot(p, dir) * f * 0.6 + ph * 2.0));
        total += a;
        f *= 1.7;
        a *= fall;
    }
    v /= total * 0.6;
    v.y += drip * (0.6 + 0.4 * sin(p.x * scale * 1.3 + seed));   // content runs downward
    return v;
}

vec4 look(sampler2D t, vec2 q) { return texture(t, mirror_uv(centered_to_uv(q))); }

void main() {
    const int LEAD = 14, TAIL = 14;
    float total = reach * 0.02 * amount;        // % of height -> centered units
    float sm = clamp(smudge, 0.0, 1.0);
    vec2 q = centered();
    for (int i = 0; i < LEAD; i++) q += flow(q) * total * (1.0 - sm * 0.7) / float(LEAD);
    // Walk the last stretch of the path, collecting color into a streak.
    float step_len = total * sm * 0.7 / float(TAIL);
    float jitter = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))));
    vec4 streak = vec4(0.0);
    float weight = 0.0;
    for (int i = 0; i < TAIL; i++) {
        vec2 d = flow(q) * step_len;
        float w = mix(0.35, 1.0, float(i + 1) / float(TAIL));
        streak += look(soft, q + d * jitter) * w;
        weight += w;
        q += d;
    }
    float blend = clamp(sm * 1.6, 0.0, 1.0) * smoothstep(0.0, 0.12, amount);
    frag = mix(look(tex, q), streak / weight, blend);
}
