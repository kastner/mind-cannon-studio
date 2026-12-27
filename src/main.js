import {Undo2,Redo2,FolderOpen,Link2,Download,Rotate3D,LoaderCircle,Plus,Shuffle,X,Ban,Upload,Pencil,Trash2,Check,Save,Image as Picture,RotateCcw} from 'lucide'
import {ranges,layers,choices,initial,fields,chamber,chambers,edit,removeColor,checkDrawing,fitImport,template,useEmoji,spellOut,onChamber,editable,place,validate} from './model.js'
import {library,filamentOf} from './filaments.js'
import {symbols,symbolShapes,countBits} from './symbols.js'
import {families,familyOf} from './versions.js'
import {cleanText,caption,LETTERS,smallEmoji,missingEmoji} from './lettering.js'
import smallDrawings from './assets/small.json' with {type:'json'}
import {drawEmoji,emojiName,emojiIn,searchEmoji} from './emoji.js'
import {decode,link,saveFile} from './share.js'
import {importSVG} from './importSVG.js'
import {editPaths} from './pathEditor.js'
import {pathData,iconSVG} from './drawing.js'
import {viewport} from './view.js'
import workerSource from 'bundled:worker'

useEmoji(drawEmoji)
const $=selector=>document.querySelector(selector)
const all=(selector,root=document)=>[...root.querySelectorAll(selector)]
const press=(el,on)=>el.setAttribute('aria-pressed',!!on)
const icons={Undo2,Redo2,FolderOpen,Link2,Download,Rotate3D,LoaderCircle,Plus,Shuffle,X,Ban,Upload,Pencil,Trash2,Check,Save,Picture,RotateCcw}
const icon=name=>iconSVG(icons[name])
function picture(loops,w,h=w,faded=[]){
  return '<svg aria-hidden="true" viewBox="'+[-w,-h,2*w,2*h].join(' ')+'"><path opacity=".25" d="'+pathData(faded)+'"/><path d="'+pathData(loops)+'"/></svg>'
}
const thumbnail=loops=>picture(loops,Math.max(...loops.flat(2).map(Math.abs))*1.05)
// Leaving a field updates the page between the press and release of a click.
// A button that is redrawn in between never gets that click.
function fill(el,html){
  if(el.filled!==html)el.innerHTML=el.filled=html
}

// ---- Page fixtures -------------------------------------------------------
const sliders={Scale:['Size',1,'%'],Turn:['Rotation',5,'°'],Shift:['Position',1,'mm'],Mm:['Bore',.05,'mm']}
const titles={motif:'Motif',frame:'Frame',symbol:'Symbol'}
const slot=key=>'<div data-slider="'+key+'"></div>'
const toggle=(key,label)=>'<label class="row">'+label+'<input type="checkbox" role="switch" data-key="'+key+'"></label>'
for(const section of all('[data-layer]')){
  const name=section.dataset.layer,title=titles[name]
  section.innerHTML='<div class="row"><h2>'+title+'</h2><div class="row"><button class="link" data-edit="'+name+'">'+icon('Pencil')+'Edit shape</button>'+
    '<button class="link" data-import="'+name+'">'+icon('Upload')+'Import SVG</button></div></div>'+
    '<div class="tiles '+name+'">'+Object.entries(choices[name]).map(([key,label])=>
      '<button data-key="'+name+'" data-value="'+key+'"'+(name==='motif'&&families[key]?' class="many" data-count="'+families[key].names.length+'"':'')+'>'+(name==='frame'?picture(template({frame:key},name),28,12):name==='motif'?picture(template({motif:key},name),9.3):picture(symbolShapes(key,key==='moon'?1:31).on,2.8))+label+'</button>').join('')+
    '<button data-key="'+name+'" data-value="custom" hidden><i></i>Yours</button><button data-key="'+name+'" data-value="none">'+icon('Ban')+'None</button></div>'+
    (name==='motif'?'<div id="emoji"><input type="text" placeholder="Any emoji, or a word like cat" aria-label="Use an emoji" spellcheck="false" autocomplete="off" autocapitalize="none">'+
      '<div class="six" role="group" aria-label="Emoji"></div><p class="help"></p></div><div id="versions"><div class="five" role="group" aria-label="Artwork on each chamber"></div>'+
      '<div class="six" role="group" aria-label="Versions"></div><p class="help"></p>'+
      '<div class="row"><span class="help">One on each chamber</span><div class="seg" role="group" aria-label="One on each chamber"><button data-fill="1">1 to 5</button><button data-fill="-1">5 to 1</button></div></div></div>':'')+
    '<div data-while="'+name+'">'+(name==='symbol'?'<div id="counting" class="seg wide" role="group" aria-label="Lit parts">'+
      [['-1','1 to 5'],['-2','5 to 1'],['31','All lit']].map(([v,label])=>'<button data-key="lit" data-value="'+v+'">'+label+'</button>').join('')+
      '</div><div id="parts"></div><p class="help" id="partsHelp"></p>':'')+
    '<div class="inks" data-inks="'+name+'Ink"></div>'+
    '<details><summary>Adjust</summary>'+slot(name+'Scale')+slot(name+'Turn')+
    (name==='symbol'?'':slot(name+'Shift'))+toggle(name+'Flip','Flip')+
    (name==='symbol'?toggle('etch','Engrave unlit parts'):toggle(name+'Pair','Mirrored pair'))+'<p class="help" data-limit="'+name+'"></p></details></div>'
}
for(const el of all('[data-slider]')){
  const key=el.dataset.slider,[min,max]=ranges[key],[label,step,unit]=sliders[key.match(/[A-Z]\w+$/)[0]]
  const limits='data-key="'+key+'" aria-label="'+label+'" min="'+min+'" max="'+max+'"'
  el.className='slider'
  el.innerHTML='<span>'+label+'</span><input type="range" '+limits+' step="'+step+'"><label><input type="number" '+limits+' step="'+(step<1?step:1)+'">'+unit+'</label>'
}
all('[data-i]').forEach(el=>el.outerHTML=icon(el.dataset.i))

