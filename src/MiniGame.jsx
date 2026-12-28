import { useEffect, useRef, useState } from 'react'
import * as T from 'three'
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import './mini.css'

// The visitor draws a road from the sawmill to a street in ruins. Trucks take it by themselves; every load of lumber puts one house back.
const FILES = ['mill', 'truck', 'trees', 'ruins', 'war', ...[0, 1, 2, 3, 4, 5].map(i => 'house' + i)]   // public/models/mini
const M = 20                                    // a tile, metres: the game's own
const W = 10, H = 6
const GATE = [3, 3], TOWN = [6, 2]              // the road's two ends
const STREET = [[6, 2], [7, 2], [8, 2], [9, 2]]
const LOTS = [[7, 3], [7, 1], [8, 3], [8, 1], [9, 1], [9, 3]]
const LAKE = new Set(['4,2', '5,2', '4,3', '5,3', '4,1'])
const WOODS = ['0,0', '1,0', '2,0', '4,0', '6,0', '7,0', '8,0', '9,0', '0,1', '2,1', '6,1', '0,5', '1,5', '3,5', '4,5', '6,4', '6,5', '7,5', '8,5', '9,5', '9,4', '2,5']
const RUINS = ['Old_House_Ruin_A', 'Old_Cottage_Ruin_A', 'Old_House_Ruin_B', 'Old_Cottage_Ruin_B']
const DATES = [['July', 1945], ['October', 1945], ['March', 1946], ['September', 1946], ['May', 1947], ['November', 1947], ['June', 1948]]
const key = (x, y) => `${x},${y}`
const at = (x, y) => new T.Vector3((x - (W - 1) / 2) * M, 0, (y - (H - 1) / 2) * M)
const free = (x, y) => x >= 0 && y >= 0 && x < W && y < H && !(x < 3 && y > 1 && y < 5) && !LAKE.has(key(x, y)) &&
  !LOTS.some(l => l[0] === x && l[1] === y) && !(x > 6 && y === 2)

/** One mesh a model: the materials' colours go into the vertices. */
function bake(root, mat, skip) {
  root.updateMatrixWorld(true)
  const inv = root.matrixWorld.clone().invert(), parts = []
  root.traverse(o => {
    if (!o.isMesh || skip?.(o)) return
    const g = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone(), n = g.attributes.position.count
    const c = new Float32Array(n * 3), v = o.material.vertexColors && g.attributes.color, k = o.material.color
    for (let i = 0; i < n; i++) { c[i * 3] = k.r * (v ? v.getX(i) : 1); c[i * 3 + 1] = k.g * (v ? v.getY(i) : 1); c[i * 3 + 2] = k.b * (v ? v.getZ(i) : 1) }
    const out = new T.BufferGeometry()
    out.setAttribute('position', g.attributes.position); out.setAttribute('normal', g.attributes.normal); out.setAttribute('color', new T.BufferAttribute(c, 3))
    parts.push(out.applyMatrix4(inv.clone().multiply(o.matrixWorld)))
  })
  const geo = mergeGeometries(parts);
  const m = new T.Mesh(geo, mat); m.castShadow = m.receiveShadow = true
  return m
}

/** The middle of the road through the tiles: straight across a tile, a quarter curve in a corner. */
function centre(tiles) {
  const p = tiles.map(t => at(...t)), out = []
  for (let i = 0; i < p.length; i++) {
    const a = i ? p[i - 1].clone().lerp(p[i], .5) : null, b = i < p.length - 1 ? p[i].clone().lerp(p[i + 1], .5) : null
    if (!a || !b) { if (a) out.push(a, p[i]); else if (b) out.push(p[i], b); continue }
    const turn = Math.abs((b.x - a.x) * (b.z - a.z)) > 1
    for (let k = 0; k <= (turn ? 8 : 1); k++) { const t = turn ? k / 8 : k; out.push(a.clone().multiplyScalar((1 - t) ** 2).addScaledVector(p[i], 2 * t * (1 - t)).addScaledVector(b, t * t)) }
  }
  return out.filter((q, i) => !i || q.distanceTo(out[i - 1]) > .01)
}
const sides = pts => pts.map((p, i) => { const d = pts[Math.min(i + 1, pts.length - 1)].clone().sub(pts[Math.max(i - 1, 0)]).normalize(); return new T.Vector3(-d.z, 0, d.x) })   // to the right

