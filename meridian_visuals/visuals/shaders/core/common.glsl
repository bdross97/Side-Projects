// Helper functions available to every generator and effect.

// Coordinates centered on the frame; the shorter side spans -1..1, so shapes
// keep their proportions in 16:9, 9:16, 1:1...
vec2 centered() {
    return (uv - 0.5) * u_resolution / min(u_resolution.x, u_resolution.y) * 2.0;
}
float beat_phase() { return fract(u_beat); }          // 0..1 within each beat
float bar_phase() { return fract(u_beat / 4.0); }     // 0..1 within each bar
float beat_pulse(float decay) { return exp(-beat_phase() * decay); }  // spike on each beat
float loop_angle(float cycles) { return TAU * u_phase * floor(cycles + 0.5); }

mat2 rot2(float a) { float c = cos(a), s = sin(a); return mat2(c, -s, s, c); }

uint _h(uint x) {
    x ^= x >> 16; x *= 0x7feb352du; x ^= x >> 15; x *= 0x846ca68bu; x ^= x >> 16;
    return x;
}
uint _hash3(ivec3 c) { return _h(uint(c.x) + _h(uint(c.y) + _h(uint(c.z)))); }
float hash12(vec2 p) { return float(_h(uint(int(p.x)) + _h(uint(int(p.y))))) / 4294967295.0; }

vec3 _grad(ivec3 c) {
    uint k = _hash3(c);
    float a = float(k & 0xffffu) / 65535.0 * TAU;
    float z = float(k >> 16) / 65535.0 * 2.0 - 1.0;
    float r = sqrt(max(0.0, 1.0 - z * z));
    return vec3(r * cos(a), r * sin(a), z);
}

// Gradient noise whose z axis repeats every `period` units. Feed it
// z = u_phase * period and the pattern evolves and returns exactly to its
// start at the end of the loop. Returns roughly -1..1.
float loop_noise(vec3 p, float period) {
    int P = max(1, int(period + 0.5));
    vec3 i = floor(p), f = p - i;
    ivec3 c = ivec3(i);
    int z0 = ((c.z % P) + P) % P, z1 = (z0 + 1) % P;
    vec3 u = f * f * f * (f * (f * 6.0 - 15.0) + 10.0);
    float n000 = dot(_grad(ivec3(c.x, c.y, z0)), f - vec3(0, 0, 0));
    float n100 = dot(_grad(ivec3(c.x + 1, c.y, z0)), f - vec3(1, 0, 0));
    float n010 = dot(_grad(ivec3(c.x, c.y + 1, z0)), f - vec3(0, 1, 0));
    float n110 = dot(_grad(ivec3(c.x + 1, c.y + 1, z0)), f - vec3(1, 1, 0));
    float n001 = dot(_grad(ivec3(c.x, c.y, z1)), f - vec3(0, 0, 1));
    float n101 = dot(_grad(ivec3(c.x + 1, c.y, z1)), f - vec3(1, 0, 1));
    float n011 = dot(_grad(ivec3(c.x, c.y + 1, z1)), f - vec3(0, 1, 1));
    float n111 = dot(_grad(ivec3(c.x + 1, c.y + 1, z1)), f - vec3(1, 1, 1));
    return mix(mix(mix(n000, n100, u.x), mix(n010, n110, u.x), u.y),
               mix(mix(n001, n101, u.x), mix(n011, n111, u.x), u.y), u.z) * 1.4;
}

// Layered noise (fractal Brownian motion). Each octave doubles detail and
// doubles its time period, so the whole stack still loops.
float loop_fbm(vec2 p, float cycles, int octaves) {
    float sum = 0.0, amp = 0.5, norm = 0.0;
    float period = max(1.0, floor(cycles + 0.5));
    for (int i = 0; i < 8; i++) {
        if (i >= octaves) break;
        sum += amp * loop_noise(vec3(p, u_phase * period), period);
        norm += amp;
        p = p * 2.03 + vec2(17.1, 9.7);
        period *= 2.0;
        amp *= 0.5;
    }
    return sum / norm;
}

// Smooth three-color gradient, t in 0..1
vec3 ramp3(vec3 a, vec3 b, vec3 c, float t) {
    t = clamp(t, 0.0, 1.0);
    return t < 0.5 ? mix(a, b, smoothstep(0.0, 1.0, t * 2.0))
                   : mix(b, c, smoothstep(0.0, 1.0, t * 2.0 - 1.0));
}

float hash31(vec3 p) {
    return float(_hash3(ivec3(floor(p)))) / 4294967295.0;
}

// Rotate a color's hue around the gray axis (degrees). Linear, so it works
// on premultiplied colors too.
vec3 hue_rotate(vec3 c, float deg) {
    float a = radians(deg);
    vec3 k = vec3(0.57735);
    return c * cos(a) + cross(k, c) * sin(a) + k * dot(k, c) * (1.0 - cos(a));
}

float luma(vec3 c) { return dot(c, vec3(0.2126, 0.7152, 0.0722)); }

// Texture coordinates folded back into 0..1 like a mirror, so warped or
// shifted lookups never hit an empty edge.
vec2 mirror_uv(vec2 t) { return 1.0 - abs(1.0 - mod(t, 2.0)); }

// Centered coords (shorter side -1..1) back to texture coordinates.
vec2 centered_to_uv(vec2 p) {
    return p * min(u_resolution.x, u_resolution.y) / u_resolution * 0.5 + 0.5;
}

// The meridian line: a thin bright horizontal line at the middle of the frame
// with a soft glow around it. `y` is the distance above the line.
vec3 horizon_line(vec3 col, float y, vec3 tint, float amount, float width, float glow, float pulse) {
    float d = abs(y);
    float hit = 1.0 + pulse * beat_pulse(5.0) * 1.5;
    float half_w = 0.001 + width * 0.01;
    float aa = 2.0 / min(u_resolution.x, u_resolution.y);
    float core = 1.0 - smoothstep(half_w, half_w + aa * 1.5, d);
    float halo = exp(-d / (0.015 + glow * 0.12)) * glow * 0.6 * hit;
    return mix(col + tint * halo * amount, tint * min(hit, 1.5), core * amount);
}

// How far the frame reaches from its center, in centered() units.
vec2 half_frame() { return u_resolution / min(u_resolution.x, u_resolution.y); }
