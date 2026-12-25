import {patternArt,bloomArt,sparkArt} from './patterns.js'
import {orderedPaw,cleanText} from "./flute.js"
// The body is the actual machined-profile mesh. No attempt to refit it to
// cylinders or scale it as a whole. All coordinates are in millimeters.
const rad = Math.PI / 180
export const names = ['Cylinder', 'Motif', 'Frame', 'Chamber marks']
export const keys = ['bear','moth','owl','peaks','flower','moon','paw','star']
export const titles = ['Bear','Moth','Owl','Peaks','Bloom','Moon','Paw','Spark']
export const palette = [
  ['Iris', '#252637', '#b5a3ff', '#7d92d5', '#b5a3ff'],
  ['Tide', '#112f3a', '#a1f4e6', '#4dbbad', '#a1f4e6'],
  ['Solstice', '#40232e', '#ffce82', '#f38d71', '#ffce82'],
  ['Orchid', '#462848', '#ffc1dc', '#c982c0', '#ffc1dc'],
  ['Original', '#1f2024', '#2795f4', '#1f2024', '#2795f4'],
]
// Fields are inherited individually. An all-chamber edit supersedes only
// the corresponding overrides, so changing a frame never resets the paws.
export const fluteChoices={paw:'Paw',flower:'Bloom',moon:'Moon',star:'Spark'}
export const hasStages=mark=>['flower','moon','star'].includes(mark)
export const patternField=mark=>mark==='flower'?'petals':mark==='star'?'sparks':null
// Minus one and minus two follow the chamber order or its reverse. Zero
// preserves the original, static artwork. Positive values pin a stage.
const stageAt=(stage,i)=>stage===-1?i+1:stage===-2?5-i:stage
const textDefaults={textScale:100,textTurn:0,textMode:'letters'}
export const fluteDefaults={...textDefaults,fluteMark:'paw',fluteStage:0,fluteEtch:true,petals:-1,sparks:-1,fluteArt:null,fluteMasks:[],fluteScale:100,fluteTurn:0}
export const fields={
  ...fluteDefaults,
  motif:'bear', custom:null, motifMasks:[], scale:100, turn:0, flip:false, pair:false, offset:0, motifToes:31,
  frame:'vines', frameArt:null, frameMasks:[], fScale:100, fTurn:0, fFlip:false, fPair:false, fOffset:0,
  lettering:true, left:'MIND', right:'CANNON', leftInk:-1, rightInk:-1, paw:true, toes:-1, engrave:true,
  dots:true, pips:-1, motifInk:1, frameInk:2, pawInk:3, pipInk:3
}
export const STOCK_LENGTH_MM=62.10
export const FULL_LENGTH_MM=73.50
export const DEFAULT_LENGTH_MM=STOCK_LENGTH_MM
export const DEFAULT_BORE_MM=13.00
// null retains the stepped core and its signed hundredths-of-a-mm trim.
export const initial={v:9,lengthMm:DEFAULT_LENGTH_MM,boreMm:DEFAULT_BORE_MM,title:'Mind Cannon',...fields,panels:31,step:0,trim:0,
  colors:palette[0].slice(1),overrides:Array.from({length:5},()=>({}))}
export const sequence=[4,10,14,27,31]
export const countBits=n=>n.toString(2).replaceAll('0','').length
function mask(v,i){return v===-1?sequence[i]:v===-2?sequence[4-i]:v}

// -1 follows the numbered sequence. Zero leaves only the seed on Bloom
// and switches off the entire constellation on Spark.
function patternMask(a){
  const bits=a[patternField(a.fluteMark)]
  if(bits>=0)return bits
  return (1<<stageAt(a.fluteStage,a.index??0))-1
}
export function markCount(a){
  if(!a.paw)return 0
  if(patternField(a.fluteMark)&&a.fluteStage)return countBits(patternMask(a))
  return a.fluteStage||countBits(a.toes)
}

