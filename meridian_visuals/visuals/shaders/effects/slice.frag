// Cut the image into strips and slide them.
uniform float count, shift, axis, motion, cycles;
void main() {
    float s = axis < 0.5 ? uv.y : uv.x;
    float idx = floor(s * max(1.0, floor(count + 0.5)));
    float off;
    if (motion < 0.5) off = (hash31(vec3(idx, floor(u_beat), 5.0)) - 0.5) * 2.0;       // jump each beat
    else if (motion < 1.5) off = sin(idx * 1.7 + loop_angle(cycles));                 // smooth wave
    else off = (hash31(vec3(idx, 0.0, 9.0)) - 0.5) * 2.0;                             // fixed
    off *= shift * 0.01;
    vec2 st = axis < 0.5 ? vec2(uv.x + off, uv.y) : vec2(uv.x, uv.y + off);
    frag = texture(tex, mirror_uv(st));
}
