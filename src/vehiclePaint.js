import * as T from 'three'

// The game's own vehicle paint (VehicleLit.shader): sheet metal with seams and rivets, planks, rubber, coal, rust and road dirt,
// drawn from each part's place in metres, so the models need no UVs. What a part is made of: 0 plain, 1 paint, 2 steel, 3 bright
// metal, 4 tyre, 5 rim, 6 bare steel, 7 lumps, 9 timber, 10 canvas, 11 paint in panels up to the roof, 14 logs,
// 15 a beam, 16 a window of a bus and 17 a head lamp, both lit in the evening.
const N = 512, LAYERS = 5   // timber, dirt, paint, steel, lumps: tone on the left, mask on the right

export async function loadMetal(url) {
  const img = new Image(); img.src = url; await img.decode()
  const c = document.createElement('canvas'); c.width = N * 2; c.height = N * LAYERS
  const x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(img, 0, 0)
  const s = x.getImageData(0, 0, c.width, c.height).data, d = new Uint8Array(N * N * LAYERS * 2)
  for (let l = 0; l < LAYERS; l++) for (let v = 0; v < N; v++) for (let u = 0; u < N; u++) {
    const o = ((l * N + v) * N + u) * 2, r = (l * N + N - 1 - v) * N * 2
    d[o] = s[(r + u) * 4]; d[o + 1] = s[(r + u + N) * 4]
  }
  const t = new T.DataArrayTexture(d, N, N, LAYERS)
  Object.assign(t, { format: T.RGFormat, wrapS: T.RepeatWrapping, wrapT: T.RepeatWrapping, minFilter: T.LinearMipmapLinearFilter, magFilter: T.LinearFilter, generateMipmaps: true, anisotropy: 8, needsUpdate: true })
  return t
}

/** The engines and the old bus came with colours alone: the colour tells the part, as VehicleLook.OfRail does. */
function kindsByColour(geo, { wheel, coal, rail }) {
  const c = geo.attributes.color, n = geo.attributes.position.count, k = new Float32Array(n), q = new T.Color()
  for (let i = 0; i < n; i++) {
    if (c) q.setRGB(c.getX(i), c.getY(i), c.getZ(i)).convertLinearToSRGB(); else q.setRGB(.2, .6, .5)
    const { r, g, b } = q, light = Math.max(r, g, b)
    k[i] = (coal ? 7 : wheel ? (!rail && light < .33 ? 4 : 5)
      : c && r > .85 && g > .7 && b < .55 ? 17
      : c && (b > r * 1.25 && b > g || r > .7 && (g < .35 || g > .7 && b < .55)) ? 0
      : light < .33 ? 2 : !rail && Math.min(r, g, b) > .6 && Math.max(r, g, b) - Math.min(r, g, b) < .06 ? 3 : rail ? 11 : 1) / 32
  }
  geo.setAttribute('_kind', new T.BufferAttribute(k, 1))
}

