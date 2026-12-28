import { useEffect, useRef, useState, lazy, Suspense } from 'react'
import { AnimatePresence, motion, useInView, useMotionValueEvent, useReducedMotion, useScroll, useSpring, useTransform } from 'motion/react'
import { ArrowUpRightIcon, ChartLineUpIcon, HammerIcon, MapTrifoldIcon, PathIcon, PlayIcon, StrategyIcon, XIcon } from '@phosphor-icons/react'
import { siDiscord, siInstagram, siSteam, siThreads, siX, siYoutube } from 'simple-icons'
import { useSequence } from './useSequence.js'
import { SOCIALS, STEAM_URL } from './config.js'

const Garage = lazy(() => import('./Garage.jsx'))
const MiniGame = lazy(() => import('./MiniGame.jsx'))
const ICONS = { discord: siDiscord, youtube: siYoutube, x: siX, instagram: siInstagram, threads: siThreads, steam: siSteam }
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December']
const EASE = [0.16, 1, 0.3, 1]

function Brand({ id }) {
  return <svg className="brand" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d={ICONS[id].path} /></svg>
}

function useTall() {
  const q = '(max-aspect-ratio: 4/5)'
  const [tall, set] = useState(() => matchMedia(q).matches)
  useEffect(() => { const m = matchMedia(q), f = () => set(m.matches); m.addEventListener('change', f); return () => m.removeEventListener('change', f) }, [])
  return tall
}

/** Scroll progress through a tall section whose stage stays pinned, softened so a wheel click does not jump. */
function useStage(ref) {
  const { scrollYProgress } = useScroll({ target: ref, offset: ['start start', 'end end'] })
  return useSpring(scrollYProgress, { stiffness: 140, damping: 32, mass: 0.4, restDelta: 0.0004 })
}

function Sequence({ name, progress, blend, still, eager }) {
  const tall = useTall()
  const ref = useRef(null)
  const reduce = useReducedMotion()
  const id = `${name}_${tall ? 'p' : 'l'}`
  useSequence(ref, { name: id, progress, blend, still: reduce ? still : null })
  return (
    <>
      <img className="fill" src={`./seq/${id}.webp`} alt="" loading={eager ? 'eager' : 'lazy'} fetchPriority={eager ? 'high' : 'auto'} />
      <canvas key={id} ref={ref} className="fill" aria-hidden="true" />
    </>
  )
}

/** A line of the story that lives between two points of the scroll. */
function Beat({ p, from, to, title, children, className = '' }) {
  const d = 0.035
  const last = to >= 1
  const opacity = useTransform(p, last ? [from, from + d] : [from, from + d, to - d, to], last ? [0, 1] : [0, 1, 1, 0])
  const y = useTransform(p, last ? [from, from + d] : [from, from + d, to - d, to], last ? [48, 0] : [48, 0, 0, -48])
  return (
    <motion.div className={`beat ${className}`} style={{ opacity, y }}>
      <h2>{title}</h2>
      {children && <p>{children}</p>}
    </motion.div>
  )
}

function SteamButton() {
  if (!STEAM_URL) return null
  return <a className="btn red" href={STEAM_URL} target="_blank" rel="noopener"><Brand id="steam" />Wishlist on Steam</a>
}

function Nav({ onTeaser }) {
  const { scrollY } = useScroll()
  const [on, set] = useState(false)
  useMotionValueEvent(scrollY, 'change', v => set(v > innerHeight * 0.6))
  return (
    <motion.header className="nav" initial={false} animate={{ y: on ? 0 : -90 }} transition={{ duration: 0.5, ease: EASE }} inert={!on}>
      <a href="#top" aria-label="Route 1945"><img src="./assets/wordmark.svg" alt="Route 1945" /></a>
      <nav>
        <button className="link" onClick={onTeaser}>Watch teaser</button>
        {STEAM_URL ? <SteamButton /> : <a className="btn red small" href={SOCIALS[0].url} target="_blank" rel="noopener"><Brand id="discord" />Join Discord</a>}
      </nav>
    </motion.header>
  )
}

