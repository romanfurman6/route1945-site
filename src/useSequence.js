import { useEffect } from 'react'
import SEQUENCES from './sequences.json'

/** One frame of an animated WebP as a plain WebP: a new file header in front of the frame's own data. */
function picture(blob, at, size) {
  const head = new DataView(new ArrayBuffer(12))
  head.setUint32(0, 0x52494646); head.setUint32(4, size + 4, true); head.setUint32(8, 0x57454250)   // RIFF, size, WEBP
  return new Blob([head, blob.slice(at, at + size)], { type: 'image/webp' })
}

/**
 * Draws a filmed sequence on a canvas, one frame for each value of `progress` (a motion value, 0 to 1).
 * Files load once the section comes near; only a few decoded frames stay in memory.
 * `blend` fades one frame into the next, for sequences filmed with a still camera.
 */
export function useSequence(canvasRef, { name, progress, blend = false, still = null }) {
  const { count, packs } = SEQUENCES[name]
  useEffect(() => {
    const canvas = canvasRef.current
    const ctx = canvas.getContext('2d', { alpha: false })
    const blobs = new Array(count), bitmaps = new Map(), pending = new Set()
    let alive = true, near = false, raf = 0, wanted = 0, drawn = -1

    const nearest = i => {
      for (let d = 0; d < count; d++) {
        if (bitmaps.has(i - d)) return i - d
        if (bitmaps.has(i + d)) return i + d
      }
      return -1
    }
    let layers = 0
    const draw = () => {
      raf = 0
      const a = nearest(Math.round(wanted))
      if (a < 0) return
      const bm = bitmaps.get(a)
      if (canvas.width !== bm.width) { canvas.width = bm.width; canvas.height = bm.height; drawn = -1 }
      if (a !== drawn) { layers = blend && drawn >= 0 ? 7 : 0; drawn = a } else if (!layers) return
      else layers--
      // a new frame fades in over a few screen refreshes and always ends whole, so nothing stays half there
      ctx.globalAlpha = layers ? 0.34 : 1
      ctx.drawImage(bm, 0, 0)
      if (layers) ask()
      canvas.dataset.ready = '1'
    }
    const ask = () => { if (!raf) raf = requestAnimationFrame(draw) }
    const decode = i => {
      if (i < 0 || i >= count || bitmaps.has(i) || pending.has(i) || !blobs[i]) return
      pending.add(i)
      createImageBitmap(blobs[i]).then(bm => {
        pending.delete(i)
        if (!alive) return bm.close()
        bitmaps.set(i, bm)
        if (bitmaps.size > 14) {   // drop the frames furthest from the one on screen
          const far = [...bitmaps.keys()].sort((p, q) => Math.abs(q - wanted) - Math.abs(p - wanted))[0]
          bitmaps.get(far).close(); bitmaps.delete(far)
        }
        ask()
      }, () => pending.delete(i))
    }
    const seek = p => {
      wanted = Math.min(count - 1, Math.max(0, p * (count - 1)))
      const c = Math.round(wanted)
      for (let d = 0; d <= 6; d++) { decode(c + d); decode(c - d) }
      if (!blobs[c]) { for (let d = 1; d < count; d++) if (blobs[c - d] || blobs[c + d]) { decode(c - d); decode(c + d); break } }
      ask()
    }
    let begin; const started = new Promise(r => { begin = r })
    if (progress.get() > 0) begin()
    const load = async () => {
      for (let k = 0; k < (still === null ? packs.length : 1) && alive; k++) {   // coarse to fine: a fast scroll always has a frame close by
        if (k === 2) await started   // the in-between frames wait for the first scroll, so opening the page stays light
        let blob
        try { const r = await fetch(`./seq/${name}_${k}.webp`); if (!r.ok) continue; blob = await r.blob() } catch { continue }
        for (const [i, at, size] of packs[k]) blobs[i] = picture(blob, at, size)
        if (alive) seek(still ?? progress.get())
      }
    }
    const io = new IntersectionObserver(e => { if (e[0].isIntersecting && !near) { near = true; load() } }, { rootMargin: '150% 0px' })
    io.observe(canvas)
    seek(still ?? progress.get())
    const off = still === null ? progress.on('change', v => { if (v > 0) begin(); seek(v) }) : () => {}
    return () => { alive = false; off(); io.disconnect(); cancelAnimationFrame(raf); bitmaps.forEach(b => b.close()); bitmaps.clear() }
  }, [name, count, packs, blend, still, progress, canvasRef])
}