let toastTimer
function toast(text,ms=4500){
  clearTimeout(toastTimer)
  $('#toast').textContent=text
  $('#toast').hidePopover()
  $('#toast').showPopover()
  toastTimer=setTimeout(()=>$('#toast').hidePopover(),ms)
}

// ---- The design, undo and storage ----------------------------------------
const DRAFT='cylinderStudio',SAVED=DRAFT+':saved'
const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b)
function read(key){
  try{return JSON.parse(localStorage.getItem(key))}catch{return null}
}
function store(key,value){
  try{localStorage.setItem(key,JSON.stringify(value));return true}
  catch{toast('This browser can’t save designs. Use Designs → Save a file to keep your work.');return false}
}
function valid(design){
  try{return validate(design)}catch{return null}
}
// Read each time, because another tab may have saved something.
const savedDesigns=()=>[read(SAVED)??[]].flat().map(valid).filter(Boolean)
let design=valid(read(DRAFT))??initial
let undo=[],redo=[],held=null,scope=-1,tab='artwork'

function settle(before){
  held=null
  if(before&&!same(before,design)){
    undo=[...undo.slice(-49),before]
    redo=[]
  }
  store(DRAFT,design)
}
// A live change comes from a slider that is still moving. The whole drag
// becomes one undo step when it ends.
function update(next,live=false){
  const before=design
  design=next
  if(live)held??=before
  else settle(held??before)
  refresh()
}
const finish=()=>held&&(settle(held),refresh())
function travel(from,to){
  finish()
  if(!from.length)return
  to.push(design)
  design=from.pop()
  store(DRAFT,design)
  refresh()
}
$('#undo').onclick=()=>travel(undo,redo)
$('#redo').onclick=()=>travel(redo,undo)
addEventListener('keydown',e=>{
  if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='z'&&!document.querySelector('dialog[open]')&&!e.target.matches('[type=text],[type=number]')){
    e.preventDefault()
    e.shiftKey?travel(redo,undo):travel(undo,redo)
  }
})
// Settings of one chamber, or the shared ones while All is selected.
const current=()=>scope<0?design:{...design,...design.overrides[scope]}
// The same with lit parts and text worked out. All uses chamber 1 as the example.
const shownChamber=()=>scope<0?chamber({...design,overrides:[{}]},0):chamber(design,scope)
function change(patch,live){
  const local=Object.keys(patch)[0] in fields
  update(local?edit(design,scope,patch):{...design,...patch},live)
}

// ---- The 3D view -----------------------------------------------------------
let scene=null,view='studio'
function show(name){
  view=name
  const a=chamber(design,Math.max(0,scope)),turn=name==='flute'||a.motif==='none'?a.textTurn:a.motifTurn
  scene?.view(name,name==='rear'?0:Math.max(0,scope),name==='rear'?0:Math.round(turn/90)*Math.PI/2)
  showView()
}
function showView(){
  all('[data-view]').forEach(b=>press(b,b.dataset.view===view))
  press($('#spin'),view==='spin')
}
// Editing brings the part into view, unless someone turned the cylinder by hand.
function reveal(el){
  const wanted=el.closest('[data-shows]')?.dataset.shows
  if(wanted&&view!==wanted&&(view||wanted==='rear'))show(wanted)
}
all('[data-view]').forEach(b=>b.onclick=()=>show(b.dataset.view))
$('#spin').onclick=()=>{
  if(view==='spin'){view='';scene?.stop()}
  else{view='spin';scene?.spin()}
  showView()
}

