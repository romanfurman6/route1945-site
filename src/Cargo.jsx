import { useEffect, useRef } from 'react'
import { motion, useInView, useReducedMotion, useScroll, useSpring, useTransform } from 'motion/react'

function useStage(ref) {
  const { scrollYProgress } = useScroll({ target: ref, offset: ['start start', 'end end'] })
  return useSpring(scrollYProgress, { stiffness: 140, damping: 32, mass: 0.4, restDelta: 0.0004 })
}
const icon = id => `./img/cargo/${id}.webp`

/* A: one plot, one cargo at a time. The name stands behind the house that the cargo pays for. */
const DROPS = ['Passengers', 'Mail', 'Coal', 'Lumber', 'Goods', 'Food']
function Drop({ p, i, name }) {
  const n = DROPS.length, a = i / n, w = 1 / n, last = i === n - 1
  const word = useTransform(p, [a, a + w * .16, a + w * .86, a + w], [i ? 0 : 1, 1, 1, last ? 1 : 0])
  const wx = useTransform(p, [a, a + w * .2, a + w * .84, a + w], [i ? '14%' : '0%', '0%', '0%', last ? '0%' : '-14%'])
  const y = useTransform(p, [a + w * .04, a + w * .4], ['-78vh', '0vh'], { ease: t => t * t })
  const io = useTransform(p, [a + w * .04, a + w * .08, a + w * .4, a + w * .46], [0, 1, 1, 0])
  const is = useTransform(p, [a + w * .4, a + w * .46], [1, .4])
  const clip = useTransform(p, [a + w * .4, a + w * .66], ['inset(100% 0 0 0)', 'inset(0% 0 0 0)'])
  const gone = useTransform(p, last ? [0, 1] : [a + w * 1.38, a + w * 1.44], [1, last ? 1 : 0])
  return <>
    <motion.b className="dropword" style={{ opacity: word, x: wx, '--n': Math.max(5, name.length) }}>{name}</motion.b>
    <div className="dropplot">
      <motion.img style={{ clipPath: clip, opacity: gone }} src={`./img/town/t${i}.webp`} width="600" height="833" alt="" />
      <motion.img className="dropicon" style={{ y, opacity: io, scale: is, x: '-50%' }} src={icon(name.toLowerCase())} width="256" height="256" alt="" />
    </div>
  </>
}
export function CargoDrop() {
  const ref = useRef(null), p = useStage(ref)
  return (
    <section className="scene drop" ref={ref}>
      <div className="stage">
        <h2>Bring it. The town grows.</h2>
        <div className="dropplot"><img src="./img/town/empty.webp" width="600" height="833" alt="" /></div>
        {DROPS.map((d, i) => <Drop key={d} p={p} i={i} name={d} />)}
      </div>
    </section>
  )
}

/* B: one load followed from the forest to the shop. The camera rides with it. */
const SITES = ['logging', 'sawmill', 'furniture', 'store']
const LOADS = [['timber', 'Timber'], ['lumber', 'Lumber'], ['furniture', 'Furniture']]
const DX = 112, DY = 64
function Site({ p, i, id }) {
  const at = i / (SITES.length - 1)
  const s = useTransform(p, i ? [at - .24, at - .13] : [0, 1], [i ? .6 : 1, 1]), o = useTransform(p, i ? [at - .24, at - .2] : [0, 1], [i ? 0 : 1, 1])
  return <motion.img className="site" style={{ left: `calc(var(--u)*${i * DX})`, top: `calc(var(--u)*${i * DY})`, x: '-50%', y: '-58%', scale: s, opacity: o }} src={`./img/sites/${id}.webp`} width="1000" height="786" alt="" />
}
function Load({ p, i, id, name }) {
  const n = LOADS.length, a = i / n, b = (i + 1) / n
  const o = useTransform(p, [a + .035, a + .06, b - .06, b - .035], [0, 1, 1, 0])
  const s = useTransform(p, [a + .035, a + .075, b - .06, b - .035], [.4, 1, 1, .4])
  return <motion.div className="load" style={{ opacity: o, scale: s, x: '-50%', y: '-62%' }}><img src={icon(id)} width="256" height="256" alt="" /><b>{name}</b></motion.div>
}
export function CargoChain() {
  const ref = useRef(null), p = useStage(ref)
  const k = SITES.length - 1
  const x = useTransform(p, v => `calc(var(--u)*${-v * k * DX})`), y = useTransform(p, v => `calc(var(--u)*${-v * k * DY})`)
  return (
    <section className="scene chain" ref={ref}>
      <div className="stage">
        <motion.div className="chainworld" style={{ x, y }}>
          <svg viewBox={`0 0 ${k * DX} ${k * DY}`} style={{ width: `calc(var(--u)*${k * DX})`, height: `calc(var(--u)*${k * DY})` }} aria-hidden="true">
            <line x1="0" y1="0" x2={k * DX} y2={k * DY} stroke="#2f282a" strokeWidth="2.4" />
            <motion.line x1="0" y1="0" x2={k * DX} y2={k * DY} stroke="#be343a" strokeWidth="2.4" style={{ pathLength: p }} />
          </svg>
          {SITES.map((id, i) => <Site key={id} p={p} i={i} id={id} />)}
        </motion.div>
        {LOADS.map(([id, name], i) => <Load key={id} p={p} i={i} id={id} name={name} />)}
        <h2>From the forest to the shop</h2>
      </div>
    </section>
  )
}

