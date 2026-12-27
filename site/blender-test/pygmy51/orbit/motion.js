// Model 51, from unreal-reef/Pygmy/current.hlsl. Three supplies the matrices,
// position and normal. Keep the source coordinates Z-up, in millimetres.
window.pygmyVertex = /* glsl */ `
attribute vec3 pigment;
attribute vec2 C, D, E, F;
uniform float typ, clockTime, current, surge, particle, cue, breathing;
uniform float watchfulness;
float gazeGain(){return watchfulness>0.0?watchfulness:1.0;}
varying vec3 vNormalW, vRest, vColor, vWorld;
varying float vMask;

float localFlow(float t) {
    float wave = 0.66 * sin(t) + 0.26 * sin(2.0*t + 0.3) + 0.08 * sin(5.0*t - 0.7);
    return clamp(current + surge * wave, -1.0, 1.0);
}

// GLSL uses column vectors. Positive yaw rotates X towards Y, positive
// pitch rotates X towards -Z, so pass the negative angle for XZ pairs.
mat2 planeRotation(float angle) {
    float c = cos(angle), s = sin(angle);
    return mat2(c, s, -s, c);
}

void main() {
    float t = 1.0471975512 * clockTime;
    float flow = localFlow(t);
    float tilt = 0.052 * localFlow(t - 0.34);
    vec3 drift = vec3(0.14*flow, 0.063*flow, -0.022*flow*flow);
    vec3 q = position;
    vec3 n = normal;

    if (typ == 2.0 || typ == 3.0) {
        // The two fans flex out of phase. The twig inside the grip has
        // zero flex baked into it and shares the animal's rigid drift.
        float flex = typ == 2.0 ? 0.75*flow + 4.6*tilt : 0.28*flow + 13.3*tilt;
        q += vec3(C, D.x) * flex;
    } else {
        float scan = gazeGain()*0.012*atan(3.0*sin(2.0*t + 0.4 + sin(t))) + 0.45*tilt;
        float turn = mix(scan, clamp(-0.086*atan(cue, 1.1), -0.077, 0.077), particle);
        bool eye = typ == 4.0 || typ == 5.0;
        if (typ == 1.0) {
            // Mouth, cheeks and outlet share a pump cycle with separate lags.
            float phase = 10.0*t + 0.42*sin(3.0*t + 0.45) + 0.28*sin(2.0*t);
            float effort = breathing*(0.86 + 0.12*flow*flow);
            float j = cos(phase + 0.21*sin(phase));
            float g = cos(phase - 3.06);
            float mouth = 0.68 + effort*(0.26 - 0.90*(0.5 + 0.5*j)*(0.78 + 0.22*j));
            float cheek = 0.18 + effort*(0.91*(0.5 + 0.5*cos(phase - 1.13)) - 0.13);
            float port = 0.15 + effort*(1.02*(0.5 + 0.5*g)*(0.74 + 0.26*g) - 0.15);
            q.xz += mouth*C + port*vec2(E.y, F.x);
            q += cheek*vec3(D, E.x);
        } else if (eye) {
            // Each eye rolls about its own centre before following the head.
            float side = typ == 4.0 ? -1.0 : 1.0;
            vec3 centre = vec3(-3.36139, 0.535685*side, 4.273869);
            float yaw = gazeGain()*0.128*atan(7.0*sin((typ == 4.0 ? 2.0 : 3.0)*t
                        + side + 0.75*sin(t) + 0.38*sin(3.0*t + side)));
            float pitch = gazeGain()*0.079*atan(4.0*cos((typ == 4.0 ? 3.0 : 2.0)*t
                          + side*0.5 + 0.71*sin(2.0*t)));
            float attention = particle*clamp(0.61 + side*cue*0.73, 0.0, 1.0);
            float toward = clamp(side*0.759 - atan(cue - centre.y, 1.1) - turn, -0.28, 0.28);
            mat2 nod = planeRotation(-mix(pitch, 0.28, attention));
            mat2 glance = planeRotation(mix(yaw, toward, attention));
            q -= centre;
            q.xz = nod * q.xz;
            q.xy = glance * q.xy;
            q += centre;
            n.xz = nod * n.xz;
            n.xy = glance * n.xy;
        } else {
            // Membrane and rays of each fin use the same sine/cosine targets.
            float side = typ == 7.0 ? -1.0 : 1.0;
            float correction = clamp(0.075 + 0.66*abs(flow)
                               + 0.74*abs(flow - 19.23*tilt), 0.0, 1.0);
            float cycles = typ == 6.0 ? 29.0 : (typ == 7.0 ? 22.0 : 19.0);
            float start = typ == 6.0 ? 0.0 : (typ == 7.0 ? 0.86 : 2.07);
            float phi = cycles*t + start + 0.69*sin(3.0*t + side) + 0.32*flow;
            float gain = typ == 6.0 ? 0.82 + 0.07*cos(3.0*t + 0.56) : 0.95 + side*0.14*flow;
            q.xy += correction*gain*(C*sin(phi) + D*cos(phi));
        }

        if (typ != 6.0) {
            // Pose targets add in rest space except for the independently
            // rotating eyes. The dorsal fin stays in trunk space.
            vec2 restXY = eye ? q.xy : position.xy;
            float weight = smoothstep(2.03, 3.05, position.z);
            mat2 yaw = planeRotation(turn);
            q.xy += weight*(yaw*restXY - restXY);
            n.xy = mix(n.xy, yaw*n.xy, weight);
        }
        // Fade to zero across the free bend so the coil cannot slip.
        float bend = 1.0 - smoothstep(2.36, 4.93, -position.z);
        vec2 offset = q.xz - vec2(0.24, -2.9);
        mat2 pitch = planeRotation(-tilt);
        q.xz += bend*(pitch*offset - offset);
        n.xz = mix(n.xz, pitch*n.xz, bend);
    }

    vec4 world = modelMatrix * vec4(q + drift, 1.0);
    vNormalW = normalize(mat3(modelMatrix) * n);
    vRest = position;
    vColor = pigment;
    vWorld = world.xyz;
    vMask = F.y;
    gl_Position = projectionMatrix * viewMatrix * world;
}
`;