// ---- Building in the worker ------------------------------------------------
// One build runs at a time. A drag only ever queues the newest design.
let worker,busy=false,queued=false,built='',inks=[],hours=0,failed=false,busyTimer
const shape=d=>JSON.stringify({...d,title:'',colors:d.colors.length})
function launch(){
  const url=URL.createObjectURL(new Blob([workerSource],{type:'text/javascript'}))
  worker=new Worker(url)
  URL.revokeObjectURL(url)
  worker.onerror=()=>stuck('This browser can’t run the 3D engine. Try a current version of Chrome, Safari or Firefox.')
  worker.onmessage=({data})=>{
    busy=false
    clearTimeout(busyTimer)
    if($('#download')?.disabled)dialog.close()
    $('#busy').hidden=true
    if(data.file){
      saveFile(data.file,'model/3mf',fileName(data.title)+'.3mf')
      toast('Saved. Open it in Bambu Studio as a project.')
    }else if(data.error){
      failed=true
      if(!queued)toast(data.error+' The preview shows the last version that worked.',8000)
    }else{
      failed=false
      inks=data.parts.map(p=>p.ink)
      hours=data.hours
      scene?.show(data.parts,data.lengthMm)
    }
    if(queued)build()
    showStatus()
  }
}
function send(message){
  busy=true
  worker.postMessage(message)
}
function build(){
  built=shape(design)
  queued=busy
  if(!busy){
    send({design:spellOut(design)})
    busyTimer=setTimeout(()=>$('#busy').hidden=false,500)
  }
  showStatus()
}
function stuck(text){
  $('#busy').innerHTML=text
  $('#busy').hidden=false
  $('#export').disabled=true
}
const fileName=title=>title.replace(/[^\p{L}\p{N}]+/gu,'-').replace(/^-|-$/g,'')||'Cylinder'
const plural=(n,word)=>n+' '+word+(n===1?'':'s')
function showStatus(){
  $('#export').disabled=busy||failed||!inks.length
  $('#status').textContent=design.lengthMm.toFixed(1)+' mm · '+plural(inks.length||design.colors.length,'filament')+(hours?' · about '+Math.round(hours)+' h to print':'')
}

// ---- Controls ----------------------------------------------------------------
// Every control names the setting it edits in data-key.
document.addEventListener('click',e=>{
  const b=e.target.closest('button[data-value]')
  if(!b)return
  const {key,value}=b.dataset
  if(b.matches('.tiles.motif button')){
    // Tapping a motif that is already in use keeps the versions that were picked.
    const used=scope<0?chambers(design):[shownChamber()]
    if(families[value]&&used.every(a=>familyOf(a.motif)===value)){showVersions();return reveal(b)}
  }
  // Counting on all chambers also makes the unlit parts look the same on each.
  change({[key]:isNaN(value)?value:+value,...key==='lit'&&scope<0&&{etch:design.etch}})
  reveal(b)
  if(b.matches('.many'))showVersions()
})
function input(el,live){
  const {key}=el.dataset
  let value
  if(el.type==='checkbox')value=el.checked
  else if(el.type==='text'){
    value=cleanText(el.value)
    const missing=missingEmoji(el.value),old=current()[key]
    if(missing)toast(missing+' is too detailed for the flutes. It works as a motif on the Artwork tab.')
    // A full word stays as it is.
    if(Array.from(cleanText(el.value,99)).length>LETTERS&&Array.from(old).length===LETTERS)value=old
    if(value!==el.value){
      const at=Math.min(value.length,cleanText(el.value.slice(0,el.selectionStart)).length)
      el.value=value
      el.setSelectionRange(at,at)
    }
  }else{
    const [min,max]=ranges[key]
    if(el.value==='')return refresh()
    value=Math.max(min,Math.min(max,+el.value))
    value=key==='boreMm'?Math.round(value*20)/20:Math.round(value)
  }
  change({[key]:value},live)
  reveal(el)
}
document.addEventListener('input',e=>{if(e.target.dataset.key&&['text','range'].includes(e.target.type))input(e.target,true)})
document.addEventListener('change',e=>{
  if(!e.target.dataset.key)return
  if(['text','range'].includes(e.target.type))finish()
  else input(e.target,false)
})
addEventListener('keydown',e=>{if(e.key==='Enter'&&e.target.matches('input'))e.target.blur()})

// The buttons add an emoji to the word that was edited last.
let word=$('[data-key=left]')
all('.words input').forEach(el=>el.addEventListener('focus',()=>{word=el}))
$('#smallEmoji').innerHTML=smallEmoji.map(e=>'<button data-small="'+e+'" aria-label="'+emojiName(e)+'" title="'+emojiName(e)+'">'+
  picture(smallDrawings[e].map(l=>l.map(([x,y])=>[.83*x,y])),2.8)+'</button>').join('')
all('[data-small]').forEach(b=>b.onclick=()=>{
  if(Array.from(word.value).length>=LETTERS)return toast('A word can have '+LETTERS+' letters. Remove one first.')
  const at=word.selectionEnd??word.value.length
  word.value=word.value.slice(0,at)+b.dataset.small+word.value.slice(at)
  word.setSelectionRange(at+b.dataset.small.length,at+b.dataset.small.length)
  input(word,false)
})

