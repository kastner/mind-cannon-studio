import test from 'node:test'
import assert from 'node:assert/strict'
import {existsSync,readFileSync,writeFileSync} from 'node:fs'
import {chromium} from 'playwright-core'
import {strFromU8,unzipSync} from 'fflate'
import {encode,decode} from '../src/share.js'
import {initial,rows} from '../src/model.js'

const chrome=[process.env.CHROME_PATH,chromium.executablePath(),
  '/Applications/Google Chrome Dev.app/Contents/MacOS/Google Chrome Dev',
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  '/usr/bin/google-chrome','/usr/bin/chromium'].find(p=>p&&existsSync(p))
const file=new URL('../dist/index.html',import.meta.url).href
const layout={...initial,turn:-90,scale:67,frame:'moonvine',fScale:76,
  leftInk:2,rightInk:2,pips:-3,fluteMark:'flower',fluteStage:-1}
const vertical='[data-text-angle="-90"]'
const field=id=>'#wrap-'+id+' input[type=number]'

async function enter(page,id,value){
  await page.fill(field(id),String(value))
  await page.press(field(id),'Enter')
}
async function checkText(page,mode,scale,turn){
  assert.equal(await page.getAttribute('[data-text-mode='+mode+']','aria-pressed'),'true')
  for(const [id,n] of [['textScale',scale],['textTurn',turn]]){
    assert.equal(await page.inputValue('#'+id),String(n))
    assert.equal(await page.inputValue(field(id)),String(n))
  }
}

test('Rotate flute lettering independently of the bear, resize one chamber and export the shared design on a phone',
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
      if(mobile)await p.tap('[data-tab=flutes]')
      else await p.click('[data-tab=flutes]')
      return p
    }
    const page=await open('#design='+encode(layout))
    await checkText(page,'letters',100,0)
    await page.click(vertical)
    await enter(page,'textScale',85)
    await checkText(page,'letters',85,-90)
    await page.click('[data-scope="2"]')
    await page.click('[data-text-mode=words]')
    await enter(page,'textTurn',8)
    await enter(page,'textScale',95)
    await checkText(page,'words',95,8)
    await page.click('#undo')
    await checkText(page,'words',85,8)
    await page.click('#redo')
    await checkText(page,'words',95,8)

    await page.click('#share')
    const hash=new URL(await page.inputValue('#url')).hash
    await page.click('#close')
    const shared=rows(decode(hash.slice('#design='.length)))
    const original=rows(layout)
    for(const [i,a] of shared.entries()){
      assert.deepEqual([a.textMode,a.textScale,a.textTurn],i===2?['words',95,8]:['letters',85,-90])
      for(const k of ['motif','turn','scale','frame','fScale','left','right','leftInk','rightInk',
        'fluteMark','fluteTurn','fluteScale','petals','pips','colors']){
        assert.deepEqual(a[k],original[i][k],'Chamber '+(i+1)+' changed '+k)
      }
    }

    const phone=await open(hash,true)
    await phone.tap('[data-scope="2"]')
    await checkText(phone,'words',95,8)
    await phone.tap(vertical)
    await checkText(phone,'letters',95,-90)
    await phone.tap('#undo')
    await checkText(phone,'words',95,8)
    await phone.tap('[data-scope="0"]')
    await checkText(phone,'letters',85,-90)
    assert.equal(await phone.evaluate(()=>document.documentElement.scrollWidth),375)
    await phone.tap('#export')
    const [item]=await Promise.all([phone.waitForEvent('download'),phone.tap('#download')])
    const data=readFileSync(await item.path())
    if(process.env.STUDIO_TEXT_3MF)writeFileSync(process.env.STUDIO_TEXT_3MF,data)
    const model='3D/3dmodel.model',settings='Metadata/project_settings.config'
    const files=unzipSync(data,{filter:f=>f.name===model||f.name===settings})
    assert.ok(files[model].length>0)
    const profile=JSON.parse(strFromU8(files[settings]))
    assert.deepEqual(profile.filament_colour,[...new Set(layout.colors.map(c=>c.toUpperCase()))])
    assert.deepEqual(errors,[])
  })
