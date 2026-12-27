// The design: a flat list of settings, plus the ones that differ on a chamber.
import art from './assets/art.json' with {type:'json'}
import {symbols,symbolShapes,litMask,countBits,fullSymbol} from './symbols.js'
import {families,versions,familyOf} from './versions.js'
import {cleanText} from './lettering.js'
import {area} from './drawing.js'

export const layers=['motif','frame','symbol']
export const choices={
  motif:{bear:'Bear',moth:'Moth',owl:'Owl',squirrel:'Squirrel',peaks:'Peaks',flower:'Bloom',moon:'Moon',paw:'Paw',star:'Spark'},
  frame:{laurel:'Laurel',vines:'Vines',deco:'Deco'},
  symbol:Object.fromEntries(Object.entries(symbols).map(([k,s])=>[k,s.label])),
}
// Any emoji can be a motif too. The page sets where their drawings come from.
// The 3D engine does without them and gets the paths, see spellOut.
let drawEmoji=()=>null
export const useEmoji=draw=>{drawEmoji=draw}
// Every drawing keeps to its own space: half width and half height in mm.
const boxes={motif:[27.8,11.65],frame:[27.85,11.811],symbol:[3.15,2.65]}
// Side by side copies: half width of one copy and its distance off center.
const pairs={motif:[10.6,11.2],frame:[13.55,14]}

const layer=(name,kind,more)=>Object.fromEntries(Object.entries(
  {'':kind,Art:null,Masks:[],Ink:1,Scale:100,Turn:0,Flip:false,...more}).map(([k,v])=>[name+k,v]))
// The two-color cylinder that was printed and fired, with the flowers turned
// to match the lettering.
export const fields={
  ...layer('motif','bear',{Scale:67,Turn:-90,Shift:0,Pair:false}),
  ...layer('frame','laurel',{Scale:76,Shift:0,Pair:false}),
  ...layer('symbol','flower',{Turn:-90}), lit:-1, etch:true,
  left:'MIND', leftInk:1, right:'CANNON', rightInk:1, textScale:100, textTurn:-90,
  dots:-1, dotsInk:1,
}
export const LENGTHS=[73.5,62.1]
export const ranges={
  motifScale:[20,160],motifTurn:[-180,180],motifShift:[-19,19],
  frameScale:[20,160],frameTurn:[-180,180],frameShift:[-19,19],
  symbolScale:[40,100],symbolTurn:[-180,180],
  textScale:[50,150],textTurn:[-180,180],
  boreMm:[12.8,13.2],
}
export const VERSION=10
export const initial={v:VERSION,title:'Mind Cannon',lengthMm:LENGTHS[0],boreMm:13,
  colors:['#000000','#c52c18'],...fields,overrides:[{},{},{},{},{}]}

export function chamber(d,index){
  const a={...d,...d.overrides[index],index}
  a.lit=litMask(a.symbol,a.lit,index)
  // Automatic dots follow the lit parts, or else the chamber number.
  if(a.dots<0)a.dots=symbols[a.symbol]?countBits(a.lit):index+1
  for(const side of ['left','right'])a[side]=a[side].replaceAll('#',index+1)
  return a
}
export const chambers=d=>d.overrides.map((_,i)=>chamber(d,i))

// Index -1 edits every chamber and clears the same settings on each one.
export function edit(d,index,patch){
  const overrides=d.overrides.map((own,i)=>{
    if(index>=0&&i!==index)return own
    const next={...own}
    for(const [k,v] of Object.entries(patch)){
      if(index<0||v===d[k])delete next[k]
      else next[k]=v
    }
    return next
  })
  return index<0?{...d,...patch,overrides}:{...d,overrides}
}
// Shapes in the removed color take on the color that moves into its place.
export function removeColor(d,slot){
  const last=d.colors.length-1
  const fix=o=>Object.fromEntries(Object.entries(o).map(([k,v])=>[k,k.endsWith('Ink')&&(v>slot||v===last)?v-1:v]))
  const shared=fix(d)
  return {...shared,colors:d.colors.filter((_,i)=>i!==slot),overrides:d.overrides.map(own=>
    Object.fromEntries(Object.entries(fix(own)).filter(([k,v])=>v!==shared[k])))}
}