// Any emoji as the motif: type it, or find it by name.
const popular=['💀','👻','🔥','🚀','🐙','🐉','🦄','🍕','⚔','🎲','🧙','👾'],[emojiBox,emojiList,emojiHelp]=$('#emoji').children
let emojiOpen=false
const emojiButtons=new Map()
function emojiButton(e){
  if(!emojiButtons.has(e))emojiButtons.set(e,'<button data-key="motif" data-value="'+e+'" aria-label="'+emojiName(e)+'" title="'+emojiName(e)+'">'+picture(drawEmoji(e),9.6)+'</button>')
  return emojiButtons.get(e)
}
function renderEmoji(){
  const text=emojiBox.value.trim(),found=searchEmoji(text,24)
  const used=[...new Set(chambers(design).map(a=>a.motif))].filter(emojiName)
  emojiList.hidden=!emojiOpen&&!used.length||text.length>1&&!found.length
  emojiHelp.hidden=text.length<2||found.length>0
  emojiHelp.textContent='No emoji has that in its name. You can type the emoji itself.'
  fill(emojiList,(text.length>1?found:[...new Set([...used,...popular])].slice(0,12)).map(emojiButton).join(''))
}
emojiBox.onfocus=()=>{emojiOpen=true;refresh()}
emojiBox.oninput=()=>{
  const typed=emojiIn(emojiBox.value)
  if(typed){
    emojiBox.value=''
    change({motif:typed})
    reveal(emojiBox)
    emojiBox.blur()
    showVersions()
  }else refresh()
}
emojiBox.onkeydown=e=>{if(e.key==='Enter')emojiList.querySelector('button')?.click()}

all('[data-direction]').forEach(b=>b.onclick=()=>{
  change({textTurn:+b.dataset.direction,symbolTurn:+b.dataset.direction})
  show('flute')
})
$('#title').onchange=e=>update({...design,title:e.target.value.trim()||design.title})

const partsOf={artwork:/^(motif|frame)/,flutes:/^(symbol|lit|etch|left|right|text|dots)/}
// A drawing that is kept but not in use doesn't make a chamber different.
const isLocal=i=>Object.keys(design.overrides[i]).some(k=>partsOf[tab]?.test(k)&&
  (!/Art|Masks/.test(k)||{...design,...design.overrides[i]}[k.replace(/Art|Masks/,'')]==='custom'))
function select(i){
  scope=i
  refresh()
  show(tab==='flutes'?'flute':'side')
}
all('[data-scope]').forEach(b=>b.onclick=()=>select(+b.dataset.scope))
$('#reset').onclick=()=>update({...design,overrides:design.overrides.map((own,i)=>
  scope<0||scope===i?Object.fromEntries(Object.entries(own).filter(([k])=>!partsOf[tab].test(k))):own)})
all('[data-tab]').forEach(b=>b.onclick=()=>{
  tab=b.dataset.tab
  refresh()
  $('.pane').scrollTop=0
  scrollTo(0,0)
  if(partsOf[tab])show(tab==='flutes'?'flute':'side')
})

// The artwork on each chamber, and the versions of the motif in use.
function renderVersions(){
  const [slots,row,help,fills]=$('#versions').children,every=chambers(design)
  const kinds=scope<0?every.map(a=>a.motif):[every[scope].motif],family=familyOf(kinds[0]),{names,order}=families[family]??{}
  const several=names&&kinds.every(k=>familyOf(k)===family)
  fill(slots,every.map((a,i)=>{
    const loops=a.motif==='custom'?onChamber(a.motifArt,a.motifMasks,i):template(a,'motif')
    return '<button data-scope="'+i+'" aria-label="Artwork on chamber '+(i+1)+'">'+(!loops.length?icon('Ban'):a.motif==='custom'?thumbnail(loops):picture(loops,9.6))+(i+1)+'</button>'
  }).join(''))
  all('button',slots).forEach((b,i)=>{
    press(b,i===scope)
    b.onclick=()=>steady(b,()=>select(i))
  })
  row.hidden=fills.hidden=!several
  row.className=order?.length>5?'five':'six'
  if(several)fill(row,[0,...order].map(i=>{
    const kind=i?family+'-'+i:family,label=i?names[i-1]:'Classic'
    return '<button data-key="motif" data-value="'+kind+'" aria-label="'+label+'" title="'+label+'">'+picture(template({motif:kind},'motif'),9.6)+'</button>'
  }).join(''))
  all('button',row).forEach(b=>press(b,kinds.every(k=>k===b.dataset.value)))
  help.textContent=scope<0?several?'Pick a chamber, then its version.':'Pick a chamber to give it its own artwork.':
    'Chamber '+(scope+1)+': '+(several?kinds[0]===family?'Classic':names[kinds[0].slice(-1)-1]:'pick its artwork above.')
  all('button',fills).forEach(b=>{
    const five=order?.slice(0,5).map(n=>family+'-'+n)??[]
    if(b.dataset.fill<0)five.reverse()
    press(b,same(five,every.map(a=>a.motif)))
    b.onclick=()=>{
      scope=-1
      steady(b,()=>update(five.reduce((d,motif,i)=>edit(d,i,{motif}),edit(design,-1,{motif:family}))))
      reveal(b)
    }
  })
}
// The reset button above comes and goes. Keep what was tapped where it was.
function steady(el,act){
  const top=()=>el.getBoundingClientRect().top,before=top()
  act()
  scrollBy(0,top()-before)
  $('.pane').scrollBy(0,top()-before)
}
const showVersions=()=>$('#versions').scrollIntoView({block:'nearest',behavior:'smooth'})

