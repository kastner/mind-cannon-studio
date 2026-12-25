import {
  Pencil,Undo2,Redo2,Share2,History,Download,Box,Maximize,Minimize,Rotate3D,LoaderCircle,
  Mouse,Minus,Plus,Scan,Shuffle,Shapes,Palette,SlidersHorizontal,Upload,RotateCcw,
  FlipHorizontal2,Columns2,Eraser,Layers2,LockKeyhole,X,Ban,Link2,FolderOpen,Save,
  Trash2,Check,FileJson,Image as Picture,Pause,PawPrint
} from 'lucide'
import {patternArt} from './patterns.js'
import {editPaths} from './pathEditor.js'
import {orderedPaw,cleanText,caption} from './flute.js'
import {keys,titles,palette,initial,DEFAULT_BORE_MM,validate,transform,fields,rows,chamber,changes,countBits,originalArt,importedFrame,visiblePaths,
  fluteDefaults,fluteChoices,fluteTemplate,fitFluteArt,fluteShape,filterPaths,hasStages,patternField,patternPaths,fluteRecess,markCount} from './model.js'
import {decode,sharingURL,saveFile} from './share.js'
import {importSVG} from './importSVG.js'
import {viewport} from './view.js'
import shapes from './assets/art.json'
import emblems from './assets/emblems.json'
import workerSource from 'bundled:worker'

const icons={Pencil,Undo2,Redo2,Share2,History,Download,Box,Maximize,Minimize,Rotate3D,LoaderCircle,
  Mouse,Minus,Plus,Scan,Shuffle,Shapes,Palette,SlidersHorizontal,Upload,RotateCcw,
  FlipHorizontal2,Columns2,Eraser,Layers2,LockKeyhole,X,Ban,Link2,FolderOpen,Save,
  Trash2,Check,FileJson,Picture,Pause,PawPrint}
const $=selector=>document.querySelector(selector)
const all=selector=>Array.from(document.querySelectorAll(selector))
const set=(el,state)=>el.setAttribute('aria-pressed',String(!!state))
function icon(name){
  const contents=icons[name].map(([tag,attrs])=>'<'+tag+' '+Object.entries(attrs).map(([k,v])=>k+'="'+v+'"').join(' ')+'/>').join('')
  return '<svg class="i" aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round">'+contents+'</svg>'
}
all('[data-i]').forEach(el=>el.outerHTML=icon(el.dataset.i))
const library={...shapes,...emblems}
let toastTimer
function toast(text,ms=4200){
  clearTimeout(toastTimer)
  $('#message').textContent=text
  $('#message').hidden=false
  toastTimer=setTimeout(()=>$('#message').hidden=true,ms)
}
const currentKey='cylStudio:v1', versionKey=currentKey+':versions'
let storageWarned=false
function store(key,val){
  try{localStorage.setItem(key,JSON.stringify(val));return true}catch{
    if(!storageWarned){toast('Browser storage unavailable. Download a design file to keep your work.');storageWarned=true}
    return false
  }
}
function read(key,fallback){
  try{return JSON.parse(localStorage.getItem(key))??fallback}catch{return fallback}
}
let versions=[]
try{versions=read(versionKey,[]).slice(0,12).map(validate)}catch{}
let design=initial, editingShared=false
const exampleMarks={'#bloom':'flower','#moon':'moon','#spark':'star'}
function showExample(){
  const mark=exampleMarks[location.hash]
  if(location.hash==='#printed'||location.hash==='#flutes'||location.hash==='#vertical'||mark){
    $('[data-tab=flutes]').click()
    if(location.hash==='#vertical')view('upright',0)
    if(mark)$(mq.matches&&patternField(mark)?'#patternFlow':'#fluteSymbol').scrollIntoView({block:'start'})
  }
}
function fromLink(){
  // Examples are snapshots, so opening one cannot overwrite a saved draft.
  if(location.hash==='#vertical')return {...initial,turn:-90,scale:67,frame:'moonvine',fScale:76,
    leftInk:2,rightInk:2,pips:-3,fluteMark:'flower',fluteStage:-1,textTurn:-90}
  if(location.hash==='#spark')return {...initial,fluteMark:'star',fluteStage:-1,leftInk:2,rightInk:1,pips:-3}
  if(exampleMarks[location.hash])return {...initial,fluteMark:exampleMarks[location.hash],fluteStage:-1}
  if(location.hash==='#printed')return {...initial,colors:palette.at(-1).slice(1)}
  if(!location.hash.startsWith('#design='))return
  try{return decode(location.hash.slice(8))}catch{toast('Could not read this design link. Try opening the JSON file instead.')}
}
const incoming=fromLink()
if(incoming){design=incoming;editingShared=true}
else try{design=validate(read(currentKey,initial))}catch{}
let options=palette, undo=[],redo=[],transaction=null,chosenTab='art'
const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b)
function record(previous){
  if(same(previous,design))return
  undo.push(previous)
  if(undo.length>48)undo.shift()
  redo=[]
}
function commit(){
  if(transaction){record(transaction);transaction=null}
  if(!editingShared)store(currentKey,design)
  $('#undo').disabled=!undo.length
  $('#redo').disabled=!redo.length
}
function update(patch,live=false){
  const prev=design
  if(live&&!transaction)transaction=prev
  if(!live)commit()
  design={...prev,...patch}
  if(!live){record(prev);commit()}
  refresh(prev)
}
function travel(back){
  commit()
  const a=back?undo:redo,b=back?redo:undo
  if(!a.length)return
  const prev=design
  b.push(design);design=a.pop()
  commit();refresh(prev)
  if(upright&&chamber(prev,Math.max(scope,0)).textTurn!==rendered().textTurn)readText()
}
$('#undo').onclick=()=>travel(true)
$('#redo').onclick=()=>travel(false)
addEventListener('hashchange',()=>{
  if(location.hash==='#flutes')return $('[data-tab=flutes]').click()
  scope=-1
  const d=fromLink()
  editingShared=!!d
  if(d){
    update(d)
    showExample()
  }
  else try{const saved=validate(read(currentKey,initial));update(saved)}catch{}
})
const modal=$('#modal')
function openDialog(title,html){
  $('#modal h1').textContent=title
  $('#content').innerHTML=html
  if(!modal.open)modal.showModal()
}
$('#close').onclick=()=>modal.close()
modal.addEventListener('click',e=>{
  const r=modal.getBoundingClientRect()
  if(e.target===modal&&(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom))modal.close()
})
let upright=false
const scene=viewport($('#object'),changed=>{
  set($('#spin'),false);$('#spin').innerHTML=icon('Rotate3D')
  if(changed){upright=false;all('[data-view]').forEach(b=>set(b,false))}
})
function view(name,face=0){
  upright=name==='upright'
  if(upright)scene.view('flute',face,chamber(design,face).textTurn*Math.PI/180)
  else scene.view(name,face)
  all('[data-view]').forEach(b=>set(b,b.dataset.view===name))
  set($('#spin'),false);$('#spin').innerHTML=icon('Rotate3D')
}
function readText(){
  view('upright',Math.max(0,scope))
}
$('#readUpright').onclick=readText
all('[data-view]').forEach(b=>b.onclick=()=>view(b.dataset.view,['side','flute'].includes(b.dataset.view)?Math.max(scope,0):0))
$('#spin').onclick=()=>{
  upright=false
  const moving=scene.spin()
  set($('#spin'),moving)
  $('#spin').innerHTML=icon(moving?'Pause':'Rotate3D')
  all('[data-view]').forEach(b=>set(b,false))
}
$('#seeRear').onclick=()=>view('rear')
$('#in').onclick=()=>scene.magnify(1.16)
$('#out').onclick=()=>scene.magnify(1/1.16)
$('#resetView').onclick=()=>view('studio')
$('#expand').onclick=()=>{
  const expanded=document.body.classList.toggle('expanded')
  $('#expand').innerHTML=icon(expanded?'Minimize':'Maximize')
  $('#expand').ariaLabel=$('#expand').title=expanded?'Close full preview':'Expand preview'
}
addEventListener('keydown',e=>{
  if(document.querySelector('dialog[open]'))return
  if(e.key==='Escape'&&document.body.classList.contains('expanded'))$('#expand').click()
  if(e.target instanceof HTMLInputElement)return
  if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='z'){
    e.preventDefault();travel(!e.shiftKey)
  }
})

