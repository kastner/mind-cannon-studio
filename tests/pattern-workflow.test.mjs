import test from 'node:test'
import assert from 'node:assert/strict'
import {existsSync,readFileSync,writeFileSync} from 'node:fs'
import {chromium} from 'playwright-core'
import {strFromU8,unzipSync} from 'fflate'
import {decode} from '../src/share.js'
import {rows,fluteShape} from '../src/model.js'
import shapes from '../src/assets/art.json' with {type:'json'}
import emblems from '../src/assets/emblems.json' with {type:'json'}

const chrome=[process.env.CHROME_PATH,chromium.executablePath(),
  '/Applications/Google Chrome Dev.app/Contents/MacOS/Google Chrome Dev',
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  '/usr/bin/google-chrome','/usr/bin/chromium'].find(p=>p&&existsSync(p))
const file=new URL('../dist/index.html',import.meta.url).href
const symbols=page=>page.locator('[data-row] i').evaluateAll(nodes=>nodes.map(n=>n.innerHTML))

// Compare each exported inlay's axial width against its resolved drawing.
// The marks have their own color. The rear dots occupy only the first layers.
function checkInlays(data,chambers){
  const name='3D/3dmodel.model'
  const xml=strFromU8(unzipSync(data,{filter:f=>f.name===name})[name])
  const marks=xml.split('pindex="3">')[1].split('</object>')[0]
  const heights=chambers.map(()=>[])
  for(const [,x,y,z] of marks.matchAll(/<vertex x="([^"]+)" y="([^"]+)" z="([^"]+)"/g)){
    if(+z<2)continue
    const i=Math.floor(Math.atan2(+y,+x)*5/(2*Math.PI))
    heights[(i+5)%5].push(+z)
  }
  const span=values=>Math.max(...values)-Math.min(...values)
  chambers.forEach((chamber,i)=>{
    const x=fluteShape(chamber,{...shapes,...emblems}).flat().map(p=>p[0])
    assert.ok(Math.abs(span(heights[i])-span(x))<.08,'Check the exported symbol on chamber '+(i+1))
  })
}

test('Bloom and moon sequences, manual stages and mixed symbols survive sharing and mobile export',
  {skip:!chrome,timeout:70000},async t=>{
    const browser=await chromium.launch({executablePath:chrome,headless:true})
    t.after(()=>browser.close())
    const errors=[]
    async function open(hash,mobile=false){
      const viewport=mobile?{width:375,height:812}:{width:1280,height:860}
      const page=await browser.newPage({offline:true,viewport,isMobile:mobile,hasTouch:mobile})
      page.setDefaultTimeout(18000)
      page.on('pageerror',e=>errors.push(e.message))
      await page.goto(file+hash)
      await page.waitForSelector('#export:enabled')
      return page
    }
    const page=await open('#flutes')
    await page.click('[data-mark=flower]')
    const petals=await symbols(page)
    assert.equal(new Set(petals).size,5)
    await page.click('[data-flow="-2"]')
    assert.deepEqual(await symbols(page),[...petals].reverse())
    await page.click('[data-flow="0"]')
    assert.equal(new Set(await symbols(page)).size,1)
    await page.click('[data-flow="-1"]')
    assert.deepEqual(await symbols(page),petals)
    await page.click('[data-mark=moon]')
    const moons=await symbols(page)
    assert.equal(new Set(moons).size,5)
    await page.click('[data-scope="1"]')
    await page.click('[data-stage="3"]')
    assert.deepEqual(await symbols(page),[moons[0],moons[2],...moons.slice(2)])
    await page.click('[data-scope="2"]')
    await page.click('[data-mark=flower]')
    await page.click('[data-scope="3"]')
    await page.click('[data-mark=star]')
    const mixed=await symbols(page)
    await page.click('[data-tab=colors]')
    await page.fill('#hex3','#7ACBD6')
    await page.press('#hex3','Enter')
    await page.waitForSelector('#export:enabled')
    await page.click('#share')
    const hash=new URL(await page.inputValue('#url')).hash
    const saved=decode(hash.slice('#design='.length)),chambers=rows(saved)
    assert.equal(saved.fluteStage,-1)
    assert.equal(saved.overrides[1].fluteStage,3)
    assert.deepEqual(chambers.map(c=>c.fluteMark),['moon','moon','flower','star','moon'])
    assert.deepEqual(chambers.filter(c=>c.fluteMark==='moon').map(c=>c.fluteStage),[1,3,5])
    const phone=await open(hash,true)
    await phone.tap('[data-tab=flutes]')
    await phone.tap('[data-scope="1"]')
    assert.deepEqual(await symbols(phone),mixed)
    assert.equal(await phone.getAttribute('[data-stage="3"]','aria-pressed'),'true')
    assert.equal(await phone.evaluate(()=>document.documentElement.scrollWidth),375)
    await phone.tap('#export')
    const [item]=await Promise.all([phone.waitForEvent('download'),phone.tap('#download')])
    const data=readFileSync(await item.path())
    if(process.env.STUDIO_PATTERNS_3MF)writeFileSync(process.env.STUDIO_PATTERNS_3MF,data)
    checkInlays(data,chambers)
    assert.deepEqual(errors,[])
  })

test('Linked examples keep the local draft and the SVG editor isolates each moon phase',
  {skip:!chrome,timeout:40000},async t=>{
    const browser=await chromium.launch({executablePath:chrome,headless:true})
    t.after(()=>browser.close())
    const page=await browser.newPage({offline:true,isMobile:true,hasTouch:true,viewport:{width:375,height:812}})
    page.setDefaultTimeout(12000)
    await page.goto(file+'#flutes')
    await page.fill('#left','IRIS')
    await page.press('#left','Enter')
    for(const [hash,mark] of [['bloom','flower'],['spark','star'],['moon','moon']]){
      await page.goto(file+'#'+hash)
      await page.waitForSelector('[data-mark='+mark+'][aria-pressed=true]')
      assert.equal(await page.inputValue('#left'),'MIND')
      assert.equal(new Set(await symbols(page)).size,5)
    }
    await page.tap('[data-preview="1"]')
    await page.tap('[data-stage="3"]')
    await page.tap('[data-flow="-1"]')
    assert.equal(await page.getAttribute('[data-stage="2"]','aria-pressed'),'true')
    await page.tap('#patternAll')
    await page.tap('#fluteEtch')
    const before=await symbols(page)
    await page.tap('#editFlute')
    const select=page.locator('dialog.paths select')
    assert.equal(await select.inputValue(),'0')
    await select.selectOption('2')
    await page.tap('dialog.paths [data-act=turn]')
    await page.tap('dialog.paths [data-act=apply]')
    await page.waitForSelector('[data-mark=custom][aria-pressed=true]')
    const after=await symbols(page)
    for(const i of [0,1,3,4])assert.equal(before[i],after[i])
    assert.notEqual(before[2],after[2])
    await page.waitForSelector('#export:enabled')
    await page.goto(file)
    assert.equal(await page.inputValue('#left'),'IRIS')
  })
