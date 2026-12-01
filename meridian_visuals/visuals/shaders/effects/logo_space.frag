// Make room for the logo: content bends around the logo's space, rings
// ripple outward from it, and what sits right behind it is calmed down, so
// the logo stays readable wherever it is.
uniform sampler2D mask_near;   // logo space, lightly blurred (right behind the logo)
uniform sampler2D mask_far;    // logo space, widely blurred (the surrounding halo)
uniform sampler2D soft;        // this layer, blurred (for "soften")
uniform float wrap, ripple, ripple_cycles, clear, soften, breathe, rim;
uniform vec3 rim_color;

void main() {
    float near = texture(mask_near, uv).a;
    float far = texture(mask_far, uv).a;
    // Direction away from the logo, measured in pixels so it isn't stretched.
    vec2 px = vec2(1.0) / u_resolution * max(2.0, u_resolution.y * 0.01);
    vec2 g = vec2(texture(mask_far, uv + vec2(px.x, 0)).a - texture(mask_far, uv - vec2(px.x, 0)).a,
                  texture(mask_far, uv + vec2(0, px.y)).a - texture(mask_far, uv - vec2(0, px.y)).a);
    vec2 dir = length(g) > 1e-5 ? normalize(g * u_resolution.yx) : vec2(0.0);
    dir = dir * vec2(u_resolution.y / u_resolution.x, 1.0);      // back to uv units, by height
    float around = 4.0 * far * (1.0 - far);       // bell: zero far away, zero at the logo, peak between
    float push = wrap * 0.3 * (1.0 + breathe * beat_pulse(5.0));
    // Rings travel outward along the halo (whole number of waves per loop: seamless).
    float rings = sin(far * 22.0 - loop_angle(ripple_cycles));
    vec2 st = uv + dir * (push * around * around + ripple * 0.02 * rings * around);
    vec4 c = texture(tex, mirror_uv(st));
    // Calm zone: fades in smoothly with distance (no hard outline).
    float calm = smoothstep(0.0, 1.0, near * 0.6 + far * 0.4);
    calm = calm * calm * (3.0 - 2.0 * calm);
    if (soften > 0.0) c = mix(c, texture(soft, mirror_uv(st)), soften * calm);
    c *= 1.0 - clear * 0.85 * calm;
    float rim_band = smoothstep(0.05, 0.35, far) * (1.0 - smoothstep(0.35, 0.8, near));
    float ring_light = pow(max(rings, 0.0), 6.0) * around * (1.0 - near) * ripple * 0.6;
    c.rgb += (rim * rim_band * (0.6 + 0.4 * beat_pulse(4.0)) + ring_light) * rim_color * max(c.a, 0.5);
    frag = c;
}
