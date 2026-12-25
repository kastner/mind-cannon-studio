import test from 'node:test'
import assert from 'node:assert/strict'
import {existsSync,readFileSync,writeFileSync} from 'node:fs'
import {chromium} from 'playwright-core'
import {strFromU8,unzipSync} from 'fflate'
import {decode} from '../src/share.js'
import {rows} from '../src/model.js'

const chrome=[process.env.CHROME_PATH,chromium.executablePath(),
  '/Applications/Google Chrome Dev.app/Contents/MacOS/Google Chrome Dev',
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  '/usr/bin/google-chrome','/usr/bin/chromium'].find(p=>p&&existsSync(p))
const file=new URL('../dist/index.html',import.meta.url).href
const clockwise=[1,3,7,15,31]
const petal=i=>'[data-petal="'+i+'"]'

async function share(page){
  await page.click('#share')
  const hash=new URL(await page.inputValue('#url')).hash
  await page.click('#close')
  return {hash,chambers:rows(decode(hash.slice('#design='.length)))}
}

// Unwrap the separate inlay color to check actual petal positions. The
// standard lettering places the flower center at z = 31.05 - 1.67 mm.
function exportedMasks(data){
  const name='3D/3dmodel.model'
  const xml=strFromU8(unzipSync(data,{filter:f=>f.name===name})[name])
  const marks=xml.split('pindex="3">')[1].split('</object>')[0]
  const masks=[0,0,0,0,0],step=2*Math.PI/5
  for(const [,x,y,z] of marks.matchAll(/<vertex x="([^"]+)" y="([^"]+)" z="([^"]+)"/g)){
    if(+z<2)continue // rear dots
    const i=(Math.floor(Math.atan2(+y,+x)/step)+5)%5
    const a=(i+.5)*step,c=Math.cos(a),s=Math.sin(a)
    const dx=29.38-z,dy=7*Math.atan2(c*y-s*x,32-c*x-s*y)
    if(Math.hypot(dx,dy)<1.6)continue // skip the seed and narrow petal bases
    masks[i]|=1<<((Math.round(Math.atan2(dx,dy)/step)+5)%5)
  }
  return masks
}

test('Bloom edits clockwise and arbitrary petals across chambers, mobile sharing and the exported mesh',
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
    const page=await open('#bloom')
    const masks=async()=>(await share(page)).chambers.map(a=>a.petals)
    assert.deepEqual(await masks(),clockwise)
    await page.click(petal(3))
    assert.deepEqual(await masks(),[9,9,9,9,9])
    await page.click(petal(0))
    assert.deepEqual(await masks(),[8,8,8,8,8])
    await page.click('[data-flow="-2"]')
    assert.deepEqual(await masks(),[...clockwise].reverse())
    await page.click('[data-flow="-1"]')
    assert.deepEqual(await masks(),clockwise)
    await page.click('[data-pips="-3"]')
    await page.click('[data-scope="1"]')
    await page.click(petal(1))
    await page.click(petal(3))
    assert.equal(await page.getAttribute(petal(3),'aria-pressed'),'true')
    await page.click('#undo')
    assert.equal(await page.getAttribute(petal(3),'aria-pressed'),'false')
    await page.click('#redo')
    assert.equal(await page.getAttribute(petal(3),'aria-pressed'),'true')
    await page.click(petal(3))
    await page.click(petal(2))
    await page.click(petal(4))
    const expected=[1,21,7,15,31] // petals 0, 2 and 4 on chamber 2
    await page.click('[data-tab=colors]')
    await page.fill('#hex3','#87EAC3')
    await page.press('#hex3','Enter')
    const {hash,chambers}=await share(page)
    assert.deepEqual(chambers.map(a=>a.petals),expected)
    assert.deepEqual(chambers.map(a=>a.pips),[1,3,3,4,5])
    const phone=await open(hash,true)
    await phone.tap('[data-tab=flutes]')
    await phone.tap('[data-preview="1"]')
    for(let i=0;i<5;i++)
      assert.equal(await phone.getAttribute(petal(i),'aria-pressed'),String(!!(expected[1]&(1<<i))))
    await phone.tap('#export')
    const [item]=await Promise.all([phone.waitForEvent('download'),phone.tap('#download')])
    const data=readFileSync(await item.path())
    if(process.env.STUDIO_PETAL_3MF)writeFileSync(process.env.STUDIO_PETAL_3MF,data)
    assert.deepEqual(exportedMasks(data),expected)
    await phone.tap('[data-flow="-1"]')
    assert.deepEqual((await share(phone)).chambers.map(a=>a.petals),clockwise)
    assert.deepEqual(errors,[])
  })