function ribbon(pts, half, y) {
  const s = sides(pts), v = [], ix = []
  pts.forEach((p, i) => { v.push(p.x - s[i].x * half, y, p.z - s[i].z * half, p.x + s[i].x * half, y, p.z + s[i].z * half); if (i) { const a = i * 2; ix.push(a - 2, a - 1, a, a - 1, a + 1, a) } })
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(v, 3)); g.setIndex(ix); g.computeVertexNormals()
  return g
}
/** The lap a truck drives: out on the right, round the turning circle, back on the other side. */
function lap(tiles) {
  const c = centre(tiles).slice(1, -1), s = sides(c), lane = 2.9, R = 5.6
  const out = c.map((p, i) => p.clone().addScaledVector(s[i], lane)), back = c.map((p, i) => p.clone().addScaledVector(s[i], -lane)).reverse()
  const loop = (end, mid) => {                 // from the right lane round the far side to the left one
    const d = mid.clone().sub(end).normalize(), r = new T.Vector3(-d.z, 0, d.x), o = []
    for (let k = 0; k <= 12; k++) { const a = -.5 + (Math.PI + 1) * k / 12; o.push(mid.clone().addScaledVector(r, Math.cos(a) * R).addScaledVector(d, Math.sin(a) * R)) }
    return o
  }
  const far = loop(c[c.length - 1], at(...tiles[tiles.length - 1])), near = loop(c[0], at(...tiles[0]))
  const pts = [...out, ...far, ...back, ...near], curve = new T.CatmullRomCurve3(pts, true, 'centripetal')
  curve.arcLengthDivisions = 900
  const len = curve.getLength(), arc = i => { const n = curve.getLengths(); return n[Math.round(i / pts.length * (n.length - 1))] }
  return { curve, len, drop: arc(out.length + 6), load: arc(out.length + far.length + back.length + 6) }
}

