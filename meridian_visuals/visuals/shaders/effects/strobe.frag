// Beat-locked strobe. rate = flashes per beat.
uniform float rate, duty, mode, amount;
void main() {
    vec4 c = texture(tex, uv);
    float on = fract(u_beat * rate) < duty ? 1.0 : 0.0;
    if (mode < 0.5) frag = c * mix(1.0, on, amount);                        // blackout between flashes
    else if (mode < 1.5) frag = mix(c, vec4(1.0), amount * on);              // white flash
    else frag = mix(c, vec4(c.a - min(c.rgb, vec3(c.a)), c.a), amount * on); // invert flash
}