/* C: every cargo in the game falls into one pile. Tap or throw it. */
const ALL = ['passengers', 'mail', 'coal', 'timber', 'lumber', 'stone', 'iron_ore', 'steel', 'cement', 'crude_oil', 'fuel', 'goods', 'food', 'furniture']
const PILE = [...ALL, ...ALL]
export function CargoPile() {
  const box = useRef(null), els = useRef([])
  const seen = useInView(box, { amount: .35 }), reduce = useReducedMotion()
  const world = useRef(null)
  useEffect(() => {
    if (!seen) return
    const el = box.current
    let W = el.clientWidth, H = el.clientHeight, raf = 0, last = performance.now(), held = null
    const R = Math.max(24, Math.min(86, Math.sqrt(W * H * .31 / PILE.length / Math.PI)))
    if (!world.current) world.current = PILE.map((_, i) => ({ x: R + ((i * 0.618) % 1) * (W - 2 * R), y: -R - i * R * 1.05, vx: ((i * .37) % 1 - .5) * 160, vy: 0, a: (i * 47) % 50 - 25, w: 0, r: R * (i % 3 === 0 ? 1.08 : i % 3 === 1 ? .94 : 1) }))
    const B = world.current
    B.forEach((b, i) => { els.current[i].style.width = els.current[i].style.height = b.r * 2.1 + 'px' })
    const step = dt => {
      for (const b of B) { if (b === held) continue; b.vy += 2600 * dt; b.x += b.vx * dt; b.y += b.vy * dt }
      for (let k = 0; k < 6; k++) {
        for (let i = 0; i < B.length; i++) for (let j = i + 1; j < B.length; j++) {
          const p = B[i], q = B[j], dx = q.x - p.x, dy = q.y - p.y, m = (p.r + q.r) * .94, d2 = dx * dx + dy * dy
          if (d2 >= m * m || !d2) continue
          const d = Math.sqrt(d2), nx = dx / d, ny = dy / d, o = (m - d) * .5, rv = (q.vx - p.vx) * nx + (q.vy - p.vy) * ny
          if (p !== held) { p.x -= nx * o; p.y -= ny * o } if (q !== held) { q.x += nx * o; q.y += ny * o }
          if (rv < 0) { const f = rv * (rv < -120 ? .62 : .5); if (p !== held) { p.vx += f * nx; p.vy += f * ny } if (q !== held) { q.vx -= f * nx; q.vy -= f * ny } }
        }
        for (const b of B) {
          if (b.x < b.r) { b.x = b.r; b.vx = Math.abs(b.vx) * .4 } if (b.x > W - b.r) { b.x = W - b.r; b.vx = -Math.abs(b.vx) * .4 }
          if (b.y > H - b.r) { b.y = H - b.r; if (b.vy > 0) b.vy *= b.vy > 200 ? -.28 : 0; b.vx *= .97 }
        }
      }
      for (const b of B) { b.vx *= .995; b.w = b.w * .9 + b.vx / b.r * .1; b.a += b.w * dt * 57; b.a *= .992 }
    }
    const draw = () => B.forEach((b, i) => { els.current[i].style.transform = `translate3d(${b.x - b.r * 1.05}px,${b.y - b.r * 1.05}px,0) rotate(${b.a}deg)` })
    if (reduce) { for (let i = 0; i < 900; i++) step(1 / 120); draw(); return }
    const loop = t => { const dt = Math.min(.032, (t - last) / 1000); last = t; step(dt / 2); step(dt / 2); draw(); raf = requestAnimationFrame(loop) }
    raf = requestAnimationFrame(loop)
    const at = e => { const r = el.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top] }
    let px = 0, py = 0, pt = 0
    const down = e => { const [x, y] = at(e); held = B.find(b => Math.hypot(b.x - x, b.y - y) < b.r) || null; px = x; py = y; pt = e.timeStamp; if (held) { held.vy = -900; held.vx = (held.x - x) * 8; if (e.pointerType === 'touch') held = null; else el.setPointerCapture(e.pointerId) } }
    const move = e => {
      const [x, y] = at(e)
      if (held) { const dt = Math.max(8, e.timeStamp - pt) / 1000; held.vx = (x - px) / dt * .7; held.vy = (y - py) / dt * .7; held.x = x; held.y = y; px = x; py = y; pt = e.timeStamp }
      else if (e.pointerType === 'touch') { const dt = Math.max(8, e.timeStamp - pt) / 1000; for (const b of B) if (Math.hypot(b.x - x, b.y - y) < b.r * 1.4) { b.vx += (x - px) / dt * .5; b.vy -= 260 } px = x; py = y; pt = e.timeStamp }
    }
    const up = () => { held = null }
    const size = () => { W = el.clientWidth; H = el.clientHeight }
    const o = new ResizeObserver(size); o.observe(el)
    el.addEventListener('pointerdown', down); el.addEventListener('pointermove', move); el.addEventListener('pointerup', up); el.addEventListener('pointercancel', up)
    return () => { cancelAnimationFrame(raf); o.disconnect(); el.removeEventListener('pointerdown', down); el.removeEventListener('pointermove', move); el.removeEventListener('pointerup', up); el.removeEventListener('pointercancel', up) }
  }, [seen, reduce])
  return (
    <section className="pile" ref={box}>
      <h2>If they need it, you haul it</h2>
      {PILE.map((id, i) => <img key={i} ref={e => { els.current[i] = e }} src={icon(id)} width="256" height="256" alt="" draggable="false" />)}
    </section>
  )
}