function world(el, on) {
  const r = new T.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' })
  r.setPixelRatio(Math.min(devicePixelRatio, 2)); r.shadowMap.enabled = true; r.shadowMap.type = T.PCFShadowMap
  el.appendChild(r.domElement)
  const scene = new T.Scene(), cam = new T.PerspectiveCamera(20, 1, 20, 2400), still = matchMedia('(prefers-reduced-motion: reduce)').matches
  scene.add(new T.HemisphereLight('#ffffff', '#a9b48f', 2.1))
  const sun = new T.DirectionalLight('#fff1da', 2.7); sun.position.set(-90, 170, 70); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); sun.shadow.normalBias = .25
  Object.assign(sun.shadow.camera, { left: -150, right: 150, top: 120, bottom: -120, near: 10, far: 420 }); scene.add(sun)
  const lam = (c, o) => new T.MeshLambertMaterial({ color: c, ...o }), paint = new T.MeshLambertMaterial({ vertexColors: true })
  const flat = (c, n) => lam(c, { polygonOffset: true, polygonOffsetFactor: -n, polygonOffsetUnits: -n * 2 })
  const mats = { verge: flat('#b99a67', 1), road: flat('#77706d', 2), dash: flat('#e9e6dc', 3), plot: flat('#8ea94a', 1), red: flat('#d2443f', 2) }
  const add = (g, m, p = scene) => { const q = new T.Mesh(g, m); q.receiveShadow = true; p.add(q); return q }

  // the board
  const soil = add(new T.BoxGeometry(W * M + 8, 9, H * M + 8), lam('#7b5a3c')); soil.position.y = -5.3
  for (let x = 0; x < W; x++) for (let y = 0; y < H; y++) if (!LAKE.has(key(x, y))) {
    const e = [x === 0, x === W - 1, y === 0, y === H - 1].map(b => b ? 4 : 0), g = add(new T.BoxGeometry(M + e[0] + e[1], .9, M + e[2] + e[3]), lam((x * 7 + y * 5) % 3 ? '#67a51d' : '#6cab20'))
    g.position.copy(at(x, y)).add(new T.Vector3((e[1] - e[0]) / 2, -.45, (e[3] - e[2]) / 2))
  }
  const pool = add(new T.PlaneGeometry(2.4 * M, 3.4 * M), lam('#33b6c6')); pool.rotation.x = -Math.PI / 2; pool.position.copy(at(4.5, 2)).setY(-.75)

  // ground marks at the two ends: rings that lie on the grass
  const ring = p => { const q = add(new T.RingGeometry(6.4, 8.2, 48), new T.MeshBasicMaterial({ color: '#fff3dc', transparent: true, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -8, depthWrite: false })); q.rotation.x = -Math.PI / 2; q.position.copy(at(...p)).setY(.06); return q }
  const rings = [ring(GATE), ring(TOWN)]

  const roadG = new T.Group(); scene.add(roadG)
  const disc = (p, rad, m, y, par) => { const q = add(new T.CircleGeometry(rad, 40), m, par); q.rotation.x = -Math.PI / 2; q.position.copy(at(...p)).setY(y) }
  let tiles = [GATE], joined = false, bad = 0
  const pave = () => {
    roadG.traverse(o => o.geometry?.dispose()); roadG.clear()
    const strip = (t, a, b) => {
      const c = centre(t)
      if (c.length > 1) {
        add(ribbon(c, 7.2, .04), mats.verge, roadG); add(ribbon(c, 5.9, .08), mats.road, roadG)
        const q = new T.CatmullRomCurve3(c, false, 'centripetal'), L = q.getLength(), n = Math.floor(L / 9)
        for (let i = 1; i < n; i++) { const u = i / n, d = add(new T.PlaneGeometry(3.4, .5), mats.dash, roadG), v = q.getTangentAt(u); d.rotation.set(-Math.PI / 2, 0, -Math.atan2(v.z, v.x)); d.position.copy(q.getPointAt(u)).setY(.12) }
      }
      for (const [p, k] of [[t[0], a], [t[t.length - 1], b]]) { disc(p, k ? 9.6 : 7.2, mats.verge, .04, roadG); disc(p, k ? 8.6 : 5.9, mats.road, .08, roadG) }
    }
    if (joined) strip([...tiles, ...STREET.slice(1)], true, true)
    else { strip(tiles, true, false); strip(STREET, false, true) }
    for (const [k, t] of trees) t.want = tiles.some(q => key(...q) === k) ? 0 : 1
    rings[0].visible = tiles.length < 2; rings[1].visible = !joined
    ask()
  }

  const trees = new Map(), lots = [], trucks = [], puffs = [], springs = []
  let model = {}, path = null, done = 0, sent = 0, last = 0, raf = 0, seen = true, dead = false, hint = 0, time = 0
  const spring = (o, to, wait = 0) => springs.push({ o, to, v: 0, s: o.scale.y, wait })
  const puff = (p, n, c = '#d9cbb0', size = 3) => { if (!still) for (let i = 0; i < n; i++) { const q = new T.Mesh(new T.IcosahedronGeometry(1, 0), lam(c, { transparent: true })); const a = Math.random() * 6.3; q.position.copy(p).add(new T.Vector3(Math.cos(a) * 7, 1, Math.sin(a) * 7)); scene.add(q); puffs.push({ q, a, t: 0, size: size * (.5 + Math.random() * .6) }) } }

  const loader = new GLTFLoader()
  Promise.all(FILES.map(async n => { model[n] = (await loader.loadAsync(`./models/mini/${n}.glb`)).scene })).then(() => {
    if (dead) return
    const mill = bake(model.mill, paint); mill.position.copy(at(1, 3)); mill.rotation.y = -Math.PI / 2; scene.add(mill)
    LOTS.forEach((l, i) => {
      const g = new T.Group(); g.position.copy(at(...l)); g.rotation.y = l[1] < 2 ? 0 : Math.PI; scene.add(g)
      const ruin = new T.Group(), take = (m, n, x = 0, z = 0, a = 0) => { const o = model[m].getObjectByName(n); if (!o) throw Error(n); o.position.set(0, 0, 0); const q = bake(o, paint); q.position.set(x, .12, z); q.rotation.y = a; ruin.add(q) }
      const ash = new T.Mesh(new T.PlaneGeometry(M - .6, M - .6), flat('#6d6153', 1)); ash.rotation.x = -Math.PI / 2; ash.position.y = .05; ash.receiveShadow = true; ruin.add(ash)
      take('ruins', RUINS[i % 4]); take('war', 'Burnt_Tree_' + 'ABC'[i % 3], i % 2 ? 8 : -8, -7, i)
      const house = bake(model['house' + i], paint); house.visible = false; g.add(ruin, house)
      lots.push({ g, ruin, house })
    })
    const kinds = ['Large_Birch', 'Large_Oak', 'Large_Spruce', 'Medium_Birch', 'Medium_Oak', 'Medium_Spruce'].map(n => { const o = model.trees.getObjectByName(n); o.position.set(0, 0, 0); return bake(o, paint) })
    let s = 11; const rnd = () => (s = s * 16807 % 2147483647) / 2147483647
    for (const k of WOODS) {
      const g = new T.Group(), n = 3 + Math.floor(rnd() * 3); g.position.copy(at(...k.split(',').map(Number)))
      for (let i = 0; i < n; i++) { const t = kinds[Math.floor(rnd() * 6)].clone(), a = i / n * 6.28 + rnd(); t.position.set(Math.cos(a) * 5.6, 0, Math.sin(a) * 5.6); t.rotation.y = rnd() * 6; t.scale.setScalar(.62 + rnd() * .3); g.add(t) }
      g.want = 1; trees.set(k, g); scene.add(g)
    }
    const root = model.truck; for (const n of ['load_logs', 'load_steel']) root.getObjectByName(n)?.removeFromParent()
    const wheel = /^wheel_/, up = (o, f) => { for (; o; o = o.parent) if (f(o.name)) return true; return false }
    const wheels = []; root.traverse(o => { if (wheel.test(o.name) && !wheel.test(o.parent.name)) wheels.push(o) })
    root.getObjectByName('load_lumber').scale.set(1, 1, 1)   // the game's file keeps the loads folded to nothing
    model.body = bake(root, paint, o => up(o, n => wheel.test(n) || n === 'load_lumber')); model.load = bake(root.getObjectByName('load_lumber'), paint)
    model.wheels = wheels.map(w => { const p = w.getWorldPosition(new T.Vector3()), m = bake(w, paint); m.position.copy(p); return m })
    pave(); el.dataset.ready = '1'; ask()
  })

  const send = () => {
    const g = new T.Group(), b = new T.Group(), load = model.load.clone(), wheels = model.wheels.map(w => w.clone()); b.add(model.body.clone(), load, ...wheels); b.scale.setScalar(1.6); b.position.y = .1; g.add(b); scene.add(g)
    g.userData.s = path.load + 1; trucks.push({ g, load, wheels, s: path.load + 1, v: 0, full: true, wait: .3 }); sent++
  }
  const deliver = tr => {
    tr.full = false; tr.load.visible = false
    if (done >= lots.length) return
    const l = lots[done++]; puff(l.g.position, 16)
    l.ruin.visible = false; l.house.visible = true; l.house.scale.y = still ? 1 : .05; if (!still) spring(l.house, 1)
    on.done(done)
  }
  const drive = dt => {
    const gap = 26
    for (const t of trucks) {
      if ((t.wait -= dt) > 0) continue
      const stop = t.full ? path.drop : path.load, left = (stop - t.s + path.len) % path.len
      const ahead = Math.min(...trucks.filter(o => o !== t).map(o => (o.g.userData.s - t.s + path.len) % path.len), 1e9) - gap
      const room = Math.min(left, ahead), top = Math.min(46, Math.sqrt(Math.max(0, 2 * 30 * room)) + 2)
      t.v = ahead <= 0 ? 0 : Math.min(top, t.v + 24 * dt)
      const step = Math.min(t.v * dt, left); t.s = (t.s + step) % path.len; t.wheels.forEach(w => { w.rotation.z -= step / .75 })
      if (left - step < .05) { t.v = 0; t.wait = .7; if (t.full) deliver(t); else { t.full = true; t.load.visible = true } }
    }
    for (const t of trucks) {
      t.g.userData.s = t.s
      const a = path.curve.getPointAt(((t.s - 3.4) / path.len + 1) % 1), b = path.curve.getPointAt(((t.s + 2.4) / path.len) % 1)   // the axles on the road, so the body turns as a truck
      t.g.position.copy(a).lerp(b, .58).setY(.1); t.g.rotation.y = -Math.atan2(b.z - a.z, b.x - a.x)
    }
    if (sent < 3 && done >= sent && trucks.every(t => (t.s - path.load + path.len) % path.len > gap + 6)) send()
  }

  // the camera frames the whole board, whatever the window's shape
  let tall = false
  const frame = () => {
    const w = el.clientWidth, h = el.clientHeight; if (!w || !h) return
    r.setSize(w, h, false); cam.aspect = w / h; tall = w / h < .8
    const yaw = tall ? -1.27 : -.3, el2 = tall ? .86 : .72, dir = new T.Vector3(Math.sin(yaw) * Math.cos(el2), Math.sin(el2), Math.cos(yaw) * Math.cos(el2))
    cam.position.copy(dir).multiplyScalar(1000); cam.lookAt(0, 0, 0); cam.updateMatrixWorld(); cam.updateProjectionMatrix()
    const c = [-1, 1].flatMap(a => [-1, 1].map(b => new T.Vector3(a * (W * M / 2 + 4), 0, b * (H * M / 2 + 4)))), t = Math.tan(cam.fov * Math.PI / 360)
    // on a phone the board keeps clear of the title above and the buttons below, whatever the browser's bars leave
    const edge = q => el.parentElement.querySelector(q).getBoundingClientRect(), top0 = el.getBoundingClientRect().top
    const box = tall ? { x: 1.3, y0: 1 - 2 * (edge('.mini-date').top - top0 - 6) / h, y1: 1 - 2 * (edge('.mini-copy').bottom - top0 + h * .035) / h } : { x: .97, y0: -.97, y1: Math.min(.86, 1 - 140 / h) }
    let lo = 200, hi = 2200
    const fit = d => { cam.position.copy(dir).multiplyScalar(d); cam.updateMatrixWorld(); const q = c.map(p => p.clone().project(cam)); return Math.max(...q.map(p => Math.abs(p.x))) < box.x && Math.max(...q.map(p => p.y)) - Math.min(...q.map(p => p.y)) < box.y1 - box.y0 }
    for (let i = 0; i < 24; i++) { const m = (lo + hi) / 2; fit(m) ? hi = m : lo = m }
    fit(hi); const q = c.map(p => p.clone().project(cam).y), mid = (Math.max(...q) + Math.min(...q)) / 2 - (box.y0 + box.y1) / 2
    cam.position.addScaledVector(new T.Vector3(0, 1, 0).applyQuaternion(cam.quaternion), mid * t * hi)
    ask()
  }

  const tick = now => {
    raf = 0; if (dead || !seen) { last = 0; return }
    const dt = Math.min(.05, last ? (now - last) / 1000 : .016); last = now; time += dt
    for (const g of trees.values()) if (Math.abs(g.scale.x - g.want) > .002) { g.scale.setScalar(Math.max(.001, g.scale.x + (g.want - g.scale.x) * Math.min(1, dt * 14))); g.visible = g.scale.x > .01 }
    for (let i = springs.length; i--;) { const p = springs[i], n = 2; for (let k = 0; k < n; k++) { p.v += ((p.to - p.s) * 130 - p.v * 11) * dt / n; p.s += p.v * dt / n } p.o.scale.y = Math.max(.02, p.s); if (Math.abs(p.v) < .01 && Math.abs(p.to - p.s) < .002) { p.o.scale.y = p.to; springs.splice(i, 1) } }
    for (let i = puffs.length; i--;) { const p = puffs[i]; p.t += dt / 1.1; if (p.t >= 1) { scene.remove(p.q); p.q.geometry.dispose(); p.q.material.dispose(); puffs.splice(i, 1); continue } p.q.position.x += Math.cos(p.a) * 9 * dt * (1 - p.t); p.q.position.z += Math.sin(p.a) * 9 * dt * (1 - p.t); p.q.position.y += 7 * dt; p.q.scale.setScalar(p.size * Math.sin(Math.min(1, p.t * 1.6) * Math.PI / 2)); p.q.material.opacity = .85 * (1 - p.t * p.t) }
    if (joined && path) drive(dt)
    rings.forEach((q, i) => { const k = still ? 1 : 1 + Math.sin(time * 3.4 - i) * .1; q.scale.setScalar(k); q.material.color.set(bad > time ? '#d2443f' : '#fff3dc') })
    r.render(scene, cam); ask()
  }
  const ask = () => { if (!raf && !dead) raf = requestAnimationFrame(tick) }

  // drawing
  const ray = new T.Raycaster(), plane = new T.Plane(new T.Vector3(0, 1, 0), 0), hit = new T.Vector3(); let pen = false
  const tile = e => { const b = el.getBoundingClientRect(); ray.setFromCamera(new T.Vector2((e.clientX - b.left) / b.width * 2 - 1, 1 - (e.clientY - b.top) / b.height * 2), cam); if (!ray.ray.intersectPlane(plane, hit)) return null; return [Math.round(hit.x / M + (W - 1) / 2), Math.round(hit.z / M + (H - 1) / 2)] }
  const grab = q => q && !joined && model.body && tiles.findIndex(t => Math.max(Math.abs(t[0] - q[0]), Math.abs(t[1] - q[1])) <= (t === tiles[tiles.length - 1] ? 1 : 0))
  const step = (x, y) => {
    const i = tiles.findIndex(t => t[0] === x && t[1] === y)
    if (i >= 0) { if (i < tiles.length - 1) { tiles = tiles.slice(0, i + 1); return true } return true }
    if (!free(x, y)) { bad = time + .35; return false }
    tiles.push([x, y]); if (trees.has(key(x, y))) puff(at(x, y), 5, '#5f9a2c', 2)
    if (x === TOWN[0] && y === TOWN[1]) { joined = true; pen = false; path = lap([...tiles, ...STREET.slice(1)]); on.joined(); send() }
    return true
  }
  const reach = q => {                         // tile by tile towards the pointer; round a corner if the straight way is shut
    let moved = false
    for (let n = 0; n < 30 && !joined; n++) {
      const [x, y] = tiles[tiles.length - 1], dx = q[0] - x, dy = q[1] - y; if (!dx && !dy) break
      const a = [x + Math.sign(dx), y], b = [x, y + Math.sign(dy)], order = Math.abs(dx) >= Math.abs(dy) ? [a, b] : [b, a]
      const go = order.find(t => (t[0] !== x || t[1] !== y) && (free(...t) || tiles.some(o => o[0] === t[0] && o[1] === t[1]))); if (!go) { bad = time + .35; break }
      step(...go); moved = true
    }
    if (moved) pave()
  }
  const down = e => { const q = tile(e), i = grab(q); if (typeof i !== 'number' || i < 0) return; pen = true; el.setPointerCapture(e.pointerId); if (i < tiles.length - 1) { tiles = tiles.slice(0, i + 1); pave() } on.pen() }
  const move = e => { if (!pen) return; const q = tile(e); if (q) reach([Math.max(0, Math.min(W - 1, q[0])), Math.max(0, Math.min(H - 1, q[1]))]) }
  const up = () => { pen = false }
  const touch = e => { const t = e.touches[0], i = grab(tile(t)); if (typeof i === 'number' && i >= 0 && e.cancelable) e.preventDefault() }   // a finger on the road draws, anywhere else it scrolls the page
  el.addEventListener('pointerdown', down); el.addEventListener('pointermove', move); el.addEventListener('pointerup', up); el.addEventListener('pointercancel', up); el.addEventListener('touchstart', touch, { passive: false })
  const ro = new ResizeObserver(frame); ro.observe(el)
  const io = new IntersectionObserver(([x]) => { seen = x.isIntersecting; ask() }); io.observe(el)

  return {
    auto() {                                   // for the keyboard, and for whoever only wants to look
      if (joined || !model.body) return; clearInterval(hint)
      const way = [[3, 4], [4, 4], [5, 4], [6, 4], [6, 3], [6, 2]]; tiles = [GATE]; pave(); on.pen()
      hint = setInterval(() => { if (joined || !way.length) return clearInterval(hint); step(...way.shift()); pave() }, still ? 0 : 110)
    },
    again() {
      clearInterval(hint); trucks.splice(0).forEach(t => scene.remove(t.g)); springs.length = 0; done = sent = 0; path = null; joined = false; tiles = [GATE]
      lots.forEach(l => { l.ruin.visible = true; l.house.visible = false; l.house.scale.y = 1 }); pave()
    },
    spot: (x, y) => { const p = at(x, y).project(cam), b = el.getBoundingClientRect(); return [b.left + (p.x + 1) / 2 * b.width, b.top + (1 - p.y) / 2 * b.height] },
    end() { dead = true; clearInterval(hint); cancelAnimationFrame(raf); ro.disconnect(); io.disconnect(); r.dispose(); r.domElement.remove(); for (const [n, f] of [['pointerdown', down], ['pointermove', move], ['pointerup', up], ['pointercancel', up], ['touchstart', touch]]) el.removeEventListener(n, f) },
  }
}