const VERT = `
attribute float _kind; varying float vKind; varying vec3 vAt, vFace; uniform vec3 uFrom; uniform float uSize;`
const FRAG = `
varying float vKind; varying vec3 vAt, vFace; uniform highp sampler2DArray uMetal; uniform float uAge, uRail; uniform vec2 uOwn;
vec2 lay(int l, vec2 p, float size) { return texture(uMetal, vec3(p / size, float(l))).rg; }
float clearAt(float period, float w) { return clamp((period / max(w, 1e-5) - 2.) * .5, 0., 1.); }
const vec3 DUST = vec3(.25, .185, .115), RUST = vec3(.20, .065, .022);
float eaten(float first, float share) { float t = mix(.98, .5, clamp(share, 0., 1.)); return smoothstep(t, t + .09, first) * step(.01, share); }
float facet(vec2 p) {
  p += .22 * sin(p.yx * 2.3 + vec2(.7, 2.1));
  vec2 s = vec2(p.x + p.y * .577, p.y * 1.155), f = floor(s), r = s - f;
  return fract(sin(dot(vec3(f, step(1., r.x + r.y)), vec3(12.9898, 78.233, 37.719))) * 43758.5453);
}
vec3 car(inout vec3 c, vec3 q, vec3 n, int kind) {
  if (uRail > .5) q.y -= .6;
  float dirt = 1. - exp(-5. * uAge), rust = 1.7 * smoothstep(.2, 1.1, uAge), fade = clamp(uAge, 0., 1.);
  vec3 a = abs(n); bool top = a.y > .72, side = !top && a.z >= a.x;
  vec2 p = top ? q.xz : side ? q.xy : vec2(q.z + 3.3, q.y), t, lean = vec2(0.);
  float w = max(fwidth(q.x) + fwidth(q.z), fwidth(q.y)), smooth_ = .1;
  if (kind == 4) {
    float r = length(q.xy), turn = atan(q.y, q.x) / 6.2832; vec2 g = textureLod(uMetal, vec3(vec2(turn * 5., r + q.z) / 5., 1.), 2.).rg;
    if (a.z < .6) { vec2 k = vec2(turn * 44. + abs(q.z) * 3., abs(q.z)); float cut = smoothstep(.36, .46, abs(fract(k.x) - .5)); c *= mix(.8, mix(1.25, .35, cut), clearAt(.11, w) * smoothstep(.35, .15, a.z)); }
    else { float ring = smoothstep(.3, .5, abs(fract(r / .085) - .5)); c *= mix(1., 1.15 - .4 * ring, clearAt(.085, w)); }
    c = mix(c, DUST, clamp(.16 + .55 * (g.r - .42), 0., 1.) * .9 * dirt); return vec3(0., 0., .05);
  }
  if (kind == 5) { vec2 g = lay(3, p + 1.7, 2.); c = mix(c * g.r * 2., RUST, eaten(g.g, rust * .35) * .7); c = mix(c, DUST, .24 * dirt); return vec3(0., 0., .3); }
  if (kind == 7) { t = lay(4, p, 3.2); c *= mix(1., t.r * 2., clearAt(.12, w)); return vec3(0., 0., .08); }
  if (kind == 15) { vec2 g = lay(1, p * 1.6 + uOwn, 5.); c *= mix(1., g.r * 2., .8 * clearAt(.2, w)); return vec3(0., 0., .08); }
  if (kind == 14) {
    if (a.x > .7) { vec2 g = lay(1, q.zy * 1.7 + 3., 5.); c *= .80 + .5 * g.r; return vec3(0., 0., .05); }
    vec2 g = lay(1, vec2(q.x * .35, (q.y + q.z) * 2.6), 5.); c *= mix(1., g.r * 2., .9 * clearAt(.2, w)) * .95; return vec3(0., (g.r - .5) * .8, .05);
  }
  if (kind == 9) { t = lay(0, p, 7.); c = mix(c * t.r * 2., c * .45, t.g * .5); }
  else if (kind == 10) { float f = q.x / .9 * 6.2832; c *= 1. + .07 * cos(f); lean.x = .16 * sin(f); }
  else if (kind == 6 || kind == 2) { t = lay(3, p + uOwn, 9.); c = mix(c * t.r * 2., RUST * t.r * 2., eaten(t.g, rust * (kind == 6 ? .6 : .4)) * .85); smooth_ = .2; }
  else if (kind == 3) { t = lay(2, p, 8.); c *= mix(1., t.r * 2., .6); smooth_ = .4; }
  else {
    t = lay(2, p + uOwn, 9.);
    c = mix(c, dot(c, vec3(.3, .6, .1)) * .6 + c * .55 + .02, .45 * fade);
    c = mix(c * t.r * 2., RUST, clamp(t.g * (top ? .4 : .8) * rust, 0., 1.));
    vec2 bloom = lay(3, p * 1.2 + uOwn + 4.1, 9.);
    c = mix(c, RUST * bloom.r * (top ? 1.1 : 2.), eaten(bloom.g, (rust - .3) * (top ? .25 : .8 * (1. - smoothstep(.7, 3.8, q.y)))) * .85);
    float gloss = mix(1., .25, clamp(uAge * 1.6, 0., 1.)); smooth_ = mix(.2, .55, gloss);
    c *= .89 + .22 * facet(p / .7 + uOwn);
    if (top) {
      float rib = (fract(q.z / .62 + .5) - .5) * .62, up = (1. - smoothstep(.045, .10, abs(rib))) * clearAt(.3, w);
      lean.y += sign(rib) * up * smoothstep(0., .05, abs(rib)) * .5; c *= 1. + .10 * up * gloss;
      c += (.035 + .04 * smoothstep(-.9, .9, (t.r - .5) * 6.)) * gloss;
    } else {
      float skyline = 1.75 + (t.r - .5) * 1.4, sky = smoothstep(-.06, .10, q.y - skyline), high = smoothstep(0., 1.8, q.y - skyline);
      c = c * mix(1., mix(.70, 1.08, sky), gloss * .9 + .1) + sky * mix(.085, .015, high) * gloss;
    }
  }
  vec2 g = lay(1, p + uOwn + 2.3, 5.), g2 = lay(1, p * 1.3 + uOwn + 7.7, 16.);
  if (top) c = mix(c, c * mix(1.25, .72, smoothstep(.4, .75, dot(c, vec3(.3, .6, .1)))) + DUST * .16, clamp(.45 + 1.1 * (g2.r - .5) + .5 * (g.r - .5), 0., 1.) * dirt);
  else {
    float low = 1. - smoothstep(.55, 2.1, q.y + (g.r - .5) * 1.6 + (g2.r - .5) * .9);
    c = mix(c, DUST * mix(.75, 1.1, g.r), .75 * low * dirt); c *= 1. - .36 * dirt * g.g * smoothstep(.5, 1.8, q.y); smooth_ *= 1. - .8 * low * dirt;
  }
  c *= mix(.66, 1., smoothstep(.3, 1.5, q.y));
  return vec3(lean, smooth_);
}`