// Dispatch at most one preview and one pending design. Rapid slider drags
// replace the pending snapshot instead of queuing stale geometry work.
let worker,serial=0,pending=null,active=null,building=false,busyTimer,lastError=null,activeSlots
function launch(){
  const url=URL.createObjectURL(new Blob([workerSource],{type:'text/javascript'}))
  worker=new Worker(url);URL.revokeObjectURL(url)
  worker.onerror=e=>{
    console.error(e.message)
    building=false;active=null;lastError='The model engine could not start. Reload in a current browser.'
    $('#busy span').textContent=lastError;$('#busy').hidden=false
    $('#busy svg').style.display='none'
    if(modal.open)modal.close()
    toast(lastError)
  }
  worker.onmessage=({data})=>{
    if(data.step){
      if($('#progress'))$('#progress').textContent=data.step+'…'
      return
    }
    active=null
    if(data.output){
      building=false
      modal.close()
      if(data.error)toast(data.error,8000)
      else{
        saveFile(data.data,'model/3mf',fileStem()+'.3mf')
        toast('3MF ready. Check filament presets and slice in Bambu Studio.')
      }
    }else{
      clearTimeout(busyTimer)
      $('#busy').hidden=true
      if(!data.error){
        lastError=null
        activeSlots=new Set(data.meshes.map(m=>m.role))
        scene.replace(data.meshes,data.lengthMm)
        if(!pending)updateColorCount()
      }else if(!pending){
        lastError=data.error
        toast(data.error+' Showing the last valid preview. Undo or change the artwork.',8000)
      }
    }
    dispatch()
  }
}
function dispatch(){
  $('#export').disabled=Boolean(pending||active||building||lastError)
  if(!pending||active||building)return
  active=pending;pending=null
  busyTimer=setTimeout(()=>$('#busy').hidden=false,450)
  worker.postMessage(active)
}
function regenerate(){
  activeSlots=null
  pending={id:++serial,design}
  dispatch()
}
function fileStem(){return (design.title.trim().replace(/[^\p{L}\p{N}_-]+/gu,'-').replace(/^-+|-+$/g,'')||'Cylinder')}
function accentSlots(a){
  const slots=[]
  if(a.motif!=='none')slots.push(a.motifInk)
  if(a.paw&&!(a.fluteMark==='star'&&a.fluteStage&&a.sparks===0))slots.push(a.pawInk)
  if(a.left.trim()&&a.leftInk>=0)slots.push(a.leftInk)
  if(a.right.trim()&&a.rightInk>=0)slots.push(a.rightInk)
  if(a.pips)slots.push(a.pipInk)
  return slots
}
function currentColors(){
  const slots=activeSlots??new Set([0])
  if(!activeSlots)for(const a of rows(design)){
    if(a.frame!=='none')slots.add(a.frameInk)
    for(const slot of accentSlots(a))slots.add(slot)
  }
  return [...new Set(design.colors.filter((_,i)=>slots.has(i)))]
}
function updateColorCount(){
  const colors=currentColors()
  $('#economy').disabled=colors.length===1&&!rows(design).some(a=>a.frame!=='none'||accentSlots(a).length)
  $('#colorTotal').innerHTML=dots(colors)+colors.length+' color'+(colors.length>1?'s':'')
}
$('#export').onclick=()=>{
  if(active||building||lastError)return
  const count=currentColors().length
  openDialog('Export 3MF','<p>One '+design.lengthMm.toFixed(2)+' mm cylinder with '+count+' filament color'+(count===1?'':'s')+', rear face down. The project uses an A1 with a 0.4 mm nozzle.</p><p>Open as a project in Bambu Studio. Select your printer and filament presets, recalculate flushing volumes and check the slice.</p>'+
    (count>2?'<p>More colors can add hundreds of changes. For a quicker print, use two colors in the Colors tab.</p>':'')+
    '<button class="primary wide" id="download">'+icon('Download')+'Download 3MF</button>')
  $('#download').onclick=()=>{
    building=true
    $('#content').innerHTML='<p class="working row"><span id="progress">Preparing model…</span>'+icon('LoaderCircle')+'</p>'
    $('#export').disabled=true
    active={id:++serial,design,output:true}
    worker.postMessage(active)
  }
}
modal.addEventListener('cancel',e=>{if(building)e.preventDefault()})
modal.addEventListener('close',()=>{
  if(!building)return
  worker.terminate();launch();active=null;building=false;regenerate();toast('Export canceled.')
})

function pathFor(loops){
  return loops.map(l=>'M'+l.map(([x,y])=>x+','+(-y)).join(' ')+'Z').join('')
}
function artSVG(loops,width=0){
  const radius=width||Math.max(...loops.flat(2).map(Math.abs))*1.04
  const height=width?12.5:radius
  return '<svg aria-hidden="true" viewBox="'+[-radius,-height,radius*2,height*2].join(' ')+'"><path d="'+pathFor(loops)+'"/></svg>'
}
let scope=-1,layer='motif'
const selected=()=>scope<0?design:{...design,...design.overrides[scope]}
const rendered=()=>chamber(design,Math.max(0,scope))
const textInks={leftInk:'Left text',rightInk:'Right text'}
const letters=[...Object.keys(fluteDefaults),'lettering','left','right',...Object.keys(textInks),'paw','toes','engrave','dots','pips']
const inks={motifInk:'Motif',frameInk:'Frame',...textInks,pawInk:'Flute symbol',pipInk:'Rear dots'}
const artwork=Object.keys(fields).filter(k=>!letters.includes(k)&&!Object.hasOwn(inks,k))
const currentKeys=()=>chosenTab==='flutes'?letters:chosenTab==='colors'?Object.keys(inks):artwork
const defaults=keys=>Object.fromEntries(keys.map(k=>[k,fields[k]]))
const frameDefaults=defaults(['fTurn','fScale','fPair','fFlip','fOffset'])
const motifDefaults=defaults(['turn','scale','pair','flip','offset'])
const hasOverride=i=>Object.keys(design.overrides[i]).some(k=>currentKeys().includes(k))||
  (chosenTab==='art'&&!(design.panels&1<<i))
