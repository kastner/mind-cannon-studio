import {test,describe} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {unzipSync,strFromU8} from 'fflate'
import {launch,skip} from './browser.mjs'
import {initial,edit,validate} from '../src/model.js'
import {encode} from '../src/share.js'
import {build} from '../tools/engine.mjs'

const file=new URL('../dist/index.html',import.meta.url).href
const svg='<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120"><path d="M10 20L55 60L40 10L110 100L10 110Z"/></svg>'
const ready=page=>page.waitForSelector('#export:enabled')
const draft=page=>page.evaluate(()=>JSON.parse(localStorage.getItem('cylinderStudio')))
async function save(page,button){
  const [item]=await Promise.all([page.waitForEvent('download'),page.click(button)])
  return readFileSync(await item.path())
}
async function open(t,viewport,url=file){
  const browser=await launch()
  t.after(()=>browser.close())
  const page=await (await browser.newContext({offline:true,viewport,hasTouch:viewport.width<500})).newPage(),problems=[]
  page.setDefaultTimeout(8000)
  page.on('pageerror',e=>problems.push(e.message))
  page.on('request',r=>/^https?:/.test(r.url())&&problems.push(r.url()))
  t.after(()=>assert.deepEqual(problems,[]))
  await page.goto(url)
  await ready(page)
  return page
}

