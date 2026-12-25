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
const spark=i=>'[data-spark="'+i+'"]'
const color=(key,slot,tab='#textInks')=>tab+' [data-role='+key+'][data-slot="'+slot+'"]'

async function share(page){
  await page.click('#share')
  const hash=new URL(await page.inputValue('#url')).hash
  await page.click('#close')
  return {hash,chambers:rows(decode(hash.slice('#design='.length)))}
}

// The example places the center at Z=29.38 mm. Inspect only the curved
// flutes, excluding the outer panel art and the dots on the rear face.
function exportedWords(data){
  const name='3D/3dmodel.model'
  const xml=strFromU8(unzipSync(data,{filter:f=>f.name===name})[name])
  const parts=Array.from({length:5},()=>[-1,-1,-1])
  for(const slot of [1,2,3]){
    const part=xml.split('pindex="'+slot+'">')[1].split('</object>')[0]
    for(const [,x,y,z] of part.matchAll(/<vertex x="([^"]+)" y="([^"]+)" z="([^"]+)"/g)){
      if(+z<2||Math.hypot(x,y)>27)continue
      const i=(Math.floor(Math.atan2(+y,+x)*5/(2*Math.PI))+5)%5
      const region=+z>33?0:+z<26?2:1
      assert.ok(parts[i][region]===-1||parts[i][region]===slot)
      parts[i][region]=slot
    }
  }
  return parts
}

test('Select individual sparks and word colors, share and export from a phone',
  {skip:!chrome,timeout:80000},async t=>{
    const browser=await chromium.launch({executablePath:chrome,headless:true})
    t.after(()=>browser.close())
    const errors=[]
    async function open(hash,mobile=false){
      const viewport=mobile?{width:375,height:812}:{width:1280,height:830}
      const p=await browser.newPage({offline:true,viewport,isMobile:mobile,hasTouch:mobile})
      p.setDefaultTimeout(18000)
      p.on('pageerror',e=>errors.push(e.message))
      await p.goto(file+hash)
      await p.waitForSelector('#export:enabled')
      return p
    }
    const page=await open('#spark')
    assert.equal(await page.textContent('[data-pips="-3"]'),'Match sparks')
    await page.click(spark(0))
    assert.equal(await page.textContent('#litCount'),'0 of 5 lit')
    assert.equal(await page.locator('[data-row] i svg').count(),5)
    await page.click('#fluteEtch')
    assert.equal(await page.locator('[data-row] i svg').count(),0)
    await page.click('#fluteEtch')
    await page.click('#fillShapes')
    assert.equal(await page.textContent('#litCount'),'5 of 5 lit')
    await page.click('#fillShapes')
    assert.deepEqual((await share(page)).chambers.map(a=>a.pips),[0,0,0,0,0])
    await page.click('[data-flow="-2"]')
    assert.deepEqual((await share(page)).chambers.map(a=>a.sparks),[31,15,7,3,1])
    await page.click('[data-flow="-1"]')
    await page.click(color('leftInk',1))
    await page.click(color('rightInk',2))
    await page.click('[data-preview="2"]')
    await page.click(spark(0))
    await page.click(spark(4))
    await page.click(color('rightInk',-1))
    await page.click('#undo')
    assert.equal(await page.getAttribute(color('rightInk',2),'aria-pressed'),'true')
    await page.click('#redo')
    await page.click('[data-tab=colors]')
    assert.equal(await page.getAttribute(color('rightInk',-1,'#inks'),'aria-pressed'),'true')
    await page.click(color('leftInk',2,'#inks'))
    await page.fill('#hex3','#87EAC3')
    await page.press('#hex3','Enter')
    const {hash,chambers}=await share(page)
    const letters=arr=>arr.map(a=>[a.leftInk,a.rightInk])
    assert.deepEqual(letters(chambers),[[1,2],[1,2],[2,-1],[1,2],[1,2]])
    assert.deepEqual(chambers.map(a=>a.sparks),[1,3,22,15,31])
    await page.click('#economy')
    assert.deepEqual(letters((await share(page)).chambers),[[1,1],[1,1],[1,-1],[1,1],[1,1]])

    const phone=await open(hash,true)
    await phone.tap('[data-tab=flutes]')
    await phone.tap('[data-preview="2"]')
    assert.equal(await phone.getAttribute(color('leftInk',2),'aria-pressed'),'true')
    for(let i=0;i<5;i++){
      const wasOn=!!(22&1<<i)
      assert.equal(await phone.getAttribute(spark(i),'aria-pressed'),String(wasOn))
      await phone.tap(spark(i))
      assert.equal(await phone.getAttribute(spark(i),'aria-pressed'),String(!wasOn))
    }
    assert.equal(await phone.textContent('[data-row="2"] em'),'2 dots')
    await phone.tap('[data-scope="0"]')
    await phone.tap(spark(0))
    assert.equal(await phone.textContent('[data-row="0"] em'),'0 dots')
    assert.equal(await phone.evaluate(()=>document.documentElement.scrollWidth),375)
    await phone.tap('#export')
    const [item]=await Promise.all([phone.waitForEvent('download'),phone.tap('#download')])
    const data=readFileSync(await item.path())
    if(process.env.STUDIO_SPARK_3MF)writeFileSync(process.env.STUDIO_SPARK_3MF,data)
    assert.deepEqual(exportedWords(data),[[1,-1,2],[1,3,2],[2,3,-1],[1,3,2],[1,3,2]])
    await phone.tap('[data-flow="-1"]')
    assert.equal(await phone.textContent('[data-row="0"] em'),'1 dot')
    assert.deepEqual(errors,[])
  })
