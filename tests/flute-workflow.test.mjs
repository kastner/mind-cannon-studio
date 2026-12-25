import test from 'node:test'
import assert from 'node:assert/strict'
import {existsSync,readFileSync,writeFileSync} from 'node:fs'
import {chromium} from 'playwright-core'
import {strFromU8,unzipSync} from 'fflate'
import {decode} from '../src/share.js'

const chrome=[process.env.CHROME_PATH,chromium.executablePath(),
  '/Applications/Google Chrome Dev.app/Contents/MacOS/Google Chrome Dev',
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  '/usr/bin/google-chrome','/usr/bin/chromium'].find(p=>p&&existsSync(p))
const file=new URL('../dist/index.html',import.meta.url).href
const svg='<svg viewBox="0 0 100 40"><circle cx="20" cy="20" r="18"/><circle cx="80" cy="20" r="18"/></svg>'

// Inspect the actual inlay triangles exported by the phone. A chamber with
// one circle should occupy less space along the flute than one with both.
function checkMarks(bytes,colors){
  const files=unzipSync(bytes,{filter:f=>['3D/3dmodel.model','Metadata/project_settings.config'].includes(f.name)})
  const profile=JSON.parse(strFromU8(files['Metadata/project_settings.config']))
  assert.deepEqual(profile.filament_colour,colors.map(c=>c.toUpperCase()))
  const xml=strFromU8(files['3D/3dmodel.model'])
  const ink=xml.split('pindex="3">')[1].split('</object>')[0]
  const sections=Array.from({length:5},()=>[])
  for(const [,x,y,z] of ink.matchAll(/<vertex x="([^"]+)" y="([^"]+)" z="([^"]+)"/g)){
    if(+z<2)continue // Exclude the flush rear dots that share this swatch.
    const index=Math.floor(Math.atan2(+y,+x)*5/(2*Math.PI))
    sections[(index+5)%5].push(+z)
  }
  assert.ok(sections.every(s=>s.length>0),'A flute is missing its inlay')
  const spans=sections.map(s=>Math.max(...s)-Math.min(...s))
  assert.ok(spans[1]<spans[0]*.65,'The hidden circle was still exported')
  for(const i of [2,4])assert.ok(Math.abs(spans[i]-spans[0])<.01)
}

test('Import a flute SVG, vary a path and one paw, share and export on mobile',
  {skip:!chrome,timeout:70000},async t=>{
    const browser=await chromium.launch({executablePath:chrome,headless:true})
    t.after(()=>browser.close())
    const errors=[]
    async function open(hash='',mobile=false){
      const viewport=mobile?{width:375,height:812}:{width:1280,height:860}
      const p=await browser.newPage({offline:true,viewport,isMobile:mobile,hasTouch:mobile})
      p.setDefaultTimeout(18000)
      p.on('pageerror',e=>errors.push(e.message))
      p.on('request',r=>{if(/^https?:/.test(r.url()))errors.push(r.url())})
      await p.goto(file+hash)
      await p.waitForSelector('#export:enabled')
      if(hash==='#flutes')assert.equal(await p.getAttribute('[data-tab=flutes]','aria-pressed'),'true')
      else await p.click('[data-tab=flutes]')
      return p
    }
    const page=await open('#flutes')
    await page.click('[data-mark=moon]')
    assert.equal(await page.isVisible('#pawOptions'),false)
    await page.fill('#wrap-fluteScale input[type=number]','72')
    await page.press('#wrap-fluteScale input[type=number]','Enter')
    await page.fill('#wrap-fluteTurn input[type=number]','90')
    await page.press('#wrap-fluteTurn input[type=number]','Enter')
    assert.equal(await page.inputValue('#fluteScale'),'72')
    assert.equal(await page.inputValue('#fluteTurn'),'90')
    await page.fill('#left','FIR')
    await page.fill('#right','NO #')
    await page.setInputFiles('#fluteSvg',{name:'pair.svg',mimeType:'image/svg+xml',buffer:Buffer.from(svg)})
    await page.waitForSelector('[data-mark=custom][aria-pressed=true]')
    assert.equal(await page.inputValue('#fluteScale'),'100')
    assert.equal(await page.inputValue('#fluteTurn'),'0')
    await page.click('#editFlute')
    await page.selectOption('dialog.paths select','0')
    await page.click('dialog.paths [data-chamber="1"]')
    await page.click('dialog.paths [data-act=apply]')
    await page.waitForSelector('dialog.paths',{state:'detached'})

    await page.click('[data-scope="3"]')
    await page.click('[data-mark=paw]')
    await page.click('#undo')
    assert.equal(await page.getAttribute('[data-mark=custom]','aria-pressed'),'true')
    await page.click('#redo')
    assert.equal(await page.getAttribute('[data-mark=paw]','aria-pressed'),'true')
    await page.click('[data-tab=colors]')
    await page.fill('#hex3','#28D8AB')
    await page.press('#hex3','Enter')
    await page.waitForSelector('#export:enabled')
    await page.click('#share')
    const hash=new URL(await page.inputValue('#url')).hash
    const saved=decode(hash.slice('#design='.length))
    assert.equal(saved.fluteMark,'custom')
    assert.equal(saved.fluteArt.length,2)
    assert.deepEqual(saved.fluteMasks,[29,31])
    assert.equal(saved.overrides[3].fluteMark,'paw')
    assert.equal(saved.colors[3],'#28d8ab')
    assert.equal(saved.motif,'bear')
    assert.equal(saved.frame,'vines')

    const phone=await open(hash,true)
    assert.equal(await phone.inputValue('#left'),'FIR')
    assert.equal(await phone.inputValue('#right'),'NO #')
    await phone.tap('[data-scope="3"]')
    assert.equal(await phone.getAttribute('[data-mark=paw]','aria-pressed'),'true')
    await phone.tap('[data-scope="1"]')
    assert.equal(await phone.getAttribute('[data-mark=custom]','aria-pressed'),'true')
    assert.equal(await phone.evaluate(()=>document.documentElement.scrollWidth),375)
    await phone.tap('#export')
    const [item]=await Promise.all([phone.waitForEvent('download'),phone.tap('#download')])
    const data=readFileSync(await item.path())
    checkMarks(data,saved.colors)
    if(process.env.STUDIO_FLUTE_3MF)writeFileSync(process.env.STUDIO_FLUTE_3MF,data)
    assert.deepEqual(errors,[])
  })