const reach=(loops,axis)=>Math.max(...loops.flat().map(p=>Math.abs(p[axis])))
const resize=(loops,k)=>loops.map(l=>l.map(p=>p.map(n=>+(n*k).toFixed(4)||0)))
export function checkDrawing(loops){
  const points=loops.flat(),numbers=points.flat()
  if(!loops.length||loops.length>256||points.length>3000||loops.some(l=>l.length<3)||numbers.length!==2*points.length||
    !numbers.every(n=>Number.isFinite(n)&&Math.abs(n)<=60)||reach(loops,0)<.05||reach(loops,1)<.05)
    throw Error('This drawing is too thin, too large or too complex. Try a simpler, bolder shape.')
  return loops
}
export function fitImport(loops,name){
  const [w,h]=name==='motif'?[9,9]:boxes[name]
  return resize(loops,Math.min(w/reach(loops,0),h/reach(loops,1)))
}
// A drawing as it is stored, before size, rotation and position.
export function template(d,name){
  const kind=d[name]
  return kind==='none'?[]:kind==='custom'?d[name+'Art']:name==='symbol'?fullSymbol(kind):versions[kind]??art[kind]??(name==='motif'&&drawEmoji(kind)||[])
}
// The same design with every emoji motif as a drawing of its own.
export function spellOut(d){
  const own=({motif,motifArt,motifMasks})=>drawEmoji(motif)?{motif:'custom',motifArt:drawEmoji(motif),motifMasks:[]}:{motif,motifArt,motifMasks}
  return {...d,...own(d),overrides:d.overrides.map(o=>({...o,...own({...d,...o})}))}
}
export function onChamber(loops,masks,index){
  const shown=masks.length?loops.filter((_,i)=>masks[i]&1<<index):loops
  return shown.some(l=>area(l)>0)?shown:[]
}
// Fit the whole drawing first and only then drop the parts this chamber
// leaves out, so the same shape lands on the same spot on every chamber.
export function place(a,name){
  const whole=template(a,name)
  if(!whole.length)return {on:[],off:[],limit:1}
  const get=key=>a[name+key]
  const t=get('Turn')*Math.PI/180,c=Math.cos(t),s=Math.sin(t),flip=get('Flip')
  const turned=loops=>loops.map(l=>l.map(([x,y])=>{
    if(flip)x=-x
    return [c*x+s*y,c*y-s*x]
  }))
  // All versions of a motif get the same scale.
  const full=turned(name==='motif'&&versions[a.motif]?families[familyOf(a.motif)].drawings.flat():whole),pair=get('Pair'),shift=pair?-pairs[name][1]:get('Shift')??0
  const [w,h]=boxes[name],wanted=get('Scale')/100
  const k=Math.min(wanted,(pair?pairs[name][0]:w-Math.abs(shift))/reach(full,0),h/reach(full,1))
  const put=loops=>{
    const out=turned(loops).map(l=>l.map(([x,y])=>[x*k+shift,y*k]))
    if(flip)out.forEach(l=>l.reverse())
    return pair?[...out,...out.map(l=>l.map(([x,y])=>[-x,y]).reverse())]:out
  }
  const {on,off}=a[name]==='custom'?{on:onChamber(whole,get('Masks'),a.index),off:[]}:
    name==='symbol'?symbolShapes(a.symbol,a.lit):{on:whole,off:[]}
  return {on:put(on),off:name==='symbol'&&a.etch?put(off):[],limit:k/wanted}
}
// The paths to edit for all chambers at once, and the chambers each is on.
export function editable(d,name){
  if(d[name]==='custom')return {loops:d[name+'Art'],masks:d[name+'Masks']}
  const kinds=d.overrides.map(own=>own.motif??d.motif)
  // Chambers with versions of one motif are edited together, like lit parts.
  const mixed=name==='motif'&&new Set(kinds).size>1&&new Set(kinds.map(familyOf)).size===1&&Object.hasOwn(families,familyOf(kinds[0]))
  if(!mixed&&(name!=='symbol'||d.symbol==='none'))return {loops:template(d,name),masks:[]}
  const found=new Map()
  d.overrides.forEach(({lit=d.lit},i)=>{
    for(const loop of mixed?template({motif:kinds[i]},name):symbolShapes(d.symbol,litMask(d.symbol,lit,i)).on){
      const key=JSON.stringify(loop)
      found.set(key,(found.get(key)??0)|1<<i)
    }
  })
  return {loops:[...found.keys()].map(k=>JSON.parse(k)),masks:[...found.values()]}
}

const ok=test=>{if(!test)throw Error('This is not a Cylinder Studio design.')}
const between=(n,lo,hi)=>Number.isInteger(n)&&n>=lo&&n<=hi
function checkFields(d){
  for(const name of layers){
    const kind=d[name],loops=d[name+'Art'],masks=d[name+'Masks']
    ok(typeof kind==='string'&&(kind==='none'||(kind==='custom'?loops:Object.hasOwn(choices[name],kind)||name==='motif'&&(Object.hasOwn(versions,kind)||drawEmoji(kind)))))
    if(loops!==null){
      ok(Array.isArray(loops)&&loops.every(l=>Array.isArray(l)&&l.every(p=>Array.isArray(p)&&p.length===2)))
      checkDrawing(loops)
    }
    ok(Array.isArray(masks)&&(!masks.length||masks.length===loops?.length)&&masks.every(n=>between(n,0,31)))
    for(const key of ['Flip','Pair'])ok(typeof d[name+key]===typeof fields[name+key])
    ok(between(d[name+'Ink'],0,3))
  }
  for(const side of ['left','right'])ok(typeof d[side]==='string'&&cleanText(d[side])===d[side]&&between(d[side+'Ink'],-1,3))
  for(const [key,[lo,hi]] of Object.entries(ranges))ok(!Object.hasOwn(fields,key)||between(d[key],lo,hi))
  ok(between(d.lit,-2,31)&&typeof d.etch==='boolean')
  ok(between(d.dots,-1,5)&&between(d.dotsInk,0,3))
}
export function validate(raw){
  if(Number.isInteger(raw?.v)&&raw.v<VERSION)throw Error('This design is from an older version of Cylinder Studio and can’t be opened.')
  ok(raw?.v===VERSION&&typeof raw.title==='string'&&raw.title.length<=48)
  const d=Object.fromEntries(Object.keys(initial).map(k=>[k,raw[k]]))
  ok(LENGTHS.includes(d.lengthMm)&&Number.isFinite(d.boreMm)&&between(d.boreMm*20,...ranges.boreMm.map(mm=>mm*20)))
  ok(Array.isArray(d.colors)&&between(d.colors.length,1,4)&&d.colors.every(c=>typeof c==='string'&&/^#[\da-f]{6}$/.test(c)))
  ok(Array.isArray(d.overrides)&&d.overrides.length===5)
  for(const own of [{},...d.overrides]){
    ok(own&&typeof own==='object'&&Object.keys(own).every(k=>Object.hasOwn(fields,k)))
    const all={...d,...own}
    checkFields(all)
    ok(Object.keys(fields).every(k=>!k.endsWith('Ink')||all[k]<d.colors.length))
  }
  return d
}