function Hero({ onTeaser }) {
  const ref = useRef(null)
  const p = useStage(ref)
  const film = useTransform(p, [0.1, 0.36, 0.62, 0.95], [0, 8 / 72, 26 / 72, 1])   // the rubble goes slowly, the houses come fast
  const zoom = useTransform(p, [0, 0.16, 1], [1.16, 1, 1.06])
  const out = useTransform(p, [0.03, 0.13], [1, 0])
  const up = useTransform(p, [0.03, 0.13], [0, -120])
  const shade = useTransform(p, [0.04, 0.16], [1, 0])
  const dateIn = useTransform(p, [0.12, 0.18], [0, 1])
  const month = useRef(null), year = useRef(null), reduce = useReducedMotion()
  useMotionValueEvent(film, 'change', v => {
    if (reduce) v = 1
    const m = 6 + Math.round(v * 72)
    if (year.current) { year.current.textContent = 1945 + Math.floor(m / 12); month.current.textContent = MONTHS[m % 12] }
  })
  const [gone, setGone] = useState(false)
  useMotionValueEvent(out, 'change', v => setGone(v < 0.05))
  return (
    <section id="top" className="scene hero" ref={ref}>
      <div className="stage">
        <motion.div className="fill" style={{ scale: zoom }}><Sequence name="street" eager progress={film} blend still={1} /></motion.div>
        <motion.div className="fill hero-shade" style={{ opacity: shade }} />
        <motion.div className="hero-copy" style={{ opacity: out, y: up }} inert={gone}>
          <motion.h1 initial={{ opacity: 0, scale: 1.25, y: 20 }} animate={{ opacity: 1, scale: 1, y: 0 }} transition={{ duration: 1.1, ease: EASE }}>
            <img src="./assets/logo.webp" width="1600" height="591" alt="Route 1945" />
          </motion.h1>
          <p className="line">
            {['The war is over.', 'The work begins.'].map((t, i) => (
              <span className="mask" key={t}><motion.span initial={{ y: '110%' }} animate={{ y: 0 }} transition={{ duration: 0.9, delay: 0.45 + i * 0.18, ease: EASE }}>{t}</motion.span></span>
            ))}
          </p>
          <motion.p className="genre" initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 0.8, delay: 0.95 }}>
            A transport tycoon for PC and Mac. Coming to Steam in Q1 2027.
          </motion.p>
          <motion.div className="actions" initial={{ opacity: 0, y: 24 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.8, delay: 1.1, ease: EASE }}>
            <SteamButton />
            <button className={STEAM_URL ? 'btn ghost' : 'btn red'} onClick={onTeaser}><PlayIcon weight="fill" />Watch teaser</button>
            {!STEAM_URL && <a className="btn ghost" href={SOCIALS[0].url} target="_blank" rel="noopener"><Brand id="discord" />Join Discord</a>}
          </motion.div>
        </motion.div>
        <motion.div className="fill foot-shade" style={{ opacity: dateIn }} />
        <motion.div className="fill top-shade" style={{ opacity: dateIn }} />
        <motion.div className="date" style={{ opacity: dateIn }} aria-hidden="true"><b ref={year}>1945</b><span ref={month}>July</span></motion.div>
        <Beat p={p} from={0.17} to={0.38} title="Haul the rubble away" className="right" />
        <Beat p={p} from={0.4} to={0.64} title="Open the first bus line" className="right" />
        <Beat p={p} from={0.66} to={1} title="Watch the street come back" className="right" />
      </div>
    </section>
  )
}