export function chamber(d,i){
  const o=d.overrides[i], a={...d,...o}
  a.index=i
  a.fluteStage=hasStages(a.fluteMark)?stageAt(a.fluteStage,i):0
  const field=patternField(a.fluteMark)
  if(field)a[field]=patternMask(a)
  a.toes=mask(a.toes,i)
  a.motifToes=mask(a.motifToes,i)
  if(!a.dots)a.pips=0
  else if(a.pips===-3)a.pips=markCount(a)
  else if(a.pips<0)a.pips=a.pips===-1?i+1:5-i
  if(!(d.panels&(1<<i)))a.motif='none'
  if(o.turn==null&&d.step)a.turn=((a.turn+i*d.step+900)%360)-180
  a.left=a.lettering?a.left.replaceAll('#',String(i+1)):''
  a.right=a.lettering?a.right.replaceAll('#',String(i+1)):''
  return a
}
export const rows=d=>d.overrides.map((_,i)=>chamber(d,i))
export function changes(d,index,patch){
  const overrides=d.overrides.map((item,i)=>{
    if(index>=0&&index!==i)return item
    const next={...item}
    for(const [key,value] of Object.entries(patch)){
      if(index<0||value===undefined||value===d[key]&&!(key==='turn'&&d.step))delete next[key]
      else next[key]=value
    }
    return next
  })
  return index<0?{...patch,overrides}:{overrides}
}
function ok(test){if(!test)throw Error('Invalid design. Open a Cylinder Studio design or import an SVG.')}
function checkArt(art){
  if(art===null)return
  ok(Array.isArray(art)&&art.length>0&&art.length<=256)
  const points=art.flat()
  ok(points.length<=3000 && art.every(l=>Array.isArray(l)&&l.length>=3))
  ok(points.every(p=>Array.isArray(p)&&p.length===2&&p.every(n=>Number.isFinite(n)&&Math.abs(n)<=60)))
  ok(Math.max(...points.flat().map(Math.abs))>0.1)
}
const bounds={petals:[-1,31],sparks:[-1,31],fluteStage:[-2,5],fluteScale:[40,100],fluteTurn:[-180,180],turn:[-180,180],scale:[35,145],offset:[-19,19],fTurn:[-180,180],fScale:[20,160],
  fOffset:[-19,19],toes:[-2,31],motifToes:[-2,31],pips:[-3,5],textScale:[50,150],textTurn:[-180,180],
  motifInk:[0,3],frameInk:[0,3],pawInk:[0,3],pipInk:[0,3],leftInk:[-1,3],rightInk:[-1,3]}
