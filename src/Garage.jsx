import { useEffect, useRef, useState } from 'react'
import { AnimatePresence, motion, useMotionValueEvent } from 'motion/react'
import * as T from 'three'
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js'
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js'
import { loadMetal, paintVehicle } from './vehiclePaint.js'

// A convoy of the game's own models on one road. The page's scroll drives it: the camera walks along it.
const FLEET = [
  { file: 'oldbus', name: 'Old Bus', kind: 'The one the war left you', era: '1945', age: 0.85 },
  { file: 'moraine', name: 'Kranholm Moraine', kind: 'Coal truck with a trailer', era: '1950s' },
  { file: 'tank', name: 'Kranholm Pony', kind: 'Steam engine', era: '1950s', rail: true, lying: true },
  { file: 'halny', name: 'Ostral Halny', kind: 'Timber truck', era: '1950s' },
  { file: 'sirocco', name: 'Ostral Sirocco', kind: 'Express steam engine', era: '1950s', rail: true, lying: true },
  { file: 'libeccio', name: 'Ostral Libeccio', kind: 'Long-distance coach', era: '1950s' },
  { file: 'mistral', name: 'Ostral Mistral', kind: 'Electric engine', era: '1960s', rail: true, lying: true },
  { file: 'tanker', name: 'Tolka Teamster', kind: 'Fuel tanker', era: '1970s' },
  { file: 'marshal', name: 'Tolka Marshal', kind: 'City bus', era: '1970s' },
]
const PAINTS = [['#2fb59a', 'Green'], ['#d8433f', 'Red'], ['#e9a92c', 'Yellow'], ['#3f6fd1', 'Blue'], ['#8a5bc4', 'Purple']]
const RAIL_Z = -6.4, GAP = 7
const lerp = (a, b, t) => a + (b - a) * t
const mat = c => new T.MeshLambertMaterial({ color: c })

function ground(len) {
  const g = new T.Group(), x = len / 2 - 20, w = len + 80
  const box = (sx, sy, sz, px, py, pz, m) => { const b = new T.Mesh(new T.BoxGeometry(sx, sy, sz), m); b.position.set(px, py, pz); b.receiveShadow = true; g.add(b); return b }
  const grass = mat('#67a51d'), soil = mat('#7b5a3c'), kerb = mat('#b9b3a4'), road = mat('#77706d'), dash = mat('#e9e6dc'), ballast = mat('#a79c8b')
  box(w, 1.5, 25.6, x, -0.91, -3, soil); box(w, 0.16, 25.6, x, -0.08, -3, grass)
  box(w, 0.1, 9.4, x, 0, 0, kerb); box(w, 0.1, 7.6, x, 0.03, 0, road)
  box(w, 0.22, 3.4, x, 0.06, RAIL_Z, ballast)
  const n = Math.floor(w / 4), d = new T.InstancedMesh(new T.BoxGeometry(1.7, 0.02, 0.16), dash, n), m = new T.Matrix4()
  for (let i = 0; i < n; i++) d.setMatrixAt(i, m.makeTranslation(x - w / 2 + i * 4, 0.09, 2.3))
  d.receiveShadow = true; g.add(d)
  const k = Math.floor(w / 0.75), s = new T.InstancedMesh(new T.BoxGeometry(0.26, 0.1, 2.5), mat('#6d4f37'), k)
  for (let i = 0; i < k; i++) s.setMatrixAt(i, m.makeTranslation(x - w / 2 + i * 0.75, 0.2, RAIL_Z))
  s.receiveShadow = true; g.add(s)
  for (const z of [-0.74, 0.74]) box(w, 0.13, 0.09, x, 0.3, RAIL_Z + z, mat('#8e8c8a'))
  return g
}