// Lit parts: a small picture of each chamber, or the parts of one symbol.
function renderParts(){
  const a=shownChamber(),symbol=symbols[a.symbol],box=$('#parts')
  $('#counting').hidden=scope>=0||!symbol
  $('#counting').lastElementChild.hidden=!!symbol?.phases
  box.hidden=$('#partsHelp').hidden=!symbol
  $('[data-key=etch]').parentElement.hidden=!symbol
  if(!symbol)return
  const draw=(mask,name=a.symbol)=>{
    const {on,off}=symbolShapes(name,mask)
    return picture(on,2.8,2.8,off)
  }
  if(scope<0||symbol.phases){
    box.className='five'
    fill(box,[1,2,3,4,5].map(n=>{
      const c=chamber(design,n-1),mask=(1<<n)-1,own=c.symbol==='custom'?onChamber(c.symbolArt,c.symbolMasks,n-1):[]
      return scope<0?'<button data-scope="'+(n-1)+'" aria-label="Edit chamber '+n+'">'+(symbols[c.symbol]?draw(c.lit,c.symbol):own.length?thumbnail(own):icon('Ban'))+n+'</button>':
        '<button data-key="lit" data-value="'+mask+'" aria-label="'+symbol.names[n-1]+'" title="'+symbol.names[n-1]+'">'+draw(mask)+'</button>'
    }).join(''))
    all('[data-scope]',box).forEach(b=>b.onclick=()=>steady(box,()=>select(+b.dataset.scope)))
    all('[data-value]',box).forEach((b,i)=>press(b,countBits(a.lit)===i+1))
  }else{
    box.className='picker'
    fill(box,'<svg viewBox="-2.8 -2.8 5.6 5.6" role="group" aria-label="'+symbol.label+' parts"><path d="'+pathData(symbol.base)+'"/>'+symbol.parts.map((loop,i)=>
      '<path role="button" tabindex="0" data-part="'+i+'" aria-label="'+symbol.part+' '+(i+1)+'" d="'+pathData([loop])+'"/>').join('')+'</svg>')
    all('[data-part]',box).forEach((part,i)=>press(part,a.lit&1<<i))
    box.firstChild.style.transform='rotate('+(a.symbolTurn-Math.round(a.textTurn/90)*90)+'deg)'+(a.symbolFlip?' scale(-1,1)':'')
  }
  $('#partsHelp').textContent=scope<0?'Pick a chamber to choose its '+symbol.part+(symbol.phases?'.':'s.'):
    symbol.phases?'Pick a phase for this chamber.':'Tap a '+symbol.part+' to light it or turn it off.'
}
function tapPart(e){
  const part=e.target.closest?.('[data-part]')
  if(!part||(e.type==='keydown'&&!['Enter',' '].includes(e.key)))return
  e.preventDefault()
  change({lit:shownChamber().lit^1<<part.dataset.part})
  reveal($('#parts'))
}
$('#parts').addEventListener('click',tapPart)
$('#parts').addEventListener('keydown',tapPart)

// ---- Drawings ------------------------------------------------------------------
function useDrawing(name,loops,masks=[]){
  change({[name]:'custom',[name+'Art']:checkDrawing(loops),[name+'Masks']:masks})
  reveal($('[data-layer='+name+']'))
}
all('[data-edit]').forEach(b=>b.onclick=()=>{
  const name=b.dataset.edit,d=current(),everywhere=scope<0
  let {loops,masks}=editable(everywhere?d:{...d,...shownChamber(),overrides:[{}]},name)
  if(!everywhere&&d[name]==='custom')loops=onChamber(loops,masks,scope)
  if(!loops.length)return toast('There is no shape to edit on this chamber.')
  editPaths({loops,masks:everywhere?masks:undefined,title:titles[name]+(everywhere?' on all chambers':' on chamber '+(scope+1)),
    onApply:(edited,visibility)=>useDrawing(name,edited,visibility)})
})
let importing='motif'
all('[data-import]').forEach(b=>b.onclick=()=>{
  importing=b.dataset.import
  $('#svgFile').click()
})
async function openSVG(file,name){
  try{
    if(file.size>524288)throw Error('Choose an SVG smaller than 512 KB.')
    useDrawing(name,fitImport(importSVG(await file.text()).loops,name))
  }catch(e){toast(e.message,7000)}
}
async function openDesign(file){
  try{
    if(file.size>2097152)throw Error('Choose a design file smaller than 2 MB.')
    let raw
    try{raw=JSON.parse(await file.text())}catch{throw Error('This is not a Cylinder Studio design.')}
    replaceDesign(validate(raw))
    $('#dialog').close()
  }catch(e){toast(e.message,7000)}
}
for(const [id,open] of [['#svgFile',f=>openSVG(f,importing)],['#designFile',openDesign]])$(id).onchange=e=>{
  const [file]=e.target.files
  e.target.value=''
  if(file)open(file)
}
addEventListener('dragover',e=>e.preventDefault())
addEventListener('drop',e=>{
  e.preventDefault()
  const [file]=e.dataTransfer.files
  if(!file||document.querySelector('dialog[open]'))return
  if(/\.json$/i.test(file.name))openDesign(file)
  else openSVG(file,e.target.closest?.('[data-layer]')?.dataset.layer??(tab==='flutes'?'symbol':'motif'))
})