function change(patch,live=false){
  const next=changes(design,scope,patch)
  if(scope>=0&&patch.motif&&patch.motif!=='none')next.panels=design.panels|1<<scope
  update(next,live)
}
function focusScope(i){
  scope=i
  renderControls();renderPalettes()
  view(chosenTab==='flutes'?(upright?'upright':'flute'):'side',Math.max(0,i))
}
$('#chambers').innerHTML=Array.from({length:6},(_,i)=>'<button data-scope="'+(i-1)+'" aria-label="Edit '+(i?'chamber '+i:'all chambers')+'">'+(i||'All')+'</button>').join('')
all('[data-scope]').forEach(b=>b.onclick=()=>focusScope(+b.dataset.scope))
$('#resetScope').onclick=()=>{
  // Restore inheritance for this tab only, leaving other work untouched.
  const overrides=design.overrides.map((patch,i)=>scope<0||scope===i?
    Object.fromEntries(Object.entries(patch).filter(([k])=>!currentKeys().includes(k))):patch)
  update({overrides,...(chosenTab==='art'?{panels:scope<0?31:design.panels|1<<scope}:{})})
}
$('#motifs').innerHTML=keys.map((k,i)=>'<button class="tile" data-motif="'+k+'">'+artSVG(library[k])+titles[i]+'</button>').join('')
$('#frames').innerHTML=['vines','moonvine','none'].map((k,i)=>'<button class="tile" data-frame="'+k+'">'+(i===2?icon('Ban'):artSVG(library[k],29))+['Vines','Laurel','None'][i]+'</button>').join('')
$('#panels').innerHTML=Array.from({length:5},(_,i)=>'<button data-panel="'+i+'" aria-label="Repeat motif on chamber '+(i+1)+'">'+(i+1)+'</button>').join('')
function selectLayer(key,value){
  layer=key
  const toggle=key==='motif'&&selected()[key]===value&&(scope>=0?!!(design.panels&1<<scope):!design.overrides.some(o=>key in o))
  change({[key]:toggle?'none':value})
}
for(const key of ['motif','frame']){
  all('[data-'+key+']').forEach(b=>b.onclick=()=>selectLayer(key,b.dataset[key]))
}
all('[data-layer]').forEach(b=>b.onclick=()=>{layer=b.dataset.layer;renderControls()})
all('[data-panel]').forEach(b=>b.onclick=()=>{
  const i=Number(b.dataset.panel),mask=design.panels^(1<<i)
  if(!mask)return toast('Keep one chamber selected, or tap the selected motif to remove it.')
  update({panels:mask})
  view('side',i)
})
$('#all').onclick=()=>update({panels:31})
for(const key of ['flip','pair'])$('#'+key).onclick=()=>{
  const id=layer==='frame'?(key==='flip'?'fFlip':'fPair'):key
  change({[id]:!selected()[id]})
}
$('#resetArt').onclick=()=>change(layer==='frame'?frameDefaults:motifDefaults)
$('#clear').onclick=()=>{
  const patch=changes(design,scope,{motif:'none',frame:'none',lettering:false,paw:false,dots:false})
  if(scope<0)patch.panels=31
  update(patch)
}
function usePaths(frame,loops,reset=false,masks=[]){
  const patch=frame?{frame:'custom',frameArt:loops,frameMasks:masks}:{motif:'custom',custom:loops,motifMasks:masks}
  if(reset)Object.assign(patch,frame?frameDefaults:motifDefaults)
  layer=frame?'frame':'motif'
  change(patch)
}
for(const frame of [true,false]){
  const key=frame?'frame':'motif'
  $(frame?'#editFrame':'#editMotif').onclick=()=>{
    const d=selected()
    const allFive=scope<0
    let loops=originalArt({...d,motifToes:allFive?31:rendered().motifToes},library,frame)
    let masks=d[key]==='custom'?d[key+'Masks']:[]
    if(allFive&&key==='motif'&&d.motif==='paw'){
      masks=[31,...digits.map((_,i)=>rows(d).reduce((m,a,j)=>m|(a.motifToes&1<<i?1<<j:0),0))]
    }
    if(!allFive){
      const active=visiblePaths({...d,index:scope},loops,frame)
      if(active.length)loops=active
    }
    editPaths({loops,title:'Edit '+key+(allFive?' · All chambers':' · Chamber '+(scope+1)),
      masks:allFive?masks:undefined,onApply:(edited,visibility)=>usePaths(frame,edited,false,visibility)})
  }
}
// The original paw keeps its toe controls until an SVG edit is applied.
// A conversion carries each toe's existing repeat pattern into the editor.
function selectMark(key){
  const d=selected()
  const patch={paw:true,fluteMark:key}
  if(hasStages(key))patch.fluteStage=d.fluteStage===-2?-2:-1
  if(key==='custom')Object.assign(patch,{fluteArt:d.fluteArt,fluteMasks:d.fluteMasks})
  change(patch)
  view('flute',Math.max(0,scope))
}
function applyFlute(loops,masks=[],reset=false){
  const patch={paw:true,fluteMark:'custom',fluteArt:fitFluteArt(loops),fluteMasks:masks}
  if(reset)Object.assign(patch,{fluteScale:100,fluteTurn:0})
  change(patch)
  view('flute',Math.max(0,scope))
}
$('#markChoices').innerHTML=Object.entries(fluteChoices).map(([key,label])=>
  '<button class="tile" data-mark="'+key+'">'+artSVG(patternField(key)?patternArt(key,5):library[key])+label+'</button>').join('')
all('[data-mark]').forEach(b=>b.onclick=()=>selectMark(b.dataset.mark))
$('#editFlute').onclick=()=>{
  const d=selected(), allFive=scope<0
  let loops=fluteTemplate(allFive?d:rendered(),library)
  let masks=d.fluteMark==='custom'?d.fluteMasks:[]
  const field=patternField(d.fluteMark)
  const varying=allFive&&hasStages(d.fluteMark)&&(d.fluteStage<0||d.overrides.some(o=>'fluteStage' in o||field&&field in o))
  if(varying){
    const stages=patternPaths(d,library)
    loops=stages.loops
    masks=stages.masks
  }
  if(d.fluteMark==='paw'){
    const chambers=rows(design)
    masks=[31,...digits.map((_,i)=>chambers.reduce((m,a,j)=>m|(a.toes&1<<i?1<<j:0),0))]
  }
  if(!loops.length)return toast('Light at least one spark to edit its SVG.')
  if(!allFive){
    const visible=filterPaths(loops,masks,scope)
    if(visible.length)loops=visible
  }
  editPaths({loops,title:'Edit flute symbol'+(allFive?' · All chambers':' · Chamber '+(scope+1)),
    startPath:varying&&d.fluteMark==='moon'?0:-1,
    note:hasStages(d.fluteMark)&&d.fluteStage?'Apply saves the colored paths as a custom SVG. Inactive engraving stays with the preset.':'',
    masks:allFive?masks:undefined,onApply:(edited,visibility)=>applyFlute(edited,visibility,d.fluteMark==='paw')})
}
$('#uploadFlute').onclick=()=>$('#fluteSvg').click()
$('#upload').onclick=()=>$('#svg').click()
$('#uploadFrame').onclick=()=>$('#frameSvg').click()
async function receive(file,type){
  if(!file)return
  const svg=type!=='json',frame=type==='frameSvg'
  try{
    const limit=svg?524288:2097152
    if(file.size>limit)throw Error(svg?'Choose an SVG smaller than 512 KB.':'Choose a design file smaller than 2 MB.')
    const text=await file.text()
    if(svg){
      const {loops}=await importSVG(text)
      if(type==='fluteSvg'){
        applyFlute(loops,[],true)
        toast('SVG fitted between the flute labels.')
        return
      }
      usePaths(frame,frame?importedFrame(loops):loops,true)
      view('side',Math.max(0,scope))
      toast('SVG imported as a recolorable '+(frame?'frame.':'motif.'))
    }else{
      const next=validate(JSON.parse(text))
      scope=-1;layer='motif'
      update(next)
      modal.close()
      view('studio')
      toast('Opened design.')
    }
  }catch(err){
    if(modal.open)modal.close()
    toast(svg?err.message:'Open a Cylinder Studio JSON design file.',6700)
  }
}
for(const id of ['svg','frameSvg','fluteSvg','json'])$('#'+id).onchange=e=>{
  const f=e.target.files[0];e.target.value=''
  receive(f,id)
}
addEventListener('dragover',e=>{if(e.dataTransfer.types.includes('Files'))e.preventDefault()})
addEventListener('drop',e=>{
  e.preventDefault()
  const file=e.dataTransfer.files[0]
  if(!file||building||document.querySelector('dialog.paths[open]'))return
  const type=/\.json$/i.test(file.name)?'json':chosenTab==='flutes'?'fluteSvg':
    e.target.closest('#frames,#uploadFrame,#frameSlot')?'frameSvg':'svg'
  receive(file,type)
})