function checkFields(d){
  ok([...keys,'custom','none'].includes(d.motif)&&['vines','moonvine','custom','none'].includes(d.frame))
  for(const [k,[lo,hi]] of Object.entries(bounds))ok(Number.isInteger(d[k])&&d[k]>=lo&&d[k]<=hi)
  for(const k of ['lettering','paw','engrave','fluteEtch','dots','pair','flip','fFlip','fPair'])ok(typeof d[k]==='boolean')
  for(const k of ['left','right'])ok(typeof d[k]==='string'&&d[k].length<=8&&cleanText(d[k])===d[k])
  ok(d.textMode==='letters'||d.textMode==='words')
  ok(typeof d.fluteMark==='string'&&(Object.hasOwn(fluteChoices,d.fluteMark)||d.fluteMark==='custom'&&!!d.fluteArt))
  for(const [loops,masks] of [[d.custom,d.motifMasks],[d.frameArt,d.frameMasks],[d.fluteArt,d.fluteMasks]]){
    checkArt(loops)
    ok(Array.isArray(masks)&&(masks.length===0||masks.length===loops?.length))
    ok(masks.every(n=>Number.isInteger(n)&&n>=0&&n<=31))
  }
  ok((d.motif!=='custom'||!!d.custom)&&(d.frame!=='custom'||!!d.frameArt))
}
export function validate(raw){
  ok(Number.isInteger(raw?.v)&&raw.v>=1&&raw.v<=initial.v&&typeof raw.title==='string'&&raw.title.length<=48)
  const stepped=raw.v<8
  const legacyBloom=raw.v===4
  if(raw.v===2)raw={...raw,...fluteDefaults,v:5}
  if(raw.v===3)raw={...raw,fluteStage:0,fluteEtch:true,petals:-1,v:5}
  if(legacyBloom)raw={...raw,petals:-1,v:5}
  if(raw.v===5)raw={...raw,sparks:-1,leftInk:-1,rightInk:-1,v:6}
  if(raw.v===6)raw={...raw,...textDefaults,v:7}
  if(raw.v===1){
    ok(typeof raw.marks==='boolean')
    const legacy=['title','motif','custom','scale','turn','flip','pair','offset','frame','dots','panels','colors','trim']
    raw={...initial,...Object.fromEntries(legacy.map(k=>[k,raw[k]])),paw:raw.marks,lettering:raw.marks}
  }
  if(stepped)raw={...raw,v:8,boreMm:null}
  if(raw.v===8)raw={...raw,v:9,lengthMm:STOCK_LENGTH_MM}
  ok([STOCK_LENGTH_MM,FULL_LENGTH_MM].includes(raw.lengthMm))
  const d=Object.fromEntries(Object.keys(initial).map(k=>[k,raw[k]]))
  for(const [k,lo,hi] of [['panels',1,31],['trim',-10,10],['step',-180,180]])ok(Number.isInteger(d[k])&&d[k]>=lo&&d[k]<=hi)
  ok(d.boreMm===null||(typeof d.boreMm==='number'&&d.boreMm>=12.8&&d.boreMm<=13.6&&Number.isInteger(d.boreMm*20)&&d.trim===0))
  ok(Array.isArray(d.colors)&&d.colors.length===4&&d.colors.every(v=>typeof v==='string'&&/^#[a-f0-9]{6}$/i.test(v)))
  d.colors=d.colors.map(v=>v.toLowerCase())
  checkFields(d)
  ok(Array.isArray(d.overrides)&&d.overrides.length===5)
  for(const patch of d.overrides){
    ok(patch&&typeof patch==='object'&&!Array.isArray(patch)&&Object.keys(patch).every(k=>Object.hasOwn(fields,k)))
    if(Object.keys(patch).length)checkFields({...d,...patch})
  }
  if(legacyBloom){
    // Version 4 used top, lower left, lower right, upper right, upper left.
    // Keep existing artwork intact. Only stages two and three differed.
    const old=rows(d)
    d.overrides=d.overrides.map((o,i)=>{
      const a=old[i]
      if(a.fluteMark!=='flower'||![2,3].includes(a.fluteStage))return o
      return {...o,petals:a.fluteStage===2?9:13}
    })
  }
  return d
}

export function applyTrim(vertices, hundredths) {
  const delta=hundredths/200
  if(!delta) return
  for(let i=0;i<5;i++){
    const x=18*Math.cos(i*72*rad),y=18*Math.sin(i*72*rad)
    for(let j=0;j<vertices.length;j+=3){
      const dx=vertices[j]-x,dy=vertices[j+1]-y,r2=dx*dx+dy*dy
      if(r2>6.2**2 && r2<7.3**2){
        const scale=delta/Math.sqrt(r2)
        vertices[j]+=dx*scale
        vertices[j+1]+=dy*scale
      }
    }
  }
}
// Frame and motif edit coordinates are true millimetres before placement.
// The outer artwork and inner scallops use different projection surfaces.
function resize(art,f){return art.map(path=>path.map(([x,y])=>[x*f,y*f]))}
function extent(art){return art.flat().reduce(([a,b],[x,y])=>[Math.max(a,Math.abs(x)),Math.max(b,Math.abs(y))],[0,0])}
export function importedFrame(art){
  const [u,v]=extent(art)
  return resize(art,Math.min(27.45/u,11.3/v)).map(l=>l.map(p=>p.map(n=>+n.toFixed(4))))
}
// Leave space between the inlay and the two engraved captions. Normalize
// the whole drawing once so a chamber with hidden paths keeps its layout.
export function fitFluteArt(art){
  const [u,v]=extent(art)
  return resize(art,Math.min(1,3.15/u,2.65/v)).map(l=>l.map(p=>p.map(n=>+n.toFixed(4))))
}
export function fluteTemplate(d,lib){
  if(d.fluteMark==='custom')return d.fluteArt
  if(d.fluteMark==='paw')return fitFluteArt(orderedPaw(lib.paw).map(l=>l.map(([x,y])=>[x*.82,y])))
  if(d.fluteMark==='flower'&&d.fluteStage)return bloomArt(patternMask(d))
  if(d.fluteMark==='star'&&d.fluteStage)return sparkArt(patternMask(d))
  if(d.fluteStage)return patternArt(d.fluteMark,stageAt(d.fluteStage,d.index??0))
  return fitFluteArt(lib[d.fluteMark])
}
// Merge identical contours into single editable paths. A petal can belong
// to several chambers, while the five lunar silhouettes remain independent.
export function patternPaths(d,lib){
  const paths=new Map()
  for(let i=0;i<5;i++){
    const {fluteStage=d.fluteStage,petals=d.petals,sparks=d.sparks}=d.overrides[i]
    const loops=fluteTemplate({...d,fluteStage,petals,sparks,index:i},lib)
    for(const loop of loops){
      const key=JSON.stringify(loop)
      if(!paths.has(key))paths.set(key,{loop,mask:0})
      paths.get(key).mask|=1<<i
    }
  }
  const entries=[...paths.values()]
  return {loops:entries.map(p=>p.loop),masks:entries.map(p=>p.mask)}
}
export function fluteShape(d,lib){
  if(d.fluteMark==='paw')return null
  const c=Math.cos(rad*d.fluteTurn),s=Math.sin(rad*d.fluteTurn)
  const turned=fluteTemplate(d,lib).map(l=>l.map(([x,y])=>[c*x+s*y,c*y-s*x]))
  const [u,v]=extent(turned)
  const placed=resize(turned,Math.min(1,3.15/u,2.65/v)*d.fluteScale/100)
  return d.fluteMark==='custom'?filterPaths(placed,d.fluteMasks,d.index):placed
}
// Preserve the silhouette between stages, like the original inactive toes.
// On the moon the colored inlay fills the lit part of the circular recess.
export function fluteRecess(a,lib){
  if(!a.fluteEtch||!a.paw||!hasStages(a.fluteMark)||!a.fluteStage)return []
  if(a.fluteMark==='moon')return a.fluteStage===3?[]:fluteShape({...a,fluteStage:3},lib)
  const loops=fluteShape({...a,[patternField(a.fluteMark)]:31^patternMask(a)},lib)
  return a.fluteMark==='flower'?loops.slice(1):loops
}
export function originalArt(d,lib,frame=false){
  const k=frame?d.frame:d.motif
  if(k==='none')return []
  if(k==='custom')return frame?d.frameArt:d.custom
  if(frame||['bear','moon','star'].includes(k))return lib[k]
  let art=lib[k]
  const size=9/Math.max(...extent(art))
  if(k==='paw'){
    const [pad,...toes]=orderedPaw(art)
    art=[pad,...toes.filter((_,i)=>mask(d.motifToes,0)&1<<i)]
  }
  return resize(art,size)
}
// Fit all paths before filtering them. Hiding a small feature on one
// repeat must never cause the other paths to resize or drift.
export function visiblePaths(d,art,frame){
  if((frame?d.frame:d.motif)!=='custom')return art
  return filterPaths(art,frame?d.frameMasks:d.motifMasks,d.index)
}
export function filterPaths(art,masks,index){
  if(index===undefined||!masks.length)return art
  const active=art.filter((_,i)=>masks[i]&(1<<index))
  return active.some(loop=>loop.reduce((sum,[x,y],i)=>{
    const [u,v]=loop[(i+1)%loop.length]
    return sum+x*v-u*y
  },0)>0)?active:[]
}
export function transform(d,lib,frame=false){
  const art=originalArt(d,lib,frame)
  if(!art.length)return {loops:[],ratio:1}
  const {turn,scale,offset,flip,pair}=frame?
    {turn:d.fTurn,scale:d.fScale,offset:d.fOffset,flip:d.fFlip,pair:d.fPair}:d
  const c=Math.cos(rad*turn),s=Math.sin(rad*turn)
  const loops=art.map(loop=>loop.map(([x,y])=>{
    const a=flip?-x:x
    return [c*a+s*y,c*y-s*a]
  }))
  const [u,v]=extent(loops)
  const requested=scale/100
  const maxWidth=pair?(frame?13.55:10.6):(frame?27.85:27.8)-Math.abs(offset)
  const factor=Math.min(requested,(frame?11.811:11.65)/v,maxWidth/u)
  const transformed=loops.map(loop=>loop.map(([x,y])=>[x*factor+(pair?(frame?-14:-11.2):offset),y*factor]))
  if(flip)for(const loop of transformed)loop.reverse()
  const placed=visiblePaths(d,transformed,frame)
  if(pair)placed.push(...placed.map(loop=>loop.map(([x,y])=>[-x,y]).reverse()))
  return {loops:placed,ratio:factor/requested}
}