// ---- Colors --------------------------------------------------------------------
const white='#f4f1ea'
const colorways=[
  ['Mind Cannon','000000','c52c18'],['Iris','252637','b5a3ff','7d92d5'],['Tide','112f3a','a1f4e6','4dbbad'],['Solstice','40232e','ffce82','f38d71'],
  ['Orchid','462848','ffc1dc','c982c0'],['Blueprint','1f2024','2795f4'],['Lichen','19392e','d2e794','6cba8c'],['Dusk','27223d','fc91a8','887fd3'],
  ['Sorbet','ffcfac','8a3154','c6566a'],['Moss','29352a','edd7ab','a6be60'],['Breeze','bfe4ee','183664','3778a9'],['Opal','eeeade','3e487b','8d6fb7'],
  ['Magma','351c25','ff945c','ef5b4d'],['Lagoon','102c40','7bc9ff','41dcba'],['Quartz','382e49','efd7ff','c994f2'],['Pollen','282730','ffe198','e99552'],
  ['Gilt','262529','f6c571','bf955e'],['Cherry','431927','ffa6bd','eb6389'],
].map(([name,...c])=>[name,[...c.map(v=>'#'+v),white,'#8a8f9c'].slice(0,4)])
let ideas=colorways.slice(0,6)
$('#shuffle').onclick=()=>{
  const rest=colorways.filter(c=>!ideas.includes(c))
  ideas=Array.from({length:6},()=>rest.splice(Math.floor(Math.random()*rest.length),1)[0])
  renderColors()
}
// The filament that a tap in the library changes.
let slotIndex=0
const slotName=i=>i?'Color '+(i+1):'Cylinder'
$('#library').innerHTML=Object.entries(library).map(([material,rolls])=>'<h3>'+material+'</h3><div class="tiles">'+
  rolls.map(([name,maker,color])=>'<button data-roll="'+color+'"><i style="background:'+color+'"></i><b>'+name+'</b><small>'+maker+'</small></button>').join('')+'</div>').join('')