const sliders=[['scale','Size',35,145,'%'],['turn','Rotation',-180,180,'°'],['offset','Position',-19,19,'mm'],
  ['fScale','Size',20,160,'%'],['fTurn','Rotation',-180,180,'°'],['fOffset','Position',-19,19,'mm'],
  ['fluteScale','Size',40,100,'%'],['fluteTurn','Rotation',-180,180,'°'],
  ['textScale','Size',50,150,'%'],['textTurn','Rotation',-180,180,'°'],
  ['step','Step',-180,180,'°'],['trim','Legacy trim',-10,10,'mm'],['boreMm','Modeled diameter',12.8,13.6,'mm']]
for(const [id,label,min,max,unit] of sliders){
  const fit=id==='trim'||id==='boreMm',global=fit||id==='step'
  const wrap=document.createElement('div')
  wrap.className='slider'
  wrap.id='wrap-'+id
  const flute=id.startsWith('flute'), text=id.startsWith('text')
  const prefix=text?'Flute text ':flute?'Flute symbol ':id.startsWith('f')?'Frame ':''
  wrap.innerHTML=(fit?'':'<label for="'+id+'">'+label+'</label>')+
   '<input id="'+id+'" type="range" aria-label="'+prefix+label+'" min="'+min+'" max="'+max+'">'+
   (fit?'<output for="'+id+'"></output>':'<span class="number"><input type="number" aria-label="'+prefix+label+' value" min="'+min+'" max="'+max+'"><b>'+unit+'</b></span>')
  $(fit?'#bore':id==='step'?'#stepSlider':flute?'#markSliders':text?'#textSliders':'#sliders').append(wrap)
  const range=$('#'+id)
  const apply=global?update:change
  range.oninput=()=>apply({[id]:Number(range.value)},true)
  range.onchange=()=>commit()
  if(id==='boreMm')range.step='0.05'
  if(!fit){
    const field=wrap.querySelector('input[type=number]')
    field.onchange=()=>{field.value=field.value===''?range.value:Math.max(min,Math.min(max,Math.round(Number(field.value))));apply({[id]:+field.value})}
    field.onkeydown=e=>{if(e.key==='Enter')field.blur()}
  }
}
all('[data-length]').forEach(b=>b.onclick=()=>{
  const lengthMm=Number(b.dataset.length)
  if(lengthMm!==design.lengthMm)update({lengthMm})
})
const resetStraight=()=>update({boreMm:DEFAULT_BORE_MM,trim:0})
$('#straight').onclick=resetStraight
$('#resetFit').onclick=()=>design.boreMm===null?update({trim:0}):resetStraight()

all('[data-text-mode]').forEach(b=>b.onclick=()=>change({textMode:b.dataset.textMode}))
all('[data-text-angle]').forEach(b=>b.onclick=()=>{
  change({textTurn:+b.dataset.textAngle,textMode:'letters'})
  if(+b.dataset.textAngle)readText()
  else view('flute',Math.max(scope,0))
})