export default function Garage({ progress }) {
  const box = useRef(null), api = useRef(null)
  const [at, setAt] = useState(0)
  const [paint, setPaint] = useState(0)
  const [fail, setFail] = useState(false)

  useEffect(() => {
    let r
    try { r = new T.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' }) } catch { setFail(true); return }
    const el = box.current
    r.setPixelRatio(Math.min(devicePixelRatio, 2)); r.shadowMap.enabled = true; r.shadowMap.type = T.PCFShadowMap
    el.appendChild(r.domElement)
    const scene = new T.Scene(), cam = new T.PerspectiveCamera(24, 1, 1, 260)
    scene.add(new T.HemisphereLight('#ffffff', '#a9b48f', 2.1))
    const sun = new T.DirectionalLight('#fff1da', 2.7); sun.castShadow = true; sun.shadow.mapSize.set(8192, 2048); sun.shadow.normalBias = 0.05
    scene.add(sun, sun.target)
    const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder)
    const cars = [], liveries = [], paintable = []
    let alive = true, raf = 0, visible = true, drag = 0, dragTo = 0, now = -1

    const fit = gltf => {
      const g = gltf.scene
      g.traverse(o => { if (o.isMesh) { o.castShadow = o.receiveShadow = true } })
      return g
    }
    const load = async (f, i) => {
      const body = fit(await loader.loadAsync(`./models/${f.file}.glb`))
      if (!alive) return
      if (f.file === 'oldbus') body.traverse(o => { if (/^Old[_ ]Bus(?!.*Clean)/.test(o.name) && !/Clean/.test(o.name)) o.visible = false })
      const inner = new T.Group(); inner.add(body); if (f.lying) body.rotation.x = -Math.PI / 2
      inner.updateMatrixWorld(true)
      const b = new T.Box3(); inner.traverseVisible(o => { if (o.isMesh) b.expandByObject(o) })
      const c = b.getCenter(new T.Vector3()), size = b.getSize(new T.Vector3())
      inner.position.set(-c.x, -b.min.y, -c.z)
      const holder = new T.Group(); holder.add(inner)
      body.traverse(o => {
        if (/^livery/i.test(o.name)) o.traverse(q => { if (q.isMesh) paintable.push(q) })
      })
      cars[i] = { holder, len: size.x, f }
      return size
    }
    const trees = async len => {
      const g = fit(await loader.loadAsync('./models/trees.glb')); if (!alive) return
      const kinds = ['Large_Birch', 'Large_Oak', 'Large_Spruce', 'Medium_Birch', 'Medium_Oak', 'Medium_Spruce'].map(n => g.getObjectByName(n)).filter(Boolean)
      let s = 7; const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647
      for (let i = 0; i < len / 2.4; i++) {
        const t = new T.Group(), near = rnd() < 0.08, k = kinds[Math.floor(rnd() * kinds.length)].clone(); k.position.set(0, 0, 0); t.add(k)
        t.position.set(-46 + rnd() * (len + 60), 0, near ? 7.2 + rnd() * 1.4 : -10.4 - rnd() * 4.6); t.rotation.y = rnd() * 6; t.scale.setScalar(near ? 0.3 : 0.42 + rnd() * 0.2)
        scene.add(t)
      }
    }
    const metal = loadMetal('./models/metal.webp').catch(() => null)   // without it the paint stays plain
    Promise.all(FLEET.map(load)).then(async () => {
      const detail = await metal
      if (!alive) return
      let x = 0
      cars.forEach((c, i) => { c.x = x + c.len / 2; x += c.len + GAP; c.holder.position.set(c.x, c.f.rail ? 0.365 : 0.08, c.f.rail ? RAIL_Z : 0.1); scene.add(c.holder); if (detail) paintVehicle(c.holder, { metal: detail, rail: !!c.f.rail, age: c.f.age ?? 0.1, own: i }) })
      paintable.forEach(q => { if (!detail) q.material = q.material.clone(); liveries.push(q.material) })
      scene.add(ground(x)); await trees(x)
      if (!alive) return
      // The world stands still, so its shadows are drawn once, for the whole road: nothing crawls while the camera moves.
      const half = x / 2 + 34
      sun.position.set(x / 2 - 4 + 16, 30, 22); sun.target.position.set(x / 2 - 4, 0, 0)
      Object.assign(sun.shadow.camera, { left: -half, right: half, top: 24, bottom: -24, near: 1, far: 110 }); sun.shadow.camera.updateProjectionMatrix()
      cam.position.set(x / 2, 60, 200); cam.lookAt(x / 2, 0, 0)
      await r.compileAsync(scene, cam)   // no hitch when the section comes up
      if (!alive) return
      r.shadowMap.autoUpdate = false; r.shadowMap.needsUpdate = true
      api.current = { cars, liveries }; el.dataset.ready = '1'; ask()
    })

    const size = () => { const w = el.clientWidth, h = el.clientHeight; r.setSize(w, h, false); cam.aspect = w / h; cam.updateProjectionMatrix(); ask() }
    const frame = () => {
      raf = 0
      if (!api.current || !visible) return
      const n = cars.length - 1, t = Math.min(1, Math.max(0, (progress.get() - 0.03) / 0.94)) * n
      const i = Math.min(n - 1, Math.floor(t)), k = t - i, e = k - Math.sin(k * 2 * Math.PI) * 0.11   // slows down at each vehicle, never stops
      const s = k * k * (3 - 2 * k), a = cars[i], b = cars[i + 1], x = lerp(a.x, b.x, e), z = lerp(a.holder.position.z, b.holder.position.z, s), len = lerp(a.len, b.len, s)
      drag += (dragTo - drag) * 0.14
      const tall = cam.aspect < 0.9, away = (tall ? 3.1 / Math.min(1, cam.aspect * 1.6) : 2.25) * (len * 0.75 + 9)
      const yaw = 0.72 + Math.sin(k * Math.PI) ** 2 * 0.16 + drag, el2 = 0.19
      cam.position.set(x + Math.sin(yaw) * Math.cos(el2) * away, 1.4 + Math.sin(el2) * away, z + Math.cos(yaw) * Math.cos(el2) * away)
      cam.lookAt(x + (tall ? 0 : -len * 0.1), tall ? 2 : 2.9, z)
      const cur = Math.round(i + e); if (cur !== now) { now = cur; setAt(cur) }
      r.render(scene, cam)
      if (Math.abs(dragTo - drag) > 0.001) ask()
    }
    const ask = () => { if (!raf) raf = requestAnimationFrame(frame) }
    api.ask = ask
    const off = progress.on('change', ask)
    const ro = new ResizeObserver(size); ro.observe(el); size()
    const io = new IntersectionObserver(e => { visible = e[0].isIntersecting; if (visible) ask() }); io.observe(el)
    let sx = null, base = 0
    const down = e => { sx = e.clientX; base = dragTo }
    const move = e => { if (sx === null) return; dragTo = Math.max(-1.5, Math.min(1.1, base - (e.clientX - sx) * 0.006)); ask() }
    const up = () => { if (sx !== null) { sx = null; dragTo = 0; ask() } }
    el.addEventListener('pointerdown', down); addEventListener('pointermove', move); addEventListener('pointerup', up); addEventListener('pointercancel', up)
    el.repaint = ask
    return () => {
      alive = false; cancelAnimationFrame(raf); off(); ro.disconnect(); io.disconnect(); api.current = null
      removeEventListener('pointermove', move); removeEventListener('pointerup', up); removeEventListener('pointercancel', up)
      scene.traverse(o => { if (o.isMesh) { o.geometry.dispose(); [].concat(o.material).forEach(m => m.dispose()) } }); metal.then(t => t?.dispose()); r.dispose(); r.domElement.remove()
    }
  }, [progress])

  useEffect(() => {
    const go = () => { if (!api.current) return false; api.current.liveries.forEach(m => m.color.set(PAINTS[paint][0])); box.current.repaint?.(); return true }
    if (!go()) { const t = setInterval(() => { if (go()) clearInterval(t) }, 200); return () => clearInterval(t) }
  }, [paint])

  const f = FLEET[at]
  return (
    <div className="stage">
      <div className="era" aria-hidden="true">
        <AnimatePresence initial={false} mode="popLayout">
          <motion.span key={f.era} initial={{ y: '60%', opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ y: '-60%', opacity: 0 }} transition={{ type: 'spring', stiffness: 160, damping: 24 }}>{f.era}</motion.span>
        </AnimatePresence>
      </div>
      <div className="fill three" ref={box}>{fail && <p>3D needs WebGL, which this browser has turned off.</p>}</div>
      <div className="garage-copy">
        <h2>From one old bus to a fleet</h2>
      </div>
      <div className="plate" aria-live="polite">
          <AnimatePresence initial={false} mode="wait">
            <motion.div key={f.file} initial={{ y: 26, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ y: -26, opacity: 0 }} transition={{ duration: 0.13 }}><b>{f.name}</b><span>{f.kind}</span></motion.div>
          </AnimatePresence>
        </div>
      <fieldset className="paints"><legend>Company colour</legend>
        {PAINTS.map(([c, n], i) => <button key={c} style={{ '--c': c }} aria-label={n} aria-pressed={i === paint} onClick={() => setPaint(i)} />)}
      </fieldset>
    </div>
  )
}
