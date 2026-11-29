import * as THREE from 'three';
import { Effect, EffectAttribute } from 'postprocessing';

// The film finish: the frame as a camera negative printed to film would show it. Highlights
// bloom red into their surroundings (halation), a faint diffusion softens the brights, the
// grade follows a print stock (lifted, cool blacks; warm, soft highlights), grain clumps
// like silver rather than sparkling per pixel, and the whole picture drifts a fraction of a
// pixel from frame to frame like film in a gate.

const filmFrag = /* glsl */ `
uniform float uGrain, uHalation, uDiffuse, uWeaveX, uWeaveY, uSeed, uVignette;
float lum(vec3 c) { return dot(c, vec3(0.2126, 0.7152, 0.0722)); }
float h21(vec2 p) { return fract(sin(dot(mod(p, 1024.), vec2(127.1, 311.7))) * 43758.5453); }
// value noise: soft clumps rather than single-pixel sparkle
float vnoise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  f = f * f * (3. - 2. * f);
  return mix(mix(h21(i), h21(i + vec2(1., 0.)), f.x), mix(h21(i + vec2(0., 1.)), h21(i + vec2(1., 1.)), f.x), f.y);
}
vec3 tap(vec2 uv) { return texture2D(inputBuffer, uv).rgb; }
void mainImage(const in vec4 inputColor, const in vec2 uv0, out vec4 outputColor) {
  vec2 res = 1. / texelSize;
  // gate weave
  vec2 uv = uv0 + vec2(uWeaveX, uWeaveY) * texelSize;
  vec2 fromC = uv - .5;
  float edge = dot(fromC, fromC);
  // a little lateral colour towards the corners
  vec2 ca = fromC * edge * .006;
  vec3 c = vec3(tap(uv - ca).r, tap(uv).g, tap(uv + ca).b);

  // a wide, soft neighbourhood of the frame: drives halation and diffusion
  float r = res.y / 220.;
  vec3 wide = vec3(0.), hot = vec3(0.);
  for (int i = 0; i < 12; i++) {
    float a = float(i) * 2.39996, d = sqrt(float(i) + .5) / sqrt(12.);
    vec2 o = vec2(cos(a), sin(a)) * d * r * texelSize;
    vec3 s = tap(uv + o);
    wide += s;
    hot += max(s - .62, 0.);
  }
  wide /= 12.; hot /= 12.;
  // halation: light scattered back through the film base glows red-orange round the brights
  c += hot * vec3(1.0, .32, .12) * uHalation;
  // diffusion: brights lift their surroundings a touch, like a mist filter
  c = mix(c, max(c, wide), uDiffuse * smoothstep(.35, .9, lum(wide)));

  // print stock grade (display space): cool, lifted blacks; warm, rolled-off highlights
  vec3 s = clamp(c, 0., 1.);
  float L = lum(s);
  // AgX leaves colour muted: restore body to the mids before printing
  s = clamp(mix(vec3(L), s, 1.4), 0., 1.);
  L = lum(s);
  s = mix(vec3(.016, .02, .026), vec3(1.), s);
  s = mix(s, s * vec3(.93, 1.0, 1.05), (1. - smoothstep(0., .5, L)) * .7);
  s = mix(s, s * vec3(1.07, 1.0, .88), smoothstep(.4, 1., L) * .7);
  // highlights lose a little saturation, as they do on film
  float L2 = lum(s);
  s = mix(s, vec3(L2), smoothstep(.7, 1., L2) * .35);
  // gentle film S-curve on the mids
  s = mix(s, s * s * (3. - 2. * s), .32);

  // vignette: light falloff of a real lens, not a dark ring
  s *= 1. - smoothstep(.15, .75, edge) * uVignette;

  // grain: two sizes of clump, strongest in the mid tones, a little different per channel
  float gs = max(1., res.y / 900.);
  vec2 gp = uv * res / gs + uSeed * vec2(17.13, 31.7);
  vec3 g = vec3(vnoise(gp), vnoise(gp + 7.3), vnoise(gp + 13.1)) * .65 + vec3(vnoise(gp * 2.3 + 3.)) * .35 - .5;
  float mid = 1. - abs(L2 * 2. - 1.) * .7;
  s += g * uGrain * mid;

  outputColor = vec4(clamp(s, 0., 1.), inputColor.a);
}`;

export interface FilmOptions {
  grain?: number;
  /** Red glow round highlights. */
  halation?: number;
  /** Mist-filter softening of the brights. */
  diffuse?: number;
  vignette?: number;
}

export class FilmEffect extends Effect {
  constructor({ grain = 0.05, halation = 0.9, diffuse = 0.25, vignette = 0.3 }: FilmOptions = {}) {
    super('FilmEffect', filmFrag, {
      attributes: EffectAttribute.CONVOLUTION,
      uniforms: new Map<string, THREE.Uniform>([
        ['uGrain', new THREE.Uniform(grain)], ['uHalation', new THREE.Uniform(halation)], ['uDiffuse', new THREE.Uniform(diffuse)],
        ['uVignette', new THREE.Uniform(vignette)], ['uWeaveX', new THREE.Uniform(0)], ['uWeaveY', new THREE.Uniform(0)], ['uSeed', new THREE.Uniform(0)],
      ]),
    });
  }
  /** The film frame being shown: grain and gate weave change once per frame, never within one. */
  set frame(n: number) {
    const u = this.uniforms;
    u.get('uSeed')!.value = n % 997;
    // slow, small drift plus a little frame-to-frame jitter, in pixels
    u.get('uWeaveX')!.value = Math.sin(n * 0.21) * 0.35 + Math.sin(n * 1.73) * 0.12;
    u.get('uWeaveY')!.value = Math.sin(n * 0.17 + 1.3) * 0.5 + Math.sin(n * 2.31) * 0.15;
  }
}