all('[data-roll]').forEach(el=>el.onclick=()=>setColor(slotIndex,el.dataset.roll))
$('#addColor').onclick=()=>{
  slotIndex=design.colors.length
  update({...design,colors:[...design.colors,[white,'#8a8f9c','#2795f4','#e8b04a'].find(c=>!design.colors.includes(c))]})
}
function setColor(i,value,live){
  update({...design,colors:design.colors.map((c,j)=>i===j?value:c)},live)
}
function renderColors(){
  const {colors}=design,a=shownChamber()
  const art=[template(a,'motif'),template(a,'symbol'),template(initial,'motif')].find(loops=>loops.length)
  const size=Math.max(...art.flat(2).map(Math.abs))*1.25
  fill($('#filaments'),colors.map((_,i)=>'<div class="row"><label><input type="color" data-color="'+i+'"><span>'+slotName(i)+'<small></small></span></label>'+
    '<input type="text" data-hex="'+i+'" maxlength="7" spellcheck="false" aria-label="'+slotName(i)+' hex code">'+
    (i?'<button class="icon" data-remove="'+i+'" aria-label="Remove color '+(i+1)+'">'+icon('X')+'</button>':'<span class="icon"></span>')+'</div>').join(''))
  all('[data-color]').forEach(el=>{
    el.oninput=()=>setColor(+el.dataset.color,el.value,true)
    el.onchange=finish
  })
  all('[data-hex]').forEach(el=>el.onchange=()=>{
    const hex=el.value.trim().replace(/^#?/,'#').toLowerCase()
    if(/^#[\da-f]{6}$/.test(hex))setColor(+el.dataset.hex,hex)
    else{toast('Type a color like #c52c18.');renderColors()}
  })
  all('[data-remove]').forEach(el=>el.onclick=()=>update(removeColor(design,+el.dataset.remove)))
  all('[data-color]').forEach((el,i)=>el.value=colors[i])
  all('[data-hex]').forEach((el,i)=>el.value=colors[i])
  all('#filaments small').forEach((el,i)=>el.textContent=filamentOf[colors[i]]??'Custom color')
  $('#addColor').disabled=colors.length===4
  slotIndex=Math.min(slotIndex,colors.length-1)
  fill($('#slots'),colors.map((_,i)=>'<button data-slot="'+i+'"><i></i>'+slotName(i)+'</button>').join(''))
  all('[data-slot]').forEach((el,i)=>{
    press(el,i===slotIndex)
    el.firstChild.style.background=colors[i]
    el.onclick=()=>{slotIndex=i;renderColors()}
  })
  all('[data-roll]').forEach(el=>press(el,el.dataset.roll===colors[slotIndex]))
  fill($('#colorways'),ideas.map(([name,c],i)=>'<button data-idea="'+i+'"><span style="background:'+c[0]+';color:'+c[Math.min(1,colors.length-1)]+'">'+
    picture(art,size)+'</span>'+name+'</button>').join(''))
  all('[data-idea]').forEach((el,i)=>{
    const idea=ideas[i][1].slice(0,colors.length)
    press(el,same(idea,colors))
    el.onclick=()=>update({...design,colors:idea})
  })
  scene?.paint(colors)
}
function renderInks(){
  const labels={leftInk:$('#firstWord').textContent,rightInk:$('#secondWord').textContent}
  for(const el of all('[data-inks]')){
    const key=el.dataset.inks,isText=key in labels,choice=(value,text,style='')=>'<button data-key="'+key+'" data-value="'+value+'" '+style+'>'+text+'</button>'
    fill(el,'<span></span>'+design.colors.map((c,i)=>
      choice(i,'','class="swatch" style="background:'+c+'" title="'+(i?'Color '+(i+1):'Cylinder color')+'" aria-label="'+(i?'Color '+(i+1):'Cylinder color')+'"')).join('')+
      (isText?choice(-1,'Engrave','class="outline"'):''))
    el.firstChild.textContent=isText?labels[key]+' color':'Color'
  }
}

// ---- Showing the current state --------------------------------------------------
function refresh(){
  const focused=document.activeElement
  const d=current(),a=shownChamber(),vertical=Math.round(d.textTurn/90)%2!==0
  $('#undo').disabled=!undo.length&&!held
  $('#redo').disabled=!redo.length
  if(document.activeElement!==$('#title'))$('#title').value=design.title
  document.title=design.title+' · Cylinder Studio'
  all('[data-tab]').forEach(b=>{
    press(b,b.dataset.tab===tab)
    $('#'+b.dataset.tab).hidden=b.dataset.tab!==tab
  })
  $('#scope').hidden=!partsOf[tab]
  all('#scope [data-scope]').forEach(b=>{
    const i=+b.dataset.scope
    press(b,i===scope)
    b.classList.toggle('local',i>=0&&isLocal(i))
  })
  $('#reset').hidden=scope<0&&!design.overrides.some((_,i)=>isLocal(i))
  $('#reset').disabled=scope>=0&&!isLocal(scope)
  $('#reset').textContent=scope<0?'Make all chambers the same':'Reset chamber '+(scope+1)
  $('#firstWord').textContent=vertical?'Top':'Left'
  $('#secondWord').textContent=vertical?'Bottom':'Right'
  for(const name of layers){
    const custom=$('[data-key='+name+'][data-value=custom]')
    custom.hidden=!d[name+'Art']
    if(d[name+'Art'])fill(custom.firstElementChild,name==='frame'?picture(d.frameArt,28,12):thumbnail(d[name+'Art']))
    $('[data-edit='+name+']').disabled=d[name]==='none'
    $('[data-while='+name+']').hidden=d[name]==='none'
    if(name!=='symbol')$('[data-slider='+name+'Shift]').hidden=d[name+'Pair']
    const {limit}=place(a,name)
    $('[data-limit='+name+']').textContent=limit<.995?'Shown at '+Math.round(d[name+'Scale']*limit)+'% to fit the space.':''
  }
  all('[data-direction]').forEach(b=>press(b,d.textTurn===+b.dataset.direction))
  $('#thin').hidden=!caption(a.left,a.right,a.textScale,a.textTurn).thin
  $('#dotsHelp').textContent=symbols[a.symbol]?.parts?'Auto adds one dot for each lit '+symbols[a.symbol].part+'.':
    symbols[a.symbol]?'Auto shows which phase it is, 1 to 5.':'Auto shows the chamber number.'
  renderInks()
  renderColors()
  renderParts()
  renderVersions()
  renderEmoji()
  for(const el of all('[data-key]')){
    const {key,value}=el.dataset
    if(value!==undefined){if(!el.closest('#parts,#versions'))press(el,(key==='motif'?familyOf(d.motif):String(d[key]))===value)}
    else if(el.type==='checkbox')el.checked=d[key]
    else if(el!==document.activeElement||el.type==='range')el.value=key==='boreMm'&&el.type==='number'?d[key].toFixed(2):d[key]
    if(el.type==='range')el.style.setProperty('--at',(d[key]-el.min)/(el.max-el.min)*100+'%')
  }
  // Some controls are redrawn. Put the keyboard focus back where it was.
  if(!focused.isConnected)$(Object.entries(focused.dataset).map(([k,v])=>'[data-'+k+'="'+v+'"]').join(''))?.focus()
  if(built!==shape(design))build()
  showStatus()
}

// ---- Dialogs ---------------------------------------------------------------------
const dialog=$('#dialog')
function openDialog(title,html){
  $('#dialog h2').textContent=title
  $('#content').innerHTML=html
  if(!dialog.open)dialog.showModal()
}
$('#close').onclick=()=>dialog.close()
dialog.addEventListener('click',e=>{if(e.target===dialog)dialog.close()})

function replaceDesign(next){
  scope=-1
  update(next)
  show('studio')
}
function keepCopy(){
  const saved=savedDesigns()
  return saved.some(d=>same(d,design))||store(SAVED,[design,...saved])
}
$('#designs').onclick=function open(){
  const saved=savedDesigns()
  openDialog('Designs','<button class="primary wide" id="keep">'+icon('Save')+'Save “<span></span>”</button><div id="saved"></div>'+
    '<div class="pair"><button class="outline" id="toFile">'+icon('Download')+'Save a file</button><button class="outline" id="fromFile">'+icon('FolderOpen')+'Open a file</button></div>'+
    '<button class="link" id="startOver">'+icon('RotateCcw')+'Start over with the original design</button>')
  $('#keep span').textContent=design.title
  $('#keep').onclick=()=>{if(keepCopy())open()}
  $('#keep').disabled=saved.some(d=>same(d,design))
  $('#saved').innerHTML=saved.map((d,i)=>'<div class="row"><button class="outline" data-open="'+i+'">'+d.colors.map(c=>'<i style="background:'+c+'"></i>').join('')+'<span></span></button>'+
    '<button class="icon" data-delete="'+i+'" aria-label="Delete">'+icon('Trash2')+'</button></div>').join('')||'<p class="help">Saved designs stay in this browser.</p>'
  all('[data-open]').forEach((b,i)=>{
    b.lastElementChild.textContent=saved[i].title
    b.onclick=()=>{dialog.close();replaceDesign(saved[i])}
  })
  all('[data-delete]').forEach((b,i)=>b.onclick=()=>{
    if(!confirm('Delete “'+saved[i].title+'”?'))return
    if(store(SAVED,savedDesigns().filter(d=>!same(d,saved[i]))))open()
  })
  $('#toFile').onclick=()=>saveFile(JSON.stringify(design),'application/json',fileName(design.title)+'.json')
  $('#fromFile').onclick=()=>$('#designFile').click()
  $('#startOver').onclick=()=>{dialog.close();replaceDesign(initial)}
}
$('#share').onclick=()=>{
  const url=link(design)
  openDialog('Share','<p>Anyone with the link gets their own copy to edit, with your artwork in it.</p>'+
    (url.length>8000?'<p>Your drawings make this link long, and some messaging apps cut long links off. If it doesn’t open, use Designs → Save a file and send that.</p>':'')+
    '<input type="url" id="link" readonly aria-label="Link"><button class="primary wide" id="copy">'+icon('Link2')+'Copy link</button>'+
    '<button class="outline wide" id="png">'+icon('Picture')+'Save a picture</button>')
  $('#link').value=url
  $('#link').onfocus=e=>e.target.select()
  $('#copy').onclick=async()=>{
    try{await navigator.clipboard.writeText(url);$('#copy').innerHTML=icon('Check')+'Copied'}
    catch{$('#link').focus();toast('Copy the selected link.')}
  }
  $('#png').disabled=!scene
  $('#png').onclick=()=>{
    const a=document.createElement('a')
    a.href=scene.picture()
    a.download=fileName(design.title)+'.png'
    a.click()
  }
}
$('#export').onclick=()=>{
  const long=design.lengthMm>70,n=inks.length
  openDialog('Export 3MF','<p><b>'+design.lengthMm.toFixed(1)+' mm long.</b> '+(long?'It needs the long printed carrier and won’t fit a stock blaster. For the stock swing arm, choose 62.1 mm on the Fit tab.':'It fits the stock swing arm. It’s too short for the long printed carrier.')+'</p>'+
    '<p>The file is a Bambu Studio project for an A1 with a 0.4 mm nozzle and '+plural(n,'PLA filament')+'. In Bambu Studio:</p>'+
    '<ol><li>Open it as a project and pick your printer and filaments.</li>'+(n>1?'<li>Recalculate the flushing volumes.</li>':'')+
    '<li>Use the smooth plate, slice, and check that all five bores are open on the first layer.</li></ol>'+
    '<button class="primary wide" id="download">'+icon('Download')+'Download</button>')
  $('#download').onclick=()=>{
    $('#download').disabled=true
    $('#download').textContent='Preparing the file…'
    send({design:spellOut(design),save:true})
    showStatus()
  }
}

// ---- Links -------------------------------------------------------------------------
// A link becomes the current design. The one it replaces goes to Designs.
function openLink(){
  if(!location.hash.startsWith('#design='))return
  try{
    const next=decode(location.hash.slice(8))
    if(!same(next,design)){
      if(!same(design,initial)&&!keepCopy())return
      replaceDesign(next)
    }
  }catch(e){toast(e.message.includes('Studio')?e.message:'This link is incomplete. Ask for it again, or for the design file.',8000)}
  history.replaceState(null,'',location.pathname+location.search)
}
try{
  scene=viewport($('#object'),()=>{view='';showView()})
}catch{toast('This browser can’t show the 3D preview, but you can still design and export.',9000)}
launch()
openLink()
refresh()
show('studio')
addEventListener('hashchange',openLink)
addEventListener('pagehide',finish)
