// Packs folders of numbered .webp frames into a few animated .webp files each, coarse to fine, and writes src/sequences.json:
// for each frame its number and where its picture data sits in the file.
// node tools/pack-frames.mjs <folder with street_l, street_p, ...>
import fs from 'fs'
const u24 = n => [n & 255, (n >> 8) & 255, (n >> 16) & 255]
const chunk = (id, data) => { const h = Buffer.alloc(8); h.write(id, 0, 'latin1'); h.writeUInt32LE(data.length, 4); return Buffer.concat([h, data, Buffer.alloc(data.length & 1)]) }
/** One animated WebP out of plain lossy ones; returns the file and [offset, length] of every frame's VP8 chunk. */
function animate(bufs) {
  const size = bufs[0].readUInt16LE(26) & 0x3fff, high = bufs[0].readUInt16LE(28) & 0x3fff, at = []
  const parts = [Buffer.from('WEBP'), chunk('VP8X', Buffer.from([2, 0, 0, 0, ...u24(size - 1), ...u24(high - 1)])), chunk('ANIM', Buffer.alloc(6))]
  let pos = 8 + parts.reduce((n, p) => n + p.length, 0)
  for (const b of bufs) {
    if (b.toString('latin1', 12, 16) !== 'VP8 ') throw new Error('frames must be plain lossy WebP')
    const vp8 = b.subarray(12), frame = chunk('ANMF', Buffer.concat([Buffer.from([0, 0, 0, 0, 0, 0, ...u24(size - 1), ...u24(high - 1), ...u24(100), 0]), vp8]))
    at.push([pos + 24, vp8.length]); parts.push(frame); pos += frame.length
  }
  const body = Buffer.concat(parts), head = Buffer.alloc(8); head.write('RIFF'); head.writeUInt32LE(body.length, 4)
  return { file: Buffer.concat([head, body]), at }
}
const src = process.argv[2], out = 'public/seq', index = {}
fs.mkdirSync(out, { recursive: true })
for (const name of fs.readdirSync(src).filter(d => fs.statSync(`${src}/${d}`).isDirectory())) {
  const files = fs.readdirSync(`${src}/${name}`).filter(f => f.endsWith('.webp')).sort(), n = files.length, seen = new Set(), packs = []
  const take = list => { const p = list.filter(i => !seen.has(i)); p.forEach(i => seen.add(i)); if (p.length) packs.push(p) }
  const every = s => [...Array(n).keys()].filter(i => i % s === 0)
  take([...every(8), n - 1]); take(every(4)); take(every(2))
  const rest = [...Array(n).keys()].filter(i => !seen.has(i)), h = Math.ceil(rest.length / 2); take(rest.slice(0, h)); take(rest.slice(h))
  index[name] = { count: n, packs: packs.map((p, k) => {
    const bufs = p.map(i => fs.readFileSync(`${src}/${name}/${files[i]}`)); const { file, at } = animate(bufs); fs.writeFileSync(`${out}/${name}_${k}.webp`, file)
    return p.map((i, j) => [i, ...at[j]])
  }) }
  fs.copyFileSync(`${src}/${name}/${files[0]}`, `${out}/${name}.webp`)
}
fs.writeFileSync('src/sequences.json', JSON.stringify(index))