// Each cargo that arrives puts up the next house.
const NEEDS = [['passengers', 'Passengers'], ['mail', 'Mail'], ['coal', 'Coal'], ['lumber', 'Lumber'], ['goods', 'Goods'], ['food', 'Food']]
function Need({ p, i, id, name }) {
  const a = 0.08 + i * 0.135, b = a + 0.06, c = b + 0.09
  const line = useTransform(p, [a, b], [0, 1])
  const pop = useTransform(p, [b - 0.015, b + 0.015, b + 0.04], [0.62, 1.2, 1])
  const lit = useTransform(p, [b - 0.015, b + 0.01], [0.22, 1])
  const rise = useTransform(p, [b, c], [100, 0])
  const clipPath = useTransform(rise, v => `inset(${v}% 0 0 0)`)
  return (
    <li>
      <div className="plot">
        <img src="./img/town/empty.webp" width="600" height="833" alt="" />
        <motion.img style={{ clipPath }} src={`./img/town/t${i}.webp`} width="600" height="833" alt="" />
      </div>
      <div className="stop"><motion.i style={{ scaleX: line }} /><motion.img style={{ scale: pop, opacity: lit }} src={`./img/cargo/${id}.webp`} width="256" height="256" alt={name} /></div>
    </li>
  )
}
function Needs() {
  const ref = useRef(null)
  const p = useStage(ref)
  return (
    <section className="scene needs" ref={ref}>
      <div className="stage">
        <h2>Bring it. The town grows.</h2>
        <ul>{NEEDS.map(([id, name], i) => <Need key={id} p={p} i={i} id={id} name={name} />)}</ul>
      </div>
    </section>
  )
}

const RIDE = ['Lay every metre of track', 'Put a train on it', 'Follow it all the way']
/** A real video here: it starts by itself once it is on screen and stops when it leaves. */
function Ride() {
  const ref = useRef(null), film = useRef(null)
  const tall = useTall(), reduce = useReducedMotion()
  const seen = useInView(ref, { amount: 0.3 }), near = useInView(ref, { margin: '100% 0px', once: true })
  const [line, setLine] = useState(0)
  const { scrollYProgress: enter } = useScroll({ target: ref, offset: ['start end', 'start start'] })
  const clip = useTransform(enter, v => `inset(${(1 - v) * 14}% ${(1 - v) * 18}% round 6px)`)
  const name = `./media/train_${tall ? 'p' : 'l'}`
  useEffect(() => {
    const v = film.current
    if (reduce || !near) return
    if (seen) v.play().catch(() => {})
    else v.pause()
  }, [seen, near, reduce, name])
  return (
    <section className="ride" ref={ref}>
      <motion.div className="stage" style={{ clipPath: clip }}>
        <video key={name} ref={film} className="fill" src={near ? `${name}.mp4` : undefined} poster={`${name}.webp`} muted loop playsInline preload="auto" aria-hidden="true"
          onTimeUpdate={e => setLine(Math.min(2, Math.floor(e.target.currentTime / (e.target.duration || 1) * 3)))} />
        <div className="fill side-shade" />
        <AnimatePresence initial={false} mode="wait">
          <motion.div key={line} className="beat left" initial={{ y: 40, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ y: -30, opacity: 0 }} transition={{ duration: 0.32, ease: EASE }}><h2>{RIDE[line]}</h2></motion.div>
        </AnimatePresence>
      </motion.div>
    </section>
  )
}

/** Fifty years of one town: a video that starts once the section fills the screen, the year follows it. */
function City() {
  const ref = useRef(null), film = useRef(null), year = useRef(null)
  const tall = useTall(), reduce = useReducedMotion()
  const seen = useInView(ref, { amount: 0.4 }), near = useInView(ref, { margin: '120% 0px', once: true })
  const name = `city_${tall ? 'p' : 'l'}`
  useEffect(() => {
    const v = film.current
    if (reduce || !near) return
    if (!seen) return v.pause()
    if (v.ended) v.currentTime = 0
    v.play().catch(() => {})
    let raf = requestAnimationFrame(function tick() {
      if (year.current && v.duration) year.current.textContent = Math.round(1950 + v.currentTime / v.duration * 50)
      raf = requestAnimationFrame(tick)
    })
    return () => cancelAnimationFrame(raf)
  }, [seen, near, reduce, name])
  return (
    <section className="scene city" ref={ref}>
      <div className="stage">
        <video key={name} ref={film} className="fill" src={near && !reduce ? `./media/${name}.mp4` : undefined} poster={near ? `./media/${name}_${reduce ? 'end' : 'start'}.webp` : undefined} muted playsInline preload="auto" aria-hidden="true" />
        <div className="fill foot-shade" />
        <div className="fill top-shade" />
        <div className="bigyear" aria-hidden="true" ref={year}>{reduce ? 2000 : 1950}</div>
        <div className="beat right"><h2>One town, fifty years</h2></div>
      </div>
    </section>
  )
}

