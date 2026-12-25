// SVG is treated as data. No source node, markup, stylesheet or URL is ever
// added to a page. Only geometry and drawing parameters reach the canvas.
const NS = 'http://www.w3.org/2000/svg'
const SIZE = 18,
  RES = 1024,
  MAX_POINTS = 3000
const empty = 'No visible shapes found. Use filled paths or strokes, and convert text to paths.'
const complex = 'Too much detail for a small print. Simplify the paths or use fewer shapes.'
const invalid = 'Could not read this drawing. Export a plain SVG with a viewBox.'
const unsafe = 'Use a self-contained SVG without scripts, embedded images or external references.'
function check(ok, message = invalid) {
  if (!ok) throw new Error(message)
}

function numbers(s) {
  const re = /[+-]?(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?/gi
  check(!s.replace(re, '').replace(/[\s,]/g, ''))
  const values = (s.match(re) || []).map(Number)
  check(values.every(n => Math.abs(n) <= 1e8))
  return values
}

function length(value, fallback, percent) {
  if (value == null || value === 'inherit') return fallback
  const match = /^([+-]?(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?)(px|in|cm|mm|pt|pc|%)?$/i.exec(value.trim())
  check(match)
  const units = { px: 1, in: 96, cm: 96 / 2.54, mm: 96 / 25.4, pt: 96 / 72, pc: 16, '%': percent / 100 }
  const n = Number(match[1]) * units[match[2]?.toLowerCase() || 'px']
  check(Math.abs(n) <= 1e8)
  return n
}

function matrix(parent, value) {
  if (!value || value === 'none') return parent
  // Parse SVG transform lists using the native grammar, on a detached node.
  check(/^[a-z\d+.,()\s-]+$/i.test(value) && value.length < 1024)
  const scratch = document.createElementNS(NS, 'g')
  scratch.setAttribute('transform', value)
  const item = scratch.transform.baseVal.consolidate()
  check(item)
  const m = parent.multiply(item.matrix)
  check([m.a, m.b, m.c, m.d, m.e, m.f].every(n => Math.abs(n) <= 1e8))
  return m
}

function shape(el, tag, width, height) {
  const x = (k, fallback = 0) => length(el.getAttribute(k), fallback, width)
  const y = (k, fallback = 0) => length(el.getAttribute(k), fallback, height)
  if (tag === 'path') return el.getAttribute('d')
  if (tag === 'line') return `M${x('x1')} ${y('y1')}L${x('x2')} ${y('y2')}`
  if (tag === 'polygon' || tag === 'polyline') {
    const p = numbers(el.getAttribute('points') || '')
    check(p.length >= 4 && p.length % 2 === 0)
    return 'M' + p.join(' ') + (tag === 'polygon' ? 'Z' : '')
  }
  if (tag === 'rect') {
    const w = x('width'),
      h = y('height')
    if (w <= 0 || h <= 0) return
    const a = Math.min(w / 2, x('rx', y('ry'))),
      b = Math.min(h / 2, y('ry', x('rx')))
    const arc = (dx, dy) => `a${a} ${b} 0 0 1 ${dx} ${dy}`
    return `M${x('x') + a} ${y('y')}h${w - 2 * a}${arc(a, b)}v${h - 2 * b}${arc(-a, b)}h${2 * a - w}${arc(-a, -b)}v${2 * b - h}${arc(a, -b)}Z`
  }
  check(
    tag === 'circle' || tag === 'ellipse',
    'Expand text, symbols, clips and effects into plain paths before importing.'
  )
  const a = tag === 'circle' ? length(el.getAttribute('r'), 0, Math.hypot(width, height) / Math.SQRT2) : x('rx')
  const b = tag === 'circle' ? a : y('ry')
  if (a <= 0 || b <= 0) return
  return `M${x('cx') - a} ${y('cy')}a${a} ${b} 0 1 0 ${a * 2} 0a${a} ${b} 0 1 0 ${-a * 2} 0Z`
}

const properties = [
  'fill',
  'stroke',
  'fill-rule',
  'stroke-width',
  'stroke-linecap',
  'stroke-linejoin',
  'opacity',
  'fill-opacity',
  'stroke-opacity',
  'display',
  'visibility',
  'stroke-dasharray',
  'stroke-dashoffset',
]
function declarations(text) {
  const result = {}
  for (const pair of text.split(';')) {
    const [key, val] = pair.split(':').map(s => s.trim())
    if (val && properties.includes(key)) result[key] = val.replace(/\s*!important$/, '')
  }
  return result
}

function drawing(text) {
  check(typeof text === 'string' && text.length <= 512 * 1024, 'Choose a smaller SVG (up to 512 KB).')
  // Check before XML parsing, including declarations and any namespaces.
  check(
    !/<!\s*(?:DOCTYPE|ENTITY)|<\?xml-stylesheet|<(?:[\w.-]+:)?(?:script|image|foreignObject|iframe|object|audio|video|link|use|animate\w*|set)\b|\s(?:on[\w-]+|(?:xlink:)?href|src)\s*=|@import|url\s*\(/i.test(
      text
    ),
    unsafe
  )
  const doc = new DOMParser().parseFromString(text, 'application/xml')
  const root = doc.documentElement
  check(root.localName === 'svg' && !doc.querySelector('parsererror'))
  check(doc.getElementsByTagName('*').length <= 1000, complex)
  const rules = []
  for (const style of doc.querySelectorAll('style')) {
    const raw = style.textContent.replace(/\/\*[\s\S]*?\*\//g, '')
    for (const rule of raw.split('}')) {
      if (!rule.trim()) continue
      const [selectors, body] = rule.split('{')
      check(body)
      for (const sel of selectors.split(',')) {
        const key = sel.trim()
        check(/^[.#]?[\w-]+$/.test(key), 'Use inline styles or simple classes for SVG colors.')
        rules.push([key, declarations(body)])
        check(rules.length <= 100, complex)
      }
    }
  }
  let box
  if (root.hasAttribute('viewBox')) box = numbers(root.getAttribute('viewBox'))
  else if (
    root.hasAttribute('width') &&
    root.hasAttribute('height') &&
    ![root.getAttribute('width'), root.getAttribute('height')].some(value => value.includes('%'))
  ) {
    box = [0, 0, length(root.getAttribute('width')), length(root.getAttribute('height'))]
  }
  if (box) check(box.length === 4 && box[2] > 0 && box[3] > 0)
  const w = box?.[2],
    h = box?.[3],
    ops = []
  let budget = 60000
  function walk(el, parent, inherited, depth) {
    check(depth < 40, complex)
    const tag = el.localName
    if (['defs', 'metadata', 'desc', 'title', 'style', 'namedview'].includes(tag)) return
    const s = { ...inherited }
    for (const k of properties) if (el.hasAttribute(k)) s[k] = el.getAttribute(k).trim()
    for (const [key, style] of rules) {
      if (key === tag || key === '#' + el.id || (key[0] === '.' && el.classList.contains(key.slice(1))))
        Object.assign(s, style)
    }
    Object.assign(s, declarations(el.getAttribute('style') || ''))
    if (s.display === 'none' || parseFloat(s.opacity) === 0) return
    const m = matrix(parent, el.getAttribute('transform'))
    if (el === root || tag === 'g') {
      for (const child of el.children) walk(child, m, s, depth + 1)
      return
    }
    if (s.visibility === 'hidden' || s.visibility === 'collapse') return
    const painted = k =>
      !/^(none|transparent|#[\da-f]{3}0|#[\da-f]{6}00|(?:rgb|hsl)a\(.*[,]\s*0(?:\.0*)?\s*\))$/i.test(s[k]) &&
      parseFloat(s[k + '-opacity']) !== 0
    const fill = painted('fill'),
      line = painted('stroke') ? length(s['stroke-width'], 1, Math.hypot(w, h) / Math.SQRT2) : 0
    if (!fill && line <= 0) return
    const d = shape(el, tag, w, h)
    if (!d) return
    budget -= (d.match(/[+-]?(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?|[a-z]/gi) || []).length
    check(budget > 0 && ops.length < 500, complex)
    ops.push({ m, s, d, path: new Path2D(d), fill, line })
  }
  walk(root, new DOMMatrix(), { fill: 'black', stroke: 'none' }, 0)
  check(ops.length, empty)
  return { ops, box }
}

function bounds(loops) {
  let x0 = Infinity,
    y0 = Infinity,
    x1 = -Infinity,
    y1 = -Infinity
  for (const loop of loops)
    for (const [x, y] of loop) {
      x0 = Math.min(x0, x)
      y0 = Math.min(y0, y)
      x1 = Math.max(x1, x)
      y1 = Math.max(y1, y)
    }
  check(x1 > x0 && y1 > y0, empty)
  return [x0, y0, x1 - x0, y1 - y0]
}

// Some hand-written icons omit both the viewport and its dimensions.
function estimateBox(ops) {
  const node = document.createElementNS(NS, 'path')
  const points = []
  for (const { d, m, line } of ops) {
    node.setAttribute('d', d)
    const total = node.getTotalLength()
    if (!total) continue
    const pad = (line / 2) * Math.hypot(m.a, m.b, m.c, m.d)
    for (let i = 0; i <= 64; ++i) {
      const { x, y } = m.transformPoint(node.getPointAtLength((total * i) / 64))
      points.push([x - pad, y - pad], [x + pad, y + pad])
    }
  }
  const [x, y, w, h] = bounds([points]),
    pad = Math.max(w, h) * 0.04
  return [x - pad, y - pad, w + 2 * pad, h + 2 * pad]
}

function raster(ops, [x, y, w, h]) {
  const canvas = document.createElement('canvas')
  const scale = RES / Math.max(w, h)
  check(Number.isFinite(scale) && scale > 0 && Math.max(Math.abs(x), Math.abs(y)) * scale < 1e12)
  canvas.width = Math.ceil(w * scale) + 4
  canvas.height = Math.ceil(h * scale) + 4
  const ctx = canvas.getContext('2d', { willReadFrequently: true })
  const fit = new DOMMatrix().translate(2, 2).scale(scale).translate(-x, -y)
  ctx.beginPath()
  ctx.rect(2, 2, w * scale, h * scale)
  ctx.clip()
  for (const { m, s, path, fill, line } of ops) {
    ctx.setTransform(fit.multiply(m))
    if (fill) ctx.fill(path, s['fill-rule'] === 'evenodd' ? 'evenodd' : 'nonzero')
    if (line > 0) {
      ctx.lineWidth = line
      ctx.lineCap = s['stroke-linecap'] || 'butt'
      ctx.lineJoin = s['stroke-linejoin'] || 'miter'
      const dash = s['stroke-dasharray']
      const parts = dash && dash !== 'none' ? numbers(dash) : []
      check(
        !parts.length || (parts.every(v => v >= 0) && parts.reduce((a, b) => a + b, 0) * scale > 0.5),
        complex
      )
      ctx.setLineDash(parts)
      ctx.lineDashOffset = length(s['stroke-dashoffset'], 0, w)
      ctx.stroke(path)
    }
  }
  return ctx.getImageData(0, 0, canvas.width, canvas.height)
}

// March the 50% coverage contour of the union, interpolating antialiased
// pixels. Orient edges with material to the left after converting to Y up.
// Each pixel owns two edges (right and down), so adjacent cells join exactly.
function trace({ data, width: w, height: h }) {
  const edges = new Map()
  const a = i => data[4 * i + 3]
  for (let y = 0; y < h - 1; ++y)
    for (let x = 0; x < w - 1; ++x) {
      const i = y * w + x
      const mask = (a(i) >> 7) | ((a(i + 1) >> 7) << 1) | ((a(i + w + 1) >> 7) << 2) | ((a(i + w) >> 7) << 3)
      if (!mask || mask === 15) continue
      const t = 2 * i,
        l = t + 1,
        r = t + 3,
        b = t + 2 * w
      if (mask === 1 || mask === 5) edges.set(l, t)
      if (mask === 2 || mask === 10) edges.set(t, r)
      if (mask === 3) edges.set(l, r)
      if (mask === 4 || mask === 5) edges.set(r, b)
      if (mask === 6) edges.set(t, b)
      if (mask === 7) edges.set(l, b)
      if (mask === 8 || mask === 10) edges.set(b, l)
      if (mask === 9) edges.set(b, t)
      if (mask === 11) edges.set(b, r)
      if (mask === 12) edges.set(r, l)
      if (mask === 13) edges.set(r, t)
      if (mask === 14) edges.set(t, l)
      check(edges.size < 90000, complex)
    }
  const loops = []
  for (const start of edges.keys()) {
    const points = []
    let key = start
    do {
      const i = key >> 1,
        down = key & 1
      const step = (127.5 - a(i)) / (a(i + (down ? w : 1)) - a(i))
      points.push([(i % w) + (down ? 0 : step), Math.floor(i / w) + (down ? step : 0)])
      const next = edges.get(key)
      check(next !== undefined)
      edges.delete(key)
      key = next
    } while (key !== start)
    loops.push(points)
    check(loops.length <= 256, complex)
  }
  return loops
}

// Iterative Douglas–Peucker keeps curves smooth without sending thousands
// of redundant points to the 3D engine for each of the five repetitions.
function simplify(points, tolerance) {
  const n = points.length,
    kept = new Uint8Array(n)
  const stack = [[0, n]]
  kept[0] = 1
  while (stack.length) {
    const [i, j] = stack.pop()
    const [x, y] = points[i],
      dx = points[j % n][0] - x,
      dy = points[j % n][1] - y
    const len = dx * dx + dy * dy
    let best = tolerance * tolerance,
      at = 0
    for (let k = i + 1; k < j; ++k) {
      const u = points[k][0] - x,
        v = points[k][1] - y
      const t = len ? Math.max(0, Math.min(1, (u * dx + v * dy) / len)) : 0
      const d = (u - t * dx) ** 2 + (v - t * dy) ** 2
      if (d > best) {
        best = d
        at = k
      }
    }
    if (at) {
      kept[at] = 1
      stack.push([i, at], [at, j])
    }
  }
  return points.filter((_, i) => kept[i])
}

export async function importSVG(text) {
  const { ops, box } = drawing(text)
  let view = box || estimateBox(ops)
  let loops = trace(raster(ops, view))
  let [x, y, w, h] = bounds(loops)
  // Re-render artwork with wide margins to use the full contour resolution.
  if (Math.max(w, h) < RES * 0.8) {
    const unit = Math.max(view[2], view[3]) / RES
    view = [view[0] + (x - 2.5) * unit, view[1] + (y - 2.5) * unit, (w + 2) * unit, (h + 2) * unit]
    loops = trace(raster(ops, view))
    ;[x, y, w, h] = bounds(loops)
  }
  let reduced
  for (const mm of [0.018, 0.03, 0.05]) {
    reduced = loops.map(p => simplify(p, (mm * Math.max(w, h)) / SIZE)).filter(p => p.length >= 3)
    if (reduced.reduce((n, p) => n + p.length, 0) <= MAX_POINTS) break
  }
  check(reduced.reduce((n, p) => n + p.length, 0) <= MAX_POINTS, complex)
  ;[x, y, w, h] = bounds(reduced)
  const mm = v => Math.round(((v * SIZE) / Math.max(w, h)) * 10000) / 10000
  loops = reduced.map(loop => loop.map(([u, v]) => [mm(u - x - w / 2), mm(y + h / 2 - v)]))
  return { loops, width: mm(w), height: mm(h) }
}
