import { test } from 'node:test'
import assert from 'node:assert/strict'
import { existsSync } from 'node:fs'
import { readFile } from 'node:fs/promises'
import { chromium } from 'playwright-core'

const chrome = [
  process.env.CHROME_PATH,
  chromium.executablePath(),
  '/Applications/Google Chrome Dev.app/Contents/MacOS/Google Chrome Dev',
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  '/usr/bin/google-chrome',
  '/usr/bin/chromium',
  '/usr/bin/chromium-browser',
].find(path => path && existsSync(path))
const svg = inside => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100">${inside}</svg>`
const area = points =>
  points.reduce((sum, [x, y], i, a) => {
    const [u, v] = a[(i + 1) % a.length]
    return sum + (x * v - y * u) / 2
  }, 0)
function match(n, expected, tolerance = 0.04) {
  assert.ok(Math.abs(n - expected) <= tolerance, `${n} vs ${expected}`)
}

test('importSVG in a browser', { skip: !chrome && 'Set CHROME_PATH for browser tests' }, async t => {
  const browser = await chromium.launch({ executablePath: chrome, headless: true })
  t.after(() => browser.close())
  const page = await browser.newPage()
  const requests = []
  await page.route('**/*', route => {
    requests.push(route.request().url())
    return route.abort()
  })
  const source = await readFile(new URL('../src/importSVG.js', import.meta.url), 'utf8')
  await page.addScriptTag({ content: source.replace('export async function', 'async function') })
  const read = text => page.evaluate(body => window.importSVG(body), text)

  await t.test('keeps circular holes and centered coordinates', async () => {
    const result = await read(
      svg('<circle cx="50" cy="50" r="20" fill="none" stroke="#fff" stroke-width="10"/>')
    )
    assert.equal(result.loops.length, 2)
    match(result.width, 18)
    match(result.height, 18)
    match(area(result.loops[0]), Math.PI * 81, 1.5)
    match(area(result.loops[1]), -Math.PI * 5.4 ** 2, 1)
  })
  await t.test('respects even-odd holes and overlapping shapes', async () => {
    const d = 'M10 10H90V90H10ZM30 30H70V70H30Z'
    const { loops } = await read(
      svg(`<path fill-rule="evenodd" d="${d}"/><rect x="45" y="45" width="40" height="10"/>`)
    )
    assert.equal(loops.length, 2)
    match(area(loops[0]), 324, 0.8)
    match(area(loops[1]), -81 + 25 * 10 * (18 / 80) ** 2, 0.8)
    const solid = await read(svg(`<path d="${d}"/>`))
    assert.equal(solid.loops.length, 1)
  })
  await t.test('inherited styles, groups, transforms, hidden objects and Y orientation', async () => {
    const { loops, width, height } = await read(
      svg(`
      <style>.outline {fill:none;stroke:red;stroke-width:4}</style>
      <rect width="100%" height="100%" style="display:none"/>
      <g transform="translate(50, 50) rotate(90) scale(2)" class="outline">
        <polyline points="-20,0 20,0 20,10"/>
      </g>`)
    )
    match(height, 18)
    match(width, (18 * 12) / 42)
    assert.equal(loops.length, 1)
    assert.ok(loops[0].some(([x, y]) => x < 0 && y < -8))
    assert.ok(!loops[0].some(([x, y]) => x < 0 && y > 8))
  })
  await t.test('handles a minimal svg without xmlns or viewport', async () => {
    const result = await read(
      '<svg><polygon points="1,0 2,2 0,2"/><ellipse cx="1" cy="1.6" rx=".1" ry=".2"/></svg>'
    )
    match(result.width, 18, 0.1)
    match(result.height, 18, 0.1)
    assert.equal(result.loops.length, 1)
    assert.ok(result.loops[0].some(([x, y]) => Math.abs(x) < 0.1 && y > 8))
  })
  await t.test('ignores transparent backgrounds and respects stroke caps', async () => {
    const result = await read(
      svg(`
      <rect width="100%" height="100%" fill="rgba(255,255,255,0)"/>
      <line x1="15" x2="85" y1="50" y2="50" stroke-width="10" stroke-linecap="round" stroke="currentColor"/>
    `)
    )
    assert.equal(result.loops.length, 1)
    match(result.height, 2.25)
    match(result.width, 18)
  })
  await t.test('the bear and vine silhouettes survive an SVG round trip', async () => {
    const art = JSON.parse(await readFile(new URL('../src/assets/art.json', import.meta.url), 'utf8'))
    for (const original of [art.bear, art.vines]) {
      const path = original.map(loop => 'M' + loop.map(([x, y]) => [x, -y].join(',')).join(' ') + 'Z').join('')
      const result = await read(`<svg viewBox="-30 -30 60 60"><path fill-rule="evenodd" d="${path}"/></svg>`)
      assert.equal(result.loops.length, original.length)
      assert.equal(result.loops.filter(p => area(p) < 0).length, original.filter(p => area(p) < 0).length)
      assert.ok(result.loops.flat().length <= 3000)
      assert.ok(result.loops.flat(2).every(Number.isFinite))
    }
  })
  await t.test('rejects empty, malformed, too complex or active content', async () => {
    const bad = [
      '<!DOCTYPE svg [<!ENTITY x "no">]><svg/>',
      '<bad>',
      '<svg/>',
      svg('<text>abc</text>'),
      svg('<image href="https://invalid.test/pic.png"/>'),
      svg('<rect x="10" width="20" height="20" onload="window.svgPwn=true"/>'),
      svg('<svg:script xmlns:svg="http://www.w3.org/2000/svg">window.svgPwn=true</svg:script>'),
      svg('<foreignObject><div>test</div></foreignObject>'),
      svg('<style>@import "https://invalid.test/style.css";</style>'),
      svg('<rect fill="url(https://invalid.test/style.css)" width="50" height="50"/>'),
      svg('<rect width="50" height="50"/>'.repeat(1001)),
      svg(' '.repeat(512 * 1024)),
    ]
    for (const input of bad) await assert.rejects(read(input), /SVG|shape|drawing|detail|paths/)
    assert.equal(await page.evaluate(() => window.svgPwn), undefined)
    assert.deepEqual(requests, [])
  })
})