const SEASONS = ['spring', 'summer', 'autumn', 'winter']
function Season({ p, i, tall }) {
  const a = 0.06 + (i - 1) * 0.31, b = a + 0.24
  // a slanted edge that sweeps across the picture
  const clipPath = useTransform(p, v => {
    const t = i === 0 ? 1 : Math.min(1, Math.max(0, (v - a) / (b - a)))
    const x = 124 - t * 148
    return `polygon(${x + 24}% 0, 100% 0, 100% 100%, ${x}% 100%)`
  })
  const y = useTransform(p, i === 0 ? [a + 0.31, a + 0.55] : [a + 0.04, b, b + 0.07, b + 0.31], i === 0 ? ['0%', '-110%'] : ['110%', '0%', '0%', i === 3 ? '0%' : '-110%'])
  return (
    <>
      <motion.img className="fill" style={i ? { clipPath } : undefined} src={`./img/${SEASONS[i]}${tall ? '_p' : ''}.webp`} alt={`The same sawmill and railway in ${SEASONS[i]}`} loading="lazy" />
      <div className="season-name"><motion.span style={{ y }}>{SEASONS[i]}</motion.span></div>
    </>
  )
}
function Seasons() {
  const ref = useRef(null)
  const p = useStage(ref)
  const tall = useTall()
  return (
    <section className="scene seasons" ref={ref}>
      <div className="stage">{SEASONS.map((s, i) => <Season key={s} p={p} i={i} tall={tall} />)}</div>
    </section>
  )
}

export const SHOTS = [
  ['build', 'Build', HammerIcon, 'Building railway track'],
  ['routes', 'Run', PathIcon, 'The list of routes with their profit'],
  ['chains', 'Plan', MapTrifoldIcon, 'The map of cargo chains'],
  ['company', 'Compete', StrategyIcon, 'A rival company'],
  ['exchange', 'Invest', ChartLineUpIcon, 'The stock exchange'],
]
function Shots() {
  const ref = useRef(null), track = useRef(null)
  const reduce = useReducedMotion()
  const p = useStage(ref)
  const [dist, set] = useState(0)
  useEffect(() => {
    const f = () => set(Math.max(0, track.current.scrollWidth - innerWidth))
    const o = new ResizeObserver(f); o.observe(track.current); addEventListener('resize', f); f()
    return () => { o.disconnect(); removeEventListener('resize', f) }
  }, [])
  const x = useTransform(p, [0.02, 0.98], [0, -dist])
  return (
    <section className={`scene shots ${reduce ? 'free' : ''}`} ref={ref} style={reduce ? undefined : { height: `calc(100vh + ${dist}px)` }}>
      <div className="stage">
        <motion.div className="track" ref={track} style={reduce ? undefined : { x }}>
          <h2>You run<br />the company</h2>
          {SHOTS.map(([id, t, Icon, d]) => (
            <figure key={id}>
              <img src={`./img/ui_${id}.webp`} srcSet={`./img/ui_${id}.webp 2400w, ./img/ui_${id}_4k.webp 3840w`}
                sizes="(max-width: 767px) and (max-aspect-ratio: 1/1) 111vh, min(78vw, 124vh)" width="1920" height="1080" alt={`${d} in Route 1945`} loading="lazy" />
              <figcaption><Icon weight="fill" /><b>{t}</b></figcaption>
            </figure>
          ))}
        </motion.div>
      </div>
    </section>
  )
}

