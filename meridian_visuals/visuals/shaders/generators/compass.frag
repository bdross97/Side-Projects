// @name Compass HUD
// @pack techoma
// Off-road dash instruments: compass rose, heading tape and tilt gauge, swinging with the beat.
// @param swing float 40 0 120 "Heading swing (deg)"
// @param swings int 1 1 4 "Swings per loop"
// @param tilt float 12 0 35 "Tilt (deg)"
// @param jolt float 0.5 0 1 "Bump on beat"
// @param width float 1.2 0.4 4 "Line width"
// @param color color #ffffff "Ink"
uniform float p_swing, p_swings, p_tilt, p_jolt, p_width;
uniform vec3 p_color;

float ring(vec2 p, float r, float w) {
    return 1.0 - smoothstep(w, w + 1.5, abs(length(p) - r) * min(u_resolution.x, u_resolution.y) * 0.5);
}

vec3 image() {
    vec2 p = centered();
    float w = p_width * u_resolution.y / 1080.0;
    float k = min(u_resolution.x, u_resolution.y) * 0.5;      // centered units -> pixels
    float bump = (hash31(vec3(floor(u_beat), 1.0, 1.0)) - 0.5) * 2.0 * beat_pulse(6.0) * p_jolt;
    float heading = radians(p_swing * sin(loop_angle(p_swings)) + bump * 8.0);
    // compass rose (left)
    vec2 c = p - vec2(-0.75, 0.0);
    float R = 0.5;
    float v = ring(c, R, w) + ring(c, R * 0.72, w * 0.7) * 0.5;
    float a = atan(c.y, c.x) + heading;
    float tick_fine = abs(fract(a / (TAU / 72.0) + 0.5) - 0.5) * (TAU / 72.0) * length(c) * k;
    float tick_big = abs(fract(a / (TAU / 8.0) + 0.5) - 0.5) * (TAU / 8.0) * length(c) * k;
    float band = step(R * 0.86, length(c)) * step(length(c), R);
    float band2 = step(R * 0.76, length(c)) * step(length(c), R);
    v += band * (1.0 - smoothstep(w * 0.6, w * 0.6 + 1.0, tick_fine)) * 0.7;
    v += band2 * (1.0 - smoothstep(w, w + 1.0, tick_big));
    vec2 n = rot2(-heading) * vec2(0.0, 1.0);                // north needle
    vec2 nn = vec2(-n.y, n.x);
    float along = dot(c, n), across = abs(dot(c, nn));
    v += step(0.0, along) * step(along, R * 0.68) * (1.0 - smoothstep(0.0, 1.5, across * k - w * 2.0 * (1.0 - along / (R * 0.7))));
    // tilt gauge (right): horizon rolls inside a circle
    vec2 t = p - vec2(0.75, 0.0);
    v += ring(t, R, w);
    float roll = radians(p_tilt * sin(loop_angle(p_swings * 2.0) + 1.0) + bump * 4.0);
    vec2 tr = rot2(roll) * t;
    float inside = step(length(t), R * 0.97);
    v += inside * (1.0 - smoothstep(w, w + 1.5, abs(tr.y) * k)) ;
    v += inside * step(tr.y, 0.0) * 0.12;                    // ground side shaded
    float pitch = abs(fract(tr.y * 10.0 + 0.5) - 0.5) / 10.0 * k;
    v += inside * step(abs(tr.x), 0.15) * (1.0 - smoothstep(w * 0.6, w * 0.6 + 1.0, pitch)) * 0.5;
    // heading tape (top)
    if (abs(p.y - 0.8) < 0.08 && abs(p.x) < 0.6) {
        float hx = p.x * 2.0 + heading * 2.0;
        float tk = abs(fract(hx * 4.0 + 0.5) - 0.5) / 4.0 * k;
        float tall = mod(floor(hx * 4.0 + 0.5), 4.0) < 0.5 ? 1.0 : 0.5;
        v += step(p.y, 0.8 + 0.07 * tall) * (1.0 - smoothstep(w * 0.6, w * 0.6 + 1.0, tk)) * smoothstep(0.6, 0.3, abs(p.x));
    }
    v += (1.0 - smoothstep(w, w + 1.5, abs(p.y - 0.72) * k)) * step(abs(p.x), 0.6) * 0.5;
    return p_color * clamp(v, 0.0, 1.2);
}