for(const id of ['lettering','paw','engrave','fluteEtch','dots'])$('#'+id).onchange=e=>{
  change({[id]:e.target.checked})
  view(id==='dots'?'rear':'flute',id==='dots'?0:Math.max(scope,0))
}
for(const id of ['left','right']){
  const input=$('#'+id)
  input.oninput=()=>{
    const value=cleanText(input.value),at=input.selectionStart
    if(value!==input.value){input.value=value;input.setSelectionRange(at,at)}
    change({[id]:value},true)
  }
  input.onblur=()=>commit()
  input.onkeydown=e=>{if(e.key==='Enter')input.blur()}
}
$('#seeDots').onclick=()=>view('rear')
$('#restoreMarks').onclick=()=>{
  update(changes(design,-1,defaults(letters.filter(k=>!['fluteArt','fluteMasks'].includes(k)))))
  focusScope(-1)
}
for(const key of ['toes','pips']){
  all('[data-'+key+']').forEach(b=>b.onclick=()=>{
    change({[key]:+b.dataset[key]})
    if(key==='pips')view('rear')
    else view('flute',Math.max(scope,0))
  })
}
$('#bigCount').onclick=()=>change({motifToes:selected().motifToes===-1?31:-1})
$('#motifToes').innerHTML=Array.from({length:5},(_,i)=>'<button class="outline" data-big="'+i+'" aria-label="Motif toe '+(i+1)+'">'+(i+1)+'</button>').join('')
all('[data-big]').forEach(b=>b.onclick=()=>change({motifToes:rendered().motifToes^1<<b.dataset.big}))
$('#pipCount').innerHTML=Array.from({length:6},(_,i)=>'<button class="outline" data-pip="'+i+'" aria-label="'+i+' rear dots">'+i+'</button>').join('')
all('[data-pip]').forEach(b=>b.onclick=()=>{change({pips:+b.dataset.pip});view('rear')})
const [heel,...digits]=orderedPaw(library.paw)
function pawGraphic(mask,engrave=true){
  return '<svg aria-hidden="true" viewBox="-4 -3 8 6"><path fill="currentColor" d="'+pathFor([heel])+'"/>'+
    digits.map((toe,i)=>'<path d="'+pathFor([toe])+'" '+(mask&1<<i?'fill="currentColor"':
      'fill="none" stroke="'+(engrave?'#9191a5':'transparent')+'" stroke-width=".12"')+'/>').join('')+'</svg>'
}
function symbolGraphic(a){
  if(!a.paw)return ''
  if(a.fluteMark==='paw')return pawGraphic(a.toes,a.engrave)
  const loops=fluteShape(a,library)
  const recess=fluteRecess(a,library)
  if(!loops.length&&!recess.length)return ''
  return '<svg aria-hidden="true" viewBox="-3.5 -3 7 6">'+
    (recess.length?'<path fill="currentColor" opacity=".23" d="'+pathFor(recess)+'"/>':'')+
    '<path fill="currentColor" d="'+pathFor(loops)+'"/></svg>'
}
const phases=['Waxing crescent','First quarter','Full moon','Last quarter','Waning crescent']
function symbolName(a){
  if(!a.paw)return 'No symbol'
  const n=a.fluteStage
  if(a.fluteMark==='paw')return countBits(a.toes)+' toes'
  if(!n)return fluteChoices[a.fluteMark]||'Custom SVG'
  if(a.fluteMark==='moon')return phases[n-1]
  const count=markCount(a)
  return count+(a.fluteMark==='flower'?' petal':' spark')+(count===1?'':'s')
}
// Place real button targets at each contour's center. A fixed drawing
// scale keeps the targets in place even when every spark is switched off.
const picker=$('#shapePicker')
let pickerTarget
function setShapes(bits){
  const {fluteMark,index}=pickerTarget
  change({[patternField(fluteMark)]:bits})
  view('flute',index)
}
function buildPicker(mark){
  const bloom=mark==='flower', field=patternField(mark)
  const shapes=patternArt(mark,5)
  const span=5.6, size=1.8
  const svg=(loop,x,y,w)=>'<svg aria-hidden="true" viewBox="'+[x-w/2,-y-w/2,w,w].join(' ')+'"><path d="'+pathFor([loop])+'"/></svg>'
  picker.ariaLabel='Toggle individual '+field
  picker.innerHTML=bloom?svg(shapes.shift(),0,0,span):''
  shapes.forEach((loop,i)=>{
    const middle=values=>(Math.min(...values)+Math.max(...values))/2
    const x=middle(loop.map(p=>p[0])),y=middle(loop.map(p=>p[1]))
    const b=document.createElement('button')
    b.dataset[bloom?'petal':'spark']=i
    b.title=b.ariaLabel=bloom?'Petal '+(i+1):i?'Spark '+(i+1):'Center spark'
    b.innerHTML=svg(loop,x,y,size)
    b.style.width=b.style.height=100*size/span+'%'
    b.style.left=(50+100*x/span)+'%'
    b.style.top=(50-100*y/span)+'%'
    b.onclick=()=>setShapes(pickerTarget[field]^(1<<i))
    picker.append(b)
  })
}
$('#fillShapes').onclick=()=>setShapes(pickerTarget[patternField(pickerTarget.fluteMark)]===31?0:31)
function renderPicker(edit,arr){
  const mark=edit.fluteMark,field=patternField(mark)
  const active=arr.filter(a=>a.fluteMark===mark&&a.paw&&a.fluteStage)
  const a=scope<0?active[0]:arr[scope]
  $('#patternEditor').hidden=!field||!edit.fluteStage||!a
  if($('#patternEditor').hidden)return
  if(pickerTarget?.fluteMark!==mark)buildPicker(mark)
  pickerTarget=a
  picker.classList.toggle('engraved',a.fluteEtch)
  picker.style.transform='rotate('+a.fluteTurn+'deg)'
  const bits=a[field], noun=field.slice(0,-1)
  all('#shapePicker button').forEach((b,i)=>set(b,bits&(1<<i)))
  $('#litCount').textContent=countBits(bits)+' of 5 lit'
  const varies=scope<0&&active.some(r=>r[field]!==bits)
  $('#shapeHelp').textContent=scope<0?(varies?'Chamber '+(a.index+1)+' shown. ':'')+'Tap a '+noun+' to set the pattern for all '+fluteChoices[mark]+' symbols.':
    'Tap any '+noun+' to switch it on or off for chamber '+(scope+1)+'.'
  $('#fillShapes').textContent=bits===31?'Clear '+field:'Light all'
}
const stageButtons=Array.from({length:5},(_,i)=>{
  const b=document.createElement('button')
  b.innerHTML='<i></i><span></span>'
  b.onclick=()=>{
    if(scope<0)focusScope(i)
    else{
      const patch={fluteStage:i+1}
      const field=patternField(selected().fluteMark)
      if(field)patch[field]=-1
      change(patch)
      view('flute',scope)
    }
  }
  $('#stageChoices').append(b)
  return b
})
$('#patternAll').onclick=()=>focusScope(-1)
const flowButtons=all('[data-flow]')
for(const b of flowButtons)b.onclick=()=>{
  const n=+b.dataset.flow
  // Only reset the stage so that an individual chamber keeps its own
  // lettering, position, color and choice of symbol.
  const stage=scope>=0&&n===-1&&design.fluteStage<0?design.fluteStage:n
  const patch={fluteStage:stage}
  const field=patternField(selected().fluteMark)
  if(field&&n!==0)patch[field]=scope<0?-1:undefined
  change(patch)
  view('flute',Math.max(0,scope))
}
function renderStages(edit,arr){
  const mark=edit.fluteMark, isAll=scope<0, moon=mark==='moon'
  $('#patternBox').hidden=!hasStages(mark)
  if(!hasStages(mark))return
  const bloom=mark==='flower',field=patternField(mark)
  const noun=field||'phase'
  const order=moon?'Phases':bloom?'Clockwise':'1–5 sparks'
  const manual=field&&(isAll?edit[field]>=0||design.overrides.some(o=>field in o):field in design.overrides[scope])
  const titles=isAll?[order,bloom?'5–1 petals':'Reverse','Classic']:['Follow pattern','','Classic']
  flowButtons.forEach((b,i)=>{
    b.hidden=!titles[i]
    b.textContent=titles[i]
    const match=isAll||i!==0?edit.fluteStage===+b.dataset.flow:edit.fluteStage<0
    set(b,match&&(i===2||!manual))
  })
  // All shows the real sequence, including local exceptions. Selecting
  // a chamber changes the row into a picker for that symbol's five stages.
  $('#stageChoices').ariaLabel=isAll?'Preview and edit chambers':'Choose '+noun
  stageButtons.forEach((b,i)=>{
    const a=isAll?arr[i]:{...edit,fluteStage:i+1,petals:-1,sparks:-1}
    if(isAll){
      delete b.dataset.stage
      b.dataset.preview=i
      b.removeAttribute('aria-pressed')
    }else{
      delete b.dataset.preview
      b.dataset.stage=i+1
      set(b,field?!!edit.fluteStage&&arr[scope][field]===(1<<(i+1))-1:arr[scope].fluteStage===i+1)
    }
    b.title=b.ariaLabel=isAll?'Edit chamber '+(i+1)+' · '+symbolName(a):symbolName(a)
    b.querySelector('i').innerHTML=symbolGraphic(a)
    b.querySelector('span').textContent=i+1
  })
  renderPicker(edit,arr)
  $('#patternAll').hidden=isAll
  $('#etchOption').hidden=edit.fluteStage===0
  $('#etchOption span').textContent=moon?'Engrave the moon’s dark side':'Engrave inactive '+field
  $('#patternHelp').textContent=isAll?'Tap a chamber to change its '+(arr.every(a=>a.fluteMark===mark&&a.paw)?noun:'symbol')+'.':
    'Chamber '+(scope+1)+' · '+symbolName(arr[scope])
}
$('#track').innerHTML='<svg aria-hidden="true" viewBox="-4 -3 8 6"><path fill="currentColor" d="'+pathFor([heel])+'"/></svg>'+
  digits.map((toe,i)=>'<button data-toe="'+i+'" aria-label="Toe '+(i+1)+'" title="Toe '+(i+1)+'">'+artSVG([toe],0)+'</button>').join('')