const MAPS = [['ukr', 'Ukraine', 1200, 767], ['pol', 'Poland', 1200, 1090], ['deu', 'Germany', 933, 1200]]
function Country({ id, name, w, h, i }) {
  const ref = useRef(null)
  const { scrollYProgress } = useScroll({ target: ref, offset: ['start end', 'end start'] })
  const p = useSpring(scrollYProgress, { stiffness: 120, damping: 30 })
  const rotateX = useTransform(p, [0, 0.5, 1], [58, 24, 8])
  const rotateZ = useTransform(p, [0, 1], i % 2 ? [-9, 5] : [9, -5])
  const y = useTransform(p, [0, 1], [90, -60])
  return (
    <figure className={`country ${id}`} ref={ref}>
      <motion.img style={{ rotateX, rotateZ, y }} width={w} height={h} src={`./img/map_${id}.webp`} alt={`Map of ${name} in the game, seen from above`} loading="lazy" />
      <motion.figcaption style={{ y }}>{name}</motion.figcaption>
    </figure>
  )
}
function Maps() {
  return (
    <section className="maps">
      <h2>Rebuild a real country</h2>
      <div className="countries">{MAPS.map(([id, name, w, h], i) => <Country key={id} id={id} name={name} w={w} h={h} i={i} />)}</div>
    </section>
  )
}

function End({ onTeaser }) {
  const ref = useRef(null)
  const { scrollYProgress } = useScroll({ target: ref, offset: ['start end', 'end end'] })
  const scale = useTransform(scrollYProgress, [0, 1], [1.25, 1])
  return (
    <section className="end" ref={ref}>
      <button className="teaser" onClick={onTeaser} aria-label="Watch the teaser">
        <motion.img style={{ scale }} src="./img/teaser.webp" alt="" loading="lazy" />
        <span><PlayIcon weight="fill" /></span>
      </button>
      <div className="follow">
        <h2>Come along</h2>
        <SteamButton />
        <ul>
          {SOCIALS.map(s => (
            <li key={s.id}><a href={s.url} target="_blank" rel="noopener"><Brand id={s.id} /><b>{s.name}</b><span>{s.handle}</span><ArrowUpRightIcon weight="bold" /></a></li>
          ))}
        </ul>
      </div>
      <footer>© 2026 Route 1945. Steam and the Steam logo are trademarks of Valve Corporation.</footer>
    </section>
  )
}

function Teaser({ onClose }) {
  const box = useRef(null)
  useEffect(() => {
    const before = document.activeElement
    const key = e => { if (e.key === 'Escape') onClose() }
    addEventListener('keydown', key); document.documentElement.style.overflow = 'hidden'; box.current.focus()
    return () => { removeEventListener('keydown', key); document.documentElement.style.overflow = ''; before?.focus?.() }
  }, [onClose])
  return (
    <motion.div className="modal" role="dialog" aria-modal="true" aria-label="Teaser" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={e => { if (e.target === e.currentTarget) onClose() }}>
      <motion.video src="./media/teaser.mp4" poster="./media/teaser-poster.webp" autoPlay controls playsInline initial={{ scale: 0.9 }} animate={{ scale: 1 }} transition={{ duration: 0.5, ease: EASE }} />
      <button className="close" ref={box} onClick={onClose} aria-label="Close"><XIcon weight="bold" /></button>
    </motion.div>
  )
}

function GarageSlot() {
  const ref = useRef(null)
  const near = useInView(ref, { margin: '120% 0px', once: true })
  const p = useStage(ref)
  return <section className="scene garage" ref={ref}>{near && <Suspense fallback={null}><Garage progress={p} /></Suspense>}</section>
}

function MiniSlot() {
  const ref = useRef(null)
  const near = useInView(ref, { margin: '100% 0px', once: true })
  const cta = STEAM_URL ? <SteamButton /> : <a className="btn red" href={SOCIALS[0].url} target="_blank" rel="noopener"><Brand id="discord" />Join Discord</a>
  return <div className="mini-slot" ref={ref}>{near && <Suspense fallback={null}><MiniGame cta={cta} /></Suspense>}</div>
}

export default function App() {
  const [teaser, setTeaser] = useState(false)
  const open = () => setTeaser(true)
  const [close] = useState(() => () => setTeaser(false))
  return (
    <>
      <Nav onTeaser={open} />
      <main>
        <Hero onTeaser={open} />
        <MiniSlot />
        <Needs />
        <Ride />
        <GarageSlot />
        <City />
        <Shots />
        <Seasons />
        <Maps />
        <End onTeaser={open} />
      </main>
      <AnimatePresence>{teaser && <Teaser onClose={close} />}</AnimatePresence>
    </>
  )
}
