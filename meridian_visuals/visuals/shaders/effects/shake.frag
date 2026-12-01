// Off-road camera shake: a jolt on each beat plus a constant engine rumble.
uniform float amount, rumble, decay;
void main() {
    float b = floor(u_beat);
    vec2 jolt = (vec2(hash31(vec3(b, 1.0, 0.0)), hash31(vec3(b, 2.0, 0.0))) - 0.5) * 2.0 * beat_pulse(decay);
    float P = max(1.0, u_beats * 3.0);                                 // 3 wobbles per beat
    vec2 rum = vec2(loop_noise(vec3(1.3, 0.0, u_phase * P), P), loop_noise(vec3(7.9, 0.0, u_phase * P), P));
    vec2 off = (jolt * amount + rum * rumble * 0.4) * 0.04 * vec2(u_resolution.y / u_resolution.x, 1.0);
    float z = 1.0 + (amount + rumble) * 0.05;                          // zoom in a touch to hide edges
    float rot = jolt.x * amount * 0.03;
    vec2 p = (uv - 0.5) * vec2(u_resolution.x / u_resolution.y, 1.0);
    p = rot2(rot) * p / z;
    vec2 st = p * vec2(u_resolution.y / u_resolution.x, 1.0) + 0.5 + off;
    frag = texture(tex, mirror_uv(st));
}