describe('the page',{concurrency:3,skip},()=>{
test('design, save, share and export without a connection',async t=>{
  const page=await open(t,{width:1280,height:800})
  const pressed=selector=>page.getAttribute(selector,'aria-pressed')
  assert.equal(await page.textContent('#status'),'73.5 mm · 2 filaments · about 12 h to print')
  // Edit all chambers, then undo and redo.
  await page.click('[data-key=motif][data-value=owl]')
  await page.click('#undo')
  assert.equal(await pressed('[data-key=motif][data-value=bear]'),'true')
  await page.click('#redo')
  // Import a drawing on one chamber only.
  await page.click('[data-scope="1"]')
  await page.click('[data-while=motif] summary')
  // One click is enough to leave a field and use another control.
  await page.fill('[data-slider=motifScale] [type=number]','90')
  await page.click('[data-key=motifInk][data-value="0"]')
  const [chooser]=await Promise.all([page.waitForEvent('filechooser'),page.click('[data-import=motif]')])
  await chooser.setFiles({name:'shape.svg',mimeType:'image/svg+xml',buffer:Buffer.from(svg)})
  await page.waitForSelector('[data-key=motif][data-value=custom][aria-pressed=true]')
  // Change the drawing in the path editor.
  await page.click('[data-edit=motif]')
  await page.click('[data-act=mirror]')
  await page.click('[data-act=apply]')
  let d=await draft(page)
  assert.equal(d.motif,'owl')
  assert.equal(d.overrides[1].motif,'custom')
  assert.deepEqual([d.overrides[1].motifScale,d.overrides[1].motifInk],[90,0])
  // Petals, by mouse and by keyboard.
  await page.click('[data-tab=flutes]')
  await page.click('[data-part="4"]')
  await page.focus('[data-part="0"]')
  await page.keyboard.press('Enter')
  assert.equal(await page.evaluate(()=>document.activeElement.dataset.part),'0')
  await page.focus('[data-key=left]')
  await page.evaluate(()=>document.activeElement.setSelectionRange(2,2))
  await page.keyboard.type('@')
  assert.deepEqual(await page.evaluate(()=>[document.activeElement.value,document.activeElement.selectionStart]),['MIND',2])
  await page.fill('[data-key=left]','no #')
  await page.click('[data-key=rightInk][data-value="-1"]')
  d=await draft(page)
  assert.deepEqual([d.overrides[1].lit,d.overrides[1].left,d.overrides[1].rightInk],[0b10010,'NO #',-1])
  // A third filament, a color idea and the stock length.
  await page.click('[data-tab=colors]')
  await page.click('#addColor')
  await page.click('[data-idea="1"]')
  await page.fill('[data-hex="1"]','#123456')
  await page.click('[data-idea="1"]')
  assert.equal((await draft(page)).colors[1],'#b5a3ff')
  await page.fill('[data-hex="1"]','#6488AD')
  await page.press('[data-hex="1"]','Enter')
  await page.click('[data-tab=flutes]')
  await page.click('[data-scope="-1"]')
  await page.click('[data-key=symbolInk][data-value="2"]')
  await page.click('[data-tab=fit]')
  await page.click('[data-key=lengthMm][data-value="62.1"]')
  await page.press('[data-slider=boreMm] [type=range]','ArrowRight')
  await page.fill('#title','Night & Day')
  await page.press('#title','Enter')
  await ready(page)
  d=validate(await draft(page))
  assert.deepEqual([d.title,d.lengthMm,d.boreMm,d.colors[1],d.colors.length,d.symbolInk],['Night & Day',62.1,13.05,'#6488ad',3,2])
  // The downloaded project holds exactly this design.
  await page.click('#export')
  assert.match(await page.textContent('#content'),/62\.1 mm long.*fits the stock swing arm.*3 PLA filaments/s)
  const model=strFromU8(unzipSync(await save(page,'#download'))['3D/3dmodel.model']),{parts}=build(d)
  assert.equal(model.match(/<vertex /g).length,parts.reduce((n,p)=>n+p.vertices.length/3,0))
  assert.match(model,/displaycolor="#6488ad"/)
  await page.waitForSelector('#dialog:not([open])',{state:'attached'})
  // Save it, start over, and get it back.
  await page.click('#designs')
  await page.click('#keep')
  assert.deepEqual(JSON.parse(await save(page,'#toFile')),d)
  await page.click('#startOver')
  assert.deepEqual(await draft(page),initial)
  await page.click('#designs')
  await page.click('[data-open="0"]')
  assert.deepEqual(await draft(page),d)
  // Open the shared link next to other unsaved work.
  await page.click('#share')
  const url=await page.inputValue('#link')
  await page.click('#close')
  await page.click('#undo')
  await page.click('[data-tab=artwork]')
  await page.click('[data-key=frame][data-value=vines]')
  await page.goto(file+url.slice(url.indexOf('#')))
  await page.waitForFunction(()=>!location.hash)
  await ready(page)
  assert.deepEqual(await draft(page),d)
  await page.click('#designs')
  assert.equal(await page.locator('[data-open]').count(),2)
  await page.setInputFiles('#designFile',{name:'d.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(edit(initial,-1,{motif:'moth'})))})
  await page.waitForSelector('[data-key=motif][data-value=moth][aria-pressed=true]')
  // The draft survives a reload.
  await page.reload()
  assert.equal(await pressed('[data-key=motif][data-value=moth]'),'true')
})
test('bad links and files explain themselves and keep the current design',async t=>{
  const page=await open(t,{width:1000,height:700},file+'#design=broken')
  const toast=()=>page.textContent('#toast')
  assert.match(await toast(),/link is incomplete/)
  await page.goto(file+'#design='+encode({...initial,v:9}))
  await page.waitForFunction(()=>/older version/.test(document.querySelector('#toast').textContent))
  await page.click('#designs')
  await page.setInputFiles('#designFile',{name:'d.json',mimeType:'application/json',buffer:Buffer.from('{}')})
  await page.waitForFunction(()=>/not a Cylinder Studio design/.test(document.querySelector('#toast').textContent))
  assert.deepEqual(await draft(page),null)
})
test('a link opens with a single build, and files dropped on a dialog are ignored',async t=>{
  const page=await open(t,{width:1000,height:700})
  await page.addInitScript(()=>{
    const post=Worker.prototype.postMessage
    window.jobs=0
    Worker.prototype.postMessage=function(...a){window.jobs++;post.apply(this,a)}
  })
  await page.goto('about:blank')
  await page.goto(file+'#design='+encode({...initial,title:'Linked',motif:'owl'}))
  await ready(page)
  assert.deepEqual([await page.evaluate(()=>window.jobs),await page.inputValue('#title')],[1,'Linked'])
  const drop=()=>page.evaluate(text=>{
    const dataTransfer=new DataTransfer()
    dataTransfer.items.add(new File([text],'d.json'))
    dispatchEvent(new DragEvent('drop',{dataTransfer,cancelable:true}))
  },JSON.stringify({...initial,title:'Dropped'}))
  await page.click('#designs')
  await drop()
  await page.waitForTimeout(200)
  assert.equal(await page.inputValue('#title'),'Linked')
  await page.keyboard.press('Escape')
  await drop()
  await page.waitForFunction(()=>document.querySelector('#title').value==='Dropped')
})
test('two tabs share the saved designs',async t=>{
  const page=await open(t,{width:1000,height:700}),other=await page.context().newPage()
  await other.goto(file)
  await ready(other)
  const keep=async(tab,motif)=>{
    await tab.click('[data-key=motif][data-value='+motif+']')
    await tab.click('#designs')
    await tab.click('#keep')
  }
  await keep(page,'owl')
  await keep(other,'moth')
  assert.equal(await other.locator('[data-open]').count(),2)
  // The first tab still lists one design. Deleting it leaves the other one.
  page.on('dialog',d=>d.accept())
  await page.click('[data-delete="0"]')
  assert.deepEqual(await page.evaluate(()=>JSON.parse(localStorage.getItem('cylinderStudio:saved')).map(d=>d.motif)),['moth'])
})
test('one chamber does not change what the shared settings offer',async t=>{
  const page=await open(t,{width:1000,height:700})
  await page.click('[data-tab=flutes]')
  await page.click('[data-scope="0"]')
  await page.click('[data-key=symbol][data-value=none]')
  assert.equal(await page.isVisible('#parts'),false)
  await page.click('[data-shows=flute] summary')
  await page.fill('[data-slider=textTurn] [type=number]','0')
  await page.click('[data-key=leftInk][data-value="-1"]')
  assert.equal((await draft(page)).overrides[0].leftInk,-1)
  await page.click('[data-key=symbol][data-value=moon]')
  await page.focus('#parts [data-value="31"]')
  await page.keyboard.press('Enter')
  assert.equal(await page.evaluate(()=>document.activeElement.closest('#parts')&&document.activeElement.ariaPressed),'true')
  await page.click('[data-key=symbol][data-value=none]')
  // With no motif or symbol, color ideas still show both colors.
  await page.click('[data-tab=artwork]')
  await page.click('[data-key=motif][data-value=none]')
  await page.click('[data-tab=colors]')
  assert.match(await page.innerHTML('[data-idea="0"]'),/ d="M/)
  await page.click('[data-tab=flutes]')
  await page.click('#scope [data-scope="-1"]')
  assert.equal(await page.isVisible('#counting'),true)
  assert.equal(await page.isVisible('#parts'),true)
  // Chamber 1 has no symbol. An edited one on chamber 3 still shows.
  await page.click('#parts [data-scope="2"]')
  await page.click('[data-edit=symbol]')
  await page.click('[data-act=mirror]')
  await page.click('[data-act=apply]')
  await page.click('#scope [data-scope="-1"]')
  assert.deepEqual(await page.evaluate(()=>[...document.querySelectorAll('#parts button')].map(b=>!!b.querySelector('.i'))),[true,false,false,false,false])
})
test('unsaved work survives a link when the browser cannot save it',async t=>{
  const page=await open(t,{width:1000,height:700})
  await page.click('[data-key=motif][data-value=owl]')
  await page.evaluate(()=>{
    const set=Storage.prototype.setItem
    Storage.prototype.setItem=function(key,value){if(key.endsWith(':saved'))throw Error('full');set.call(this,key,value)}
  })
  await page.evaluate(hash=>{location.hash=hash},'#design='+encode({...initial,title:'Other'}))
  await page.waitForFunction(()=>/can’t save designs/.test(document.querySelector('#toast').textContent))
  assert.equal((await draft(page)).motif,'owl')
})
test('damaged saved designs do not stop the page',async t=>{
  const page=await open(t,{width:1000,height:700})
  for(const text of ['{"map":1}','[3,null,{}]','{'])for(const key of ['cylinderStudio','cylinderStudio:saved']){
    await page.evaluate(([k,v])=>localStorage.setItem(k,v),[key,text])
    await page.reload()
    await ready(page)
  }
  assert.equal(await page.inputValue('#title'),'Mind Cannon')
})
test('filaments, thin drawings and renaming during an export',async t=>{
  const page=await open(t,{width:1000,height:700})
  await page.click('[data-tab=colors]')
  await page.click('#addColor')
  for(const [i,color] of ['#8a8f9c','#2795f4','#f4f1ea'].entries()){
    await page.fill('[data-hex="'+i+'"]',color)
    await page.press('[data-hex="'+i+'"]','Enter')
  }
  await page.click('#addColor')
  assert.equal(new Set(validate(await draft(page)).colors).size,4)
  await page.click('[data-tab=artwork]')
  const [chooser]=await Promise.all([page.waitForEvent('filechooser'),page.click('[data-import=motif]')])
  await chooser.setFiles({name:'line.svg',mimeType:'image/svg+xml',buffer:Buffer.from('<svg viewBox="0 0 1000 100"><rect x="10" y="50" width="980" height="3"/></svg>')})
  await page.waitForFunction(()=>/too thin/.test(document.querySelector('#toast').textContent))
  assert.equal((await draft(page)).motif,'bear')
  await ready(page)
  await page.click('#export')
  const file=page.waitForEvent('download')
  await page.click('#download')
  await page.click('#close')
  await page.fill('#title','Later')
  await page.press('#title','Enter')
  await page.click('#designs')
  assert.equal((await file).suggestedFilename(),'Mind-Cannon.3mf')
  assert.equal(await page.isVisible('#keep'),true)
})
test('a drawing that is too fine keeps the last good preview',async t=>{
  const hair=edit(initial,-1,{motif:'custom',motifArt:[[[0,0],[9,9],[9,9.01]]]})
  const page=await open(t,{width:1000,height:700})
  await page.setInputFiles('#designFile',{name:'d.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(hair))})
  await page.waitForFunction(()=>/too fine/.test(document.querySelector('#toast').textContent))
  assert.equal(await page.isDisabled('#export'),true)
  await page.click('#undo')
  await ready(page)
})
test('filaments on hand',async t=>{
  const page=await open(t,{width:1280,height:800})
  const names=()=>page.locator('#filaments small').allTextContents()
  await page.click('[data-tab=colors]')
  assert.deepEqual(await names(),['Custom color','Custom color'])
  await page.click('[data-roll="#1f2a45"]')
  await page.click('[data-slot="1"]')
  await page.click('[data-roll="#a3d1d8"]')
  assert.deepEqual((await draft(page)).colors,['#1f2a45','#a3d1d8'])
  assert.deepEqual(await names(),['Elegoo Matte Navy Blue','Elegoo Matte Ice Blue'])
  assert.deepEqual(await page.locator('[data-roll][aria-pressed=true]').evaluateAll(l=>l.map(b=>b.dataset.roll)),['#a3d1d8'])
  // A new filament is the one to change next. Removing it falls back to the last one.
  await page.click('#addColor')
  await page.click('[data-roll="#a91518"]')
  assert.deepEqual((await draft(page)).colors,['#1f2a45','#a3d1d8','#a91518'])
  await page.click('[data-remove="2"]')
  assert.equal(await page.getAttribute('[data-slot="1"]','aria-pressed'),'true')
  // Any other color still works.
  await page.fill('[data-hex="1"]','#123456')
  await page.press('[data-hex="1"]','Enter')
  assert.deepEqual(await names(),['Elegoo Matte Navy Blue','Custom color'])
  await page.click('#undo')
  assert.deepEqual((await draft(page)).colors,['#1f2a45','#a3d1d8'])
})
test('a different version of the artwork on each chamber',async t=>{
  const page=await open(t,{width:390,height:844}),motifs=async()=>{const d=await draft(page);return d.overrides.map(o=>o.motif??d.motif)}
  const slot=n=>'#versions [data-scope="'+(n-1)+'"]',version=k=>'#versions [data-value='+k+']'
  assert.equal(await page.isVisible(version('bear')),false)
  await page.tap('.tiles [data-value=moon]')
  await page.waitForFunction(()=>document.querySelector('#versions').getBoundingClientRect().bottom<=innerHeight+1)
  await page.tap('[data-fill="1"]')
  const phases=[6,1,2,7,3].map(n=>'moon-'+n)
  assert.deepEqual(await motifs(),phases)
  assert.equal(await page.getAttribute('[data-fill="1"]','aria-pressed'),'true')
  // Tapping Moon again keeps the phases.
  await page.tap('.tiles [data-value=moon]')
  assert.deepEqual(await motifs(),phases)
  // One chamber gets another phase, and another one a paw. Nothing jumps under the finger.
  const top=await page.evaluate(async()=>{
    // Wait for the smooth scrolling to end.
    const now=()=>document.querySelector('#versions').getBoundingClientRect().top
    for(let last=NaN,still=0;still<10;last=now()){await new Promise(requestAnimationFrame);still=now()===last?still+1:0}
    return now()
  })
  await page.tap(slot(2))
  assert.ok(Math.abs(await page.evaluate(()=>document.querySelector('#versions').getBoundingClientRect().top)-top)<2)
  assert.equal(await page.textContent('#versions > .help'),'Chamber 2: Crescent')
  await page.tap(version('moon-5'))
  await page.tap(slot(4))
  await page.tap('.tiles [data-value=paw]')
  await page.tap(version('paw-3'))
  assert.deepEqual(await motifs(),['moon-6','moon-5','moon-2','paw-3','moon-3'])
  assert.equal(await page.getAttribute('.tiles [data-value=paw]','aria-pressed'),'true')
  await page.tap('[data-fill="-1"]')
  assert.deepEqual(await motifs(),[5,4,3,2,1].map(n=>'paw-'+n))
  await page.tap('#undo')
  assert.deepEqual(await motifs(),['moon-6','moon-5','moon-2','paw-3','moon-3'])
  // With All selected, a version goes on every chamber.
  await page.tap('.tiles [data-value=moon]')
  await page.tap(version('moon-3'))
  assert.deepEqual(await motifs(),Array(5).fill('moon-3'))
  await ready(page)
})
for(const width of [390,320])test('everything is reachable on a '+width+' px phone',async t=>{
  const page=await open(t,{width,height:740})
  for(const tab of ['artwork','flutes','colors','fit']){
    await page.tap('[data-tab='+tab+']')
    assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth),width,tab)
    for(const summary of await page.locator('#'+tab+' summary').all())await summary.tap()
    const cut=await page.evaluate(id=>[...document.querySelectorAll('#'+id+' :is(button,input)')].filter(el=>{
      const {left,right,width}=el.getBoundingClientRect()
      return width&&(left<0||right>innerWidth||el.scrollWidth>el.clientWidth+2&&el.type!=='text')
    }).map(el=>el.outerHTML.slice(0,90)),tab)
    assert.deepEqual(cut,[],tab)
  }
  await page.tap('[data-tab=flutes]')
  assert.equal(await page.evaluate(()=>scrollY),0)
  await page.tap('[data-scope="2"]')
  await page.tap('[data-part="3"]')
  assert.equal((await draft(page)).overrides[2].lit,0b01111)
  await page.fill('#title','W'.repeat(48))
  await page.tap('#designs')
  await page.tap('#keep')
  assert.ok(await page.evaluate(()=>{const edge=document.querySelector('#content').getBoundingClientRect().right;return [...document.querySelectorAll('#content button')].every(b=>b.getBoundingClientRect().right<=edge+.5)}))
  await page.tap('#close')
  await page.tap('#share')
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth),width)
})
})
