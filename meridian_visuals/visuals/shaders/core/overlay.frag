#version 330
// Places an RGBA image (logo or text) at a position, size and rotation.
in vec2 uv;
out vec4 frag;
uniform sampler2D tex;
uniform vec2 resolution;
uniform vec2 center_px;
uniform vec2 size_px;
uniform float rotation;   // radians
uniform float opacity;
uniform float box;        // 1 = draw the logo's padded box shape (for the logo mask)

void main() {
    vec2 d = uv * resolution - center_px;
    float c = cos(-rotation), s = sin(-rotation);
    d = vec2(c * d.x - s * d.y, s * d.x + c * d.y);
    if (box > 0.5) {
        // Rounded box around the logo, a little padded, used as "the logo's space".
        vec2 q = abs(d) - size_px * 0.5;
        float r = min(size_px.x, size_px.y) * 0.25;
        float dist = length(max(q + r, 0.0)) - r;
        frag = vec4(1.0 - smoothstep(-1.0, 1.0, dist)) * opacity;
        return;
    }
    vec2 st = d / size_px + 0.5;
    if (any(lessThan(st, vec2(0.0))) || any(greaterThan(st, vec2(1.0)))) {
        frag = vec4(0.0);
        return;
    }
    frag = texture(tex, vec2(st.x, 1.0 - st.y)) * opacity;
}
