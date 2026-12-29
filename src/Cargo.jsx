import { useEffect, useRef } from 'react'
import { useInView, useReducedMotion } from 'motion/react'

/** Every cargo in the game falls into one pile. Tap or throw it. */
const ALL = ['passengers', 'mail', 'coal', 'timber', 'lumber', 'stone', 'iron_ore', 'steel', 'cement', 'crude_oil', 'fuel', 'goods', 'food', 'furniture']
const PILE = [...ALL, ...ALL]
export function CargoPile() {
  const box = useRef(null), els = useRef([])
  const seen = useInView(box, { amount: .35 }), near = useInView(box, { margin: '150% 0px', once: true }), reduce = useReducedMotion()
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
    const down = e => { const [x, y] = at(e); held = B.find(b => Math.hypot(b.x - x, b.y - y) < b.r) || null; px = x; py = y; pt = e.timeStamp; if (held) { held.vy = -900; held.vx = (held.x - x) * 8; if (e.pointerType === 'touch') held = null; else el.setPointerCapture(e.pointerId) }
      if (e.pointerType === 'touch') for (const b of B) {   // a tap throws up everything around the finger
        const dx = b.x - x, d = Math.hypot(dx, b.y - y), k = 1 - d / (R * 6)
        if (k > 0) { b.vy = -1500 * k - 300; b.vx += dx / (d || 1) * 500 * k }
      }
    }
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
      <h2>If they need it, you bring it</h2>
      {near && PILE.map((id, i) => <img key={i} ref={e => { els.current[i] = e }} src={`./img/cargo/${id}.webp`} width="256" height="256" alt="" draggable="false" />)}
    </section>
  )
}