export default function MiniGame({ cta }) {
  const box = useRef(null), api = useRef(null)
  const [state, set] = useState('draw'), [n, setN] = useState(0), [fail, setFail] = useState(false)
  useEffect(() => {
    try { api.current = world(box.current, { pen() {}, joined: () => set('run'), done: k => { setN(k); if (k === LOTS.length) set('end') } }) } catch { setFail(true); return }
    if (location.hash === '#test') window.mini = api.current
    return () => api.current.end()
  }, [])
  if (fail) return null
  const title = { draw: 'Draw a road to the ruins', run: 'The lumber is on its way', end: 'You put a street back' }[state]
  return (
    <section className="mini">
      <div className="mini-view" ref={box} role="img" aria-label="A sawmill, a lake and a street in ruins. A road between them brings the lumber that rebuilds the houses." />
      <div className="mini-copy" aria-live="polite"><h2 className="mini-in" key={state}>{title}</h2></div>
      <div className="mini-date"><span>{DATES[n][0]}</span><b>{DATES[n][1]}</b></div>
      <div className="mini-acts">
        {state === 'draw' && <button className="btn ghost" onClick={() => api.current.auto()}>Draw it for me</button>}
        {state === 'end' && cta}
        {state !== 'draw' && <button className="btn ghost" onClick={() => { api.current.again(); setN(0); set('draw') }}>Another road</button>}
      </div>
    </section>
  )
}