/** Dresses one vehicle that already stands in its holder; age: 0 new, 1 at the end of its life. */
export function paintVehicle(holder, { metal, rail, age, own }) {
  holder.updateMatrixWorld(true)
  const base = new T.Vector3().setFromMatrixPosition(holder.matrixWorld), box = new T.Box3(), mid = new T.Vector3()
  holder.traverse(o => {
    if (!o.isMesh || !o.visible) return
    const label = `${o.name} ${o.parent?.name}`, wheel = /_w\d-?1$/.test(o.name) || /wheel|rod/i.test(o.name)
    if (/glass|light|indicator|pantograph/i.test(`${label} ${o.material.name}`)) return
    if (!o.geometry.attributes._kind) { o.geometry = o.geometry.clone(); kindsByColour(o.geometry, { wheel, coal: /load_coal/i.test(o.name), rail }) }
    const from = wheel ? box.setFromObject(o).getCenter(mid).clone() : base.clone(), m = o.material = o.material.clone()
    const u = { uMetal: { value: metal }, uAge: { value: age }, uRail: { value: rail ? 1 : 0 }, uOwn: { value: new T.Vector2(own * 1.37, own * 2.11) }, uFrom: { value: from }, uSize: { value: rail ? 1 : 1.5 } }   // the game draws road vehicles half as big again
    m.onBeforeCompile = s => {
      Object.assign(s.uniforms, u)
      s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>${VERT}`)
        .replace('#include <project_vertex>', `#include <project_vertex>
  vKind = _kind; vAt = ((modelMatrix * vec4(transformed, 1.)).xyz - uFrom) * uSize; vFace = normalize(mat3(modelMatrix) * objectNormal);`)
      s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>${FRAG}`)
        .replace('#include <color_fragment>', `#include <color_fragment>
  vec3 face = normalize(vFace), look = vec3(0.); int kind = int(vKind * 32. + .5);
  if (kind > 0 && kind < 16) look = car(diffuseColor.rgb, vAt, face, kind);`)
        .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\n  if (kind > 0 && kind < 16) roughnessFactor = 1. - look.z * .8;')
        .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
  if (kind > 0 && kind < 16) { vec3 fa = abs(face); vec3 lu = fa.y > .72 || fa.z >= fa.x ? vec3(1., 0., 0.) : vec3(0., 0., 1.), lv = fa.y > .72 ? vec3(0., 0., 1.) : vec3(0., 1., 0.);
    normal = normalize(normal + (viewMatrix * vec4(lu * look.x + lv * look.y, 0.)).xyz * .8); }`)
        .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
  if (kind == 16) totalEmissiveRadiance += vec3(1., .46, .12) * (abs(face.x) > .6 ? .10 : .62 + .12 * sin(vAt.x * 5.2));
  if (kind == 17) totalEmissiveRadiance += vec3(1., .80, .42) * 1.1;`)
    }
    m.customProgramCacheKey = () => 'vehicle-paint'
  })
}