all('[data-toe]').forEach((b,i)=>{
  const x=[-3.05,-1.66,0,1.66,3.05][i],y=[.79,1.55,1.77,1.55,.79][i]
  b.style.left=(50+12.5*x)+'%';b.style.top=(50-100*y/6)+'%'
  const w=[.56,.59,.61,.59,.56][i],h=[.8,.86,.92,.86,.8][i]
  b.querySelector('svg').setAttribute('viewBox',[x-w-.1,-y-h-.1,2*w+.2,2*h+.2].join(' '))
  b.onclick=()=>change({toes:rendered().toes^(1<<i)})
})
$('#strip').innerHTML=Array.from({length:5},(_,i)=>'<button data-row="'+i+'"><span>'+(i+1)+'</span><b></b><i></i><b></b><em></em></button>').join('')
all('[data-row]').forEach((b,i)=>b.onclick=()=>{focusScope(i);$('.pane').scrollTop=0;if(mq.matches)window.scrollTo(0,0)})
const mq=matchMedia('(max-width:850px)')
function moveColors(){
  const dock=$('.palettes')
  if(mq.matches&&chosenTab==='colors')$('#colors').prepend(dock)
  else $('#workspace').append(dock)
}
mq.addEventListener('change',moveColors)
all('[data-tab]').forEach(b=>b.onclick=()=>{
  chosenTab=b.dataset.tab
  all('[data-tab]').forEach(tab=>{
    const selected=tab===b
    $('#'+tab.dataset.tab).hidden=!selected
    set(tab,selected)
  })
  moveColors();renderControls();$('.pane').scrollTop=0
  if(chosenTab==='flutes')view('flute',Math.max(scope,0))
  if(chosenTab==='art')view('side',Math.max(scope,0))
  if(mq.matches)window.scrollTo(0,0)
})
const colorRoles=['Body','Motif','Frame','Count marks']
function paint(i,value,live=false){
  const colors=design.colors.slice();colors[i]=value.toLowerCase()
  update({colors},live)
}
$('#colorInputs').innerHTML=colorRoles.map((label,i)=>'<div class="row"><label><input type="color" id="c'+i+'">'+label+'</label><input type="text" id="hex'+i+'" maxlength="7" aria-label="'+label+' hex code" spellcheck="false"></div>').join('')
colorRoles.forEach((_,i)=>{
  const color=$('#c'+i),hex=$('#hex'+i)
  color.oninput=()=>paint(i,color.value,true)
  color.onchange=()=>commit()
  hex.onchange=()=>{
    const s=hex.value.trim().replace(/^#/,'')
    if(/^[\da-f]{6}$/i.test(s))paint(i,'#'+s)
    else{hex.value=design.colors[i].toUpperCase();toast('Enter a six-digit hex color.')}
  }
  hex.onkeydown=e=>{if(e.key==='Enter')hex.blur()}
})
$('#restoreColors').onclick=()=>{options=palette;update({colors:palette.at(-1).slice(1)});renderPalettes()}
$('#economy').onclick=()=>{
  const [body,accent]=design.colors
  const ink=body===accent?(design.colors.find(v=>v!==body)||(body==='#b5a3ff'?'#252637':'#b5a3ff')):accent
  const onlyFrame=!rows(design).some(a=>accentSlots(a).length)
  // Only change the material of filled words. Preserve each chamber's
  // choice between engraving and inlay, including mixed inscriptions.
  const patch=changes(design,-1,defaults(Object.keys(inks)))
  for(const key of Object.keys(textInks)){
    patch[key]=design[key]===-1?-1:1
    patch.overrides.forEach((o,i)=>{
      const slot=(design.overrides[i][key]??design[key])===-1?-1:1
      if(slot!==patch[key])o[key]=slot
    })
  }
  update({...patch,colors:[body,ink,onlyFrame?ink:body,ink]})
  toast(onlyFrame?'Applied the accent color to the frame.':'Frame matches body. Marks match motif.')
}
function dots(colors){
  return '<span class="mini">'+[...new Set(colors)].map(v=>'<i style="background:'+v+'"></i>').join('')+'</span>'
}
function renderPalettes(){
  const a=rendered()
  const loops=transform(a,library).loops
  const artwork=pathFor(loops)
  const frame=pathFor(transform(a,library,true).loops)
  $('#swatches').innerHTML=options.map(([label,...c],i)=>{
    const graphic='<svg aria-hidden="true" viewBox="-31 -13.5 62 27"><path fill="'+(c[0]===c[a.frameInk]?'#ffffff25':c[a.frameInk])+'" d="'+frame+'"/><path fill="'+c[a.motifInk]+'" d="'+artwork+'"/></svg>'
    return '<button class="swatch" data-palette="'+i+'" aria-label="'+label+' palette"><span class="strip" style="--swatch:'+c[0]+'">'+graphic+'</span><span class="caption">'+label+dots(c)+'</span></button>'
  }).join('')
  all('[data-palette]').forEach((b,i)=>b.onclick=()=>update({colors:options[i].slice(1)}))
  highlight()
}
function highlight(){
  all('[data-palette]').forEach((b,i)=>set(b,same(design.colors,options[i].slice(1))))
}
const variants=[
 ['Lichen','19392e','d2e794','6cba8c'],['Dusk','27223d','fc91a8','887fd3'],['Sorbet','ffcfac','8a3154','c6566a'],
 ['Moss','29352a','edd7ab','a6be60'],['Breeze','bfe4ee','183664','3778a9'],['Opal','eeeade','3e487b','8d6fb7'],
 ['Magma','351c25','ff945c','ef5b4d'],['Lagoon','102c40','7bc9ff','41dcba'],['Quartz','382e49','efd7ff','c994f2'],
 ['Pollen','282730','ffe198','e99552'],['Cloud','e4defb','3d3156','8864a8'],['Gilt','262529','f6c571','bf955e'],
 ['Clay','50271e','f8be99','dea274'],['Arctic','132c46','d8faff','71bae7'],['Cherry','431927','ffa6bd','eb6389'],
].map(([l,b,m,f])=>[l,'#'+b,'#'+m,'#'+f,'#'+m])
$('#shuffle').onclick=()=>{
  const pool=[...palette,...variants].filter(p=>!options.includes(p))
  options=Array.from({length:5},()=>pool.splice(Math.floor(Math.random()*pool.length),1)[0])
  renderPalettes()
}
function paintPanel(){
  scene.paint(design.colors)
  colorRoles.forEach((_,i)=>{
    $('#c'+i).value=design.colors[i]
    $('#hex'+i).value=design.colors[i].toUpperCase()
  })
  const colors=[...new Set(design.colors)]
  $('#reuse').innerHTML=colorRoles.map((role,i)=>'<div class="row">'+role+'<div>'+colors.map(v=>'<button data-at="'+i+'" data-ink="'+v+'" aria-label="Set '+role+' to '+v+'" aria-pressed="'+(design.colors[i]===v)+'" title="'+v+'" style="background:'+v+'"></button>').join('')+'</div></div>').join('')
  all('[data-ink]').forEach(b=>b.onclick=()=>paint(+b.dataset.at,b.dataset.ink))
  highlight()
}
function inkRows(roles){
  return Object.entries(roles).map(([key,label])=>'<div class="row"><span>'+label+'</span><div role="group" aria-label="'+label+' color">'+
    (key in textInks?'<button class="engrave" data-role="'+key+'" data-slot="-1" aria-label="Engrave '+label.toLowerCase()+'">Engrave</button>':'')+
    colorRoles.map((role,i)=>'<button data-role="'+key+'" data-slot="'+i+'" aria-label="'+label+' uses '+role+' color" title="'+role+'"></button>').join('')+'</div></div>').join('')
}
$('#inks').innerHTML=inkRows(inks)
$('#textInks').innerHTML=inkRows(textInks)
all('[data-role]').forEach(b=>b.onclick=()=>{
  const key=b.dataset.role
  change({[key]:+b.dataset.slot})
  if(key in textInks)view(upright?'upright':'flute',Math.max(scope,0))
})
$('#resetInks').onclick=()=>change(defaults(Object.keys(inks)))
function renderControls(){
  const edit=selected(), a=rendered(),isAll=scope<0,arr=rows(design)
  $('#scope').hidden=chosenTab==='fit'
  $('#target').textContent=isAll?'Edit all chambers':'Edit chamber '+(scope+1)
  $('#resetScope').textContent=isAll?'Clear overrides':'Use shared settings'
  $('#resetScope').hidden=isAll?!design.overrides.some((o,i)=>hasOverride(i)):!hasOverride(scope)
  all('[data-scope]').forEach(b=>{
    const i=+b.dataset.scope
    set(b,i===scope)
    b.classList.toggle('varies',i>=0&&hasOverride(i))
  })
  for(const [key,slot,label] of [['motif','#customSlot','Custom motif'],['frame','#frameSlot','Custom frame']]){
    const art=edit[key==='motif'?'custom':'frameArt']
    const el=$(slot)
    if(art!==el.paths){
      el.paths=art
      el.innerHTML=art?'<button class="tile" data-'+key+'="custom">'+artSVG(art,key==='frame'?29:0)+label+'</button>':''
      if(art)el.firstChild.onclick=()=>selectLayer(key,'custom')
    }
    all('[data-'+key+']').forEach(b=>set(b,edit[key]===b.dataset[key]&&(key!=='motif'||isAll||design.panels&1<<scope)))
  }
  $('#editMotif').disabled=edit.motif==='none'
  $('#editFrame').disabled=edit.frame==='none'
  $('#bigPaw').hidden=edit.motif!=='paw'
  all('[data-big]').forEach(b=>set(b,a.motifToes&1<<b.dataset.big))
  $('#bigCount').textContent=edit.motifToes===-1?'Show all toes':'Count 1–5'
  if(edit[layer]==='none')layer=layer==='frame'?'motif':'frame'
  const frame=layer==='frame',pair=frame?edit.fPair:edit.pair
  all('[data-layer]').forEach(b=>{
    set(b,b.dataset.layer===layer)
    b.disabled=edit[b.dataset.layer]==='none'
  })
  $('#transforms').hidden=edit.frame==='none'&&edit.motif==='none'
  $('#repeat').hidden=edit.motif==='none'||!isAll
  $('#clear span').textContent=isAll?'Clear artwork':'Clear chamber '+(scope+1)
  set($('#flip'),frame?edit.fFlip:edit.flip)
  set($('#pair'),pair)
  all('[data-panel]').forEach(b=>set(b,design.panels&1<<b.dataset.panel))
  all('[data-length]').forEach(b=>set(b,Number(b.dataset.length)===design.lengthMm))
  const legacy=design.boreMm===null
  for(const [id,,min,max] of sliders){
    const val=id==='turn'&&!isAll?a.turn:edit[id],r=$('#'+id)
    const wrap=$('#wrap-'+id)
    if(id==='trim'||id==='boreMm'){
      wrap.hidden=(id==='trim')!==legacy
      if(wrap.hidden)continue
    }else wrap.hidden=!id.startsWith('flute')&&!id.startsWith('text')&&!['trim','step'].includes(id)&&(id.startsWith('f')!==frame||pair&&id.toLowerCase()==='offset')
    r.value=val
    r.style.setProperty('--progress',(val-min)/(max-min)*100+'%')
    if(id==='boreMm')r.nextElementSibling.value=r.ariaValueText=val.toFixed(2)+' mm'
    else if(id!=='trim')r.nextElementSibling.firstChild.value=val
    else r.nextElementSibling.value=r.ariaValueText=(val>0?'+':'')+(val/100).toFixed(2)+' mm'
  }
  const {ratio}=transform({...edit,motifToes:a.motifToes},library,frame)
  $('#fitNote').hidden=ratio>.998
  $('#fitNote').textContent='Size limited to '+Math.round((frame?edit.fScale:edit.scale)*ratio)+'% to keep the '+layer+' inside the panel.'
  $('#fitHelp').textContent=legacy?'Saved stepped bores · diameter trim':'Straight bores · modeled diameter for all five chambers'
  $('#straight').hidden=$('#dimensions').hidden=!legacy
  $('.fitLabels').innerHTML=legacy?'<span>−0.10 mm</span><span>+0.10 mm</span>':'<span>12.80 mm</span><span>13.60 mm</span>'
  if(legacy)$('#dimensions').innerHTML='<dl><dt>Rear bore</dt><dd>'+(12.8+design.trim/100).toFixed(2)+' mm</dd><dt>Front bore</dt><dd>'+(14+design.trim/100).toFixed(2)+' mm</dd></dl>'
  for(const id of ['lettering','paw','engrave','fluteEtch','dots'])$('#'+id).checked=edit[id]
  for(const id of ['left','right'])if($('#'+id).value!==edit[id])$('#'+id).value=edit[id]
  $('#letterOptions').hidden=!edit.lettering
  const captions=isAll?arr:[a]
  all('[data-text-mode]').forEach(b=>set(b,captions.every(r=>r.textMode===b.dataset.textMode)))
  all('[data-text-angle]').forEach(b=>set(b,captions.every(r=>r.textTurn===+b.dataset.textAngle&&(!r.textTurn||r.textMode==='letters'))))
  $('#textHelp').textContent=edit.textMode==='words'?
    'Each word turns as a unit. Short words have more room to rotate.':
    edit.textTurn===-90?'In upright view, the left field reads above the symbol and the right field below.':
    'Vertical stacks the letters. Size and rotation apply to both sides of the symbol.'
  if(chosenTab==='flutes'&&edit.lettering){
    const layout=caption(a.left,a.right,a)
    $('#textFit').hidden=!layout.thin&&!layout.limited
    $('#textFit').textContent=layout.thin?
      'Fine strokes may disappear in the slice. '+(a.textMode==='words'&&layout.limited?'Try turning each letter.':'Try fewer letters or a larger size.'):
      'Text scaled down to fit inside the flute.'
  }
  const slot=$('#fluteSlot')
  if(slot.paths!==edit.fluteArt){
    slot.paths=edit.fluteArt
    slot.innerHTML=slot.paths?'<button class="tile" data-mark="custom">'+artSVG(slot.paths)+'Custom SVG</button>':''
    if(slot.paths)slot.firstChild.onclick=()=>selectMark('custom')
  }
  all('[data-mark]').forEach(b=>set(b,edit.paw&&edit.fluteMark===b.dataset.mark))
  $('#pawOptions').hidden=!edit.paw||edit.fluteMark!=='paw'
  $('#markOptions').hidden=!edit.paw||edit.fluteMark==='paw'
  renderStages(edit,arr)
  const marks=isAll?arr:[a]
  const visible=marks.filter(r=>r.paw)
  const activePattern=visible.some(r=>r.fluteStage)
  const field=activePattern&&visible.every(r=>r.fluteStage&&r.fluteMark===visible[0].fluteMark)&&patternField(visible[0].fluteMark)
  $('[data-pips="-3"]').textContent=field?'Match '+field:activePattern?'Match stage':'Match toes'
  $('#matchNote').hidden=edit.pips!==-3||!marks.some(r=>r.paw&&r.fluteMark!=='paw')
  $('#matchNote').textContent=field==='petals'?'Each lit petal adds one rear dot. The center stays lit and doesn’t count.':
    field==='sparks'?'Each lit spark adds one rear dot, including the center spark.':
    activePattern?'Dots follow lit petals, lit sparks or the moon phase. Other symbols use the saved toe count.':
    'Match toes uses the saved paw pattern for other symbols.'
  $('#dotOptions').hidden=!edit.dots
  for(const key of ['toes','pips']){
    all('[data-'+key+']').forEach(b=>set(b,+b.dataset[key]===edit[key]&&(!isAll||!design.overrides.some(o=>key in o))))
  }
  all('[data-pip]').forEach(b=>set(b,+b.dataset.pip===edit.pips&&(!isAll||!design.overrides.some(o=>'pips' in o))))
  all('[data-toe]').forEach(b=>set(b,a.toes&1<<b.dataset.toe))
  $('#track').classList.toggle('engraved',edit.engrave)
  $('#inlineMark').innerHTML=symbolGraphic(a)
  const varying=isAll&&arr.some(o=>o.toes!==a.toes)
  $('#toeHelp').textContent=varying?'Showing chamber 1. Tap a toe to use that pattern on all five, or choose a chamber above.':
    'Tap a toe to turn it on or off '+(isAll?'on all five paws.':'on chamber '+(scope+1)+'.')
  all('[data-row]').forEach((b,i)=>{
    const r=arr[i]
    b.querySelector('b').textContent=r.left
    const graphic=symbolGraphic(r)
    b.querySelector('i').innerHTML=graphic
    b.querySelector('b:last-of-type').textContent=r.right
    b.querySelector('em').textContent=r.pips+' dot'+(r.pips===1?'':'s')
    const label=graphic?symbolName(r):'no symbol'
    b.ariaLabel='Edit flute '+(i+1)+', '+r.left+' '+r.right+', '+label+', '+r.pips+' dots'
    set(b,i===scope)
  })
  all('[data-role]').forEach(b=>{
    const {slot,role}=b.dataset
    set(b,isAll?arr.every(r=>r[role]===+slot):edit[role]===+slot)
    if(+slot>=0)b.style.backgroundColor=design.colors[slot]
  })
  $('#inkTip').textContent='Pick a swatch for each detail '+(isAll?'across all chambers.':'on chamber '+(scope+1)+'.')
}
function refresh(prev={}){
  if(prev.title!==design.title){
    $('#title span').textContent=design.title
    document.title=design.title+' · Cylinder Studio'
  }
  renderControls()
  if(prev.colors!==design.colors)paintPanel()
  if(Object.keys(initial).some(k=>!['colors','title','v'].includes(k)&&prev[k]!==design[k])){
    renderPalettes()
    regenerate()
  }
  updateColorCount()
}
$('#title').onclick=()=>{
  openDialog('Rename design','<form><input type="text" maxlength="48" aria-label="Design name" required><button class="primary wide">Save name</button></form>')
  const field=$('#content input')
  field.value=design.title
  field.focus();field.select()
  $('#content form').onsubmit=e=>{
    e.preventDefault()
    if(!field.value.trim())return
    update({title:field.value.trim()});modal.close()
  }
}
$('#share').onclick=()=>{
  const url=sharingURL(design), long=url.length>8000
  openDialog('Share design',
    '<p>Anyone with this link gets an editable copy, including your artwork. Changes stay in their browser.</p>'+
    (long?'<p>This SVG makes a long link. Send the design file if your messaging app clips it.</p>':'')+
    '<input type="url" readonly aria-label="Design link" id="url">'+
    '<button id="copy" class="primary wide">'+icon('Link2')+'Copy design link</button>'+
    '<div class="row"><button id="saveJson" class="outline">'+icon('FileJson')+'Save design</button>'+
    '<button id="loadJson" class="outline">'+icon('FolderOpen')+'Open design</button></div>'+
    '<button class="outline wide" id="picture">'+icon('Picture')+'Save preview PNG</button>'+
    '<p class="help">A design file is a small JSON you can open here or in the offline app. Use Export 3MF for printing.</p>')
  $('#url').value=url
  $('#url').onclick=e=>e.target.select()
  $('#copy').onclick=async()=>{
    try{await navigator.clipboard.writeText(url)}
    catch{
      $('#url').select()
      if(!document.execCommand('copy')){$('#copy').textContent='Select and copy the link above';return}
    }
    $('#copy').innerHTML=icon('Check')+'Link copied'
  }
  $('#saveJson').onclick=()=>saveFile(JSON.stringify(design),'application/json',fileStem()+'.json')
  $('#loadJson').onclick=()=>$('#json').click()
  $('#picture').disabled=!!(lastError||active)
  $('#picture').onclick=()=>{
    const link=document.createElement('a')
    link.href=scene.capture();link.download=fileStem()+'.png';link.click()
  }
}
function libraryDialog(){
  openDialog('Design versions','<p>Keep up to 12 versions in this browser. Save a design file to take a version with you.</p>'+
    '<button class="primary wide" id="snapshot">'+icon('Save')+'Save current version</button>'+
    '<div id="list"></div><button id="reset" class="outline wide">'+icon('RotateCcw')+'Restore starting design</button>')
  const label=design.title
  $('#snapshot').disabled=versions.length>=12
  $('#snapshot').onclick=()=>{
    openDialog('Save a version','<form><input type="text" maxlength="48" aria-label="Version name" required><button class="primary wide">Save version</button></form>')
    const field=$('#content input')
    field.value=label.slice(0,41)+' '+(versions.length+1)
    field.focus();field.select()
    $('#content form').onsubmit=e=>{
      e.preventDefault()
      const title=field.value.trim()
      if(!title)return
      const next=[{...design,title},...versions]
      if(store(versionKey,next)){versions=next;modal.close();toast('Version saved in this browser.')}
      else $('#content').innerHTML='<p>Cannot save locally. Use Share → Save design to download a copy.</p>'
    }
  }
  versions.forEach((item,i)=>{
    const row=document.createElement('div')
    row.className='row'
    row.innerHTML='<button class="outline version">'+dots(item.colors)+'<span></span></button><button class="icon" aria-label="Delete version">'+icon('Trash2')+'</button>'
    row.querySelector('span:last-child').textContent=item.title
    row.firstElementChild.onclick=()=>{modal.close();scope=-1;update(item);view('studio')}
    row.lastElementChild.onclick=()=>{
      openDialog('Delete saved version?','<p></p><button class="primary wide">Delete version</button>')
      $('#content p').textContent=item.title
      $('#content button').onclick=()=>{
        const next=versions.filter((_,j)=>i!==j)
        if(store(versionKey,next)){versions=next;libraryDialog()}
      }
    }
    $('#list').append(row)
  })
  $('#reset').onclick=()=>{modal.close();scope=-1;options=palette;update(initial);renderPalettes();view('studio')}
}
$('#versions').onclick=libraryDialog
launch()
refresh()
showExample()
