import { useRef } from 'react'
import { motion, useReducedMotion, useScroll, useTransform } from 'motion/react'

function Card({ p, i, n, shot: [id, t, Icon, d], reduce }) {
  const last = i === n - 1, a = last ? 0 : i / (n - 1), b = last ? 1 : (i + 1) / (n - 1)
  const scale = useTransform(p, [a, b], [1, last ? 1 : .88]), opacity = useTransform(p, [a, b], [1, last ? 1 : .3])
  return (
    <li>
      <motion.figure style={reduce ? undefined : { scale }}>
        <motion.div style={reduce ? undefined : { opacity }}>
        <figcaption><Icon weight="fill" /><b>{t}</b></figcaption>
        <img src={`./img/ui_${id}_p.webp`} width="1296" height="1728" alt={`${d} in Route 1945`} loading="lazy" />
        </motion.div>
      </motion.figure>
    </li>
  )
}
/** Phones: whole upright screenshots, each one slides over the last. */
export default function ShotsStack({ shots }) {
  const ref = useRef(null), reduce = useReducedMotion()
  const { scrollYProgress } = useScroll({ target: ref, offset: ['start start', 'end end'] })
  return (
    <section className="stack">
      <h2>You run the company</h2>
      <ul ref={ref}>{shots.map((s, i) => <Card key={s[0]} p={scrollYProgress} i={i} n={shots.length} shot={s} reduce={reduce} />)}</ul>
    </section>
  )
}
