// Makes the two sets of emoji drawings from the Noto Emoji font. Only needed to
// change them:
//   npm i --no-save fontkit unicode-emoji-json
//   node tools/emoji.mjs 'NotoEmoji[wght].ttf'    (from github.com/google/fonts)
import {writeFileSync} from 'node:fs'
import {createRequire} from 'node:module'
import {deflateSync} from 'fflate'
import Module from 'manifold-3d'
import {plain} from '../src/emoji.js'

const fontkit=await import('fontkit'),about=createRequire(import.meta.url)('unicode-emoji-json/data-by-emoji.json')
const font=fontkit.openSync(process.argv[2]).getVariation({wght:700})
const drawn=text=>font.layout(text).glyphs.filter(g=>g.path.commands.length)
function outlines(e){
  const glyphs=[drawn(e),drawn(plain(e))].find(g=>g.length===1&&g[0].id)
  return glyphs?.[0].path.commands
}

const mod=await Module()
mod.setup()
const {CrossSection}=mod
const signedArea=l=>l.reduce((s,[x,y],i)=>{const [u,v]=l[(i+1)%l.length];return s+(x*v-u*y)/2},0)
function flatten(commands){
  const all=[]
  let p
  for(const {command,args:a} of commands){
    if(command==='moveTo')all.push([p=a])
    else if(command==='lineTo')all.at(-1).push(p=a)
    else if(command==='quadraticCurveTo'){
      for(let i=1;i<=8;i++){const t=i/8,u=1-t;all.at(-1).push([0,1].map(k=>u*u*p[k]+2*u*t*a[k]+t*t*a[k+2]))}
      p=a.slice(2)
    }
  }
  return all
}
// The 3D engine fills what runs clockwise in the font. Some emoji have outlines
// that run the other way or cross. Those become plain outlines without curves.
function tidy(commands){
  const loops=flatten(commands),other=new CrossSection(loops),usual=new CrossSection(loops.map(l=>[...l].reverse())),whole=usual.add(other)
  if(whole.area()-usual.area()<whole.area()*.002)return commands
  tidied++
  return whole.simplify(2).toPolygons().flatMap(l=>{
    const [first,...rest]=[...l].reverse().map(p=>[...p])
    return [{command:'moveTo',args:first},...[...rest,first].map(args=>({command:'lineTo',args}))]
  })
}
let tidied=0

// ---- Artwork: every emoji, as the font draws it ----------------------------
// Each outline is a start, then lines and curves in steps of 1/25 mm:
// [count, kinds as bits, x and y steps]. src/emoji.js reads this.
const bytes=[],names=[]
const number=(to,n)=>{while(n>127){to.push(n&127|128);n>>=7}to.push(n)}
const signed=(to,n)=>number(to,n<0?-2*n-1:2*n)
for(const [e,{name}] of Object.entries(about)){
  if(!outlines(e))continue
  const commands=tidy(outlines(e))
  const all=commands.flatMap(c=>c.args),xs=all.filter((_,i)=>!(i%2)),ys=all.filter((_,i)=>i%2)
  const [x0,x1,y0,y1]=[Math.min(...xs),Math.max(...xs),Math.min(...ys),Math.max(...ys)],k=2*9*25/Math.max(x1-x0,y1-y0)
  const grid=args=>args.map((v,i)=>Math.round((v-(i%2?y0+y1:x0+x1)/2)*k))
  const paths=[]
  for(const {command,args} of commands){
    if(command==='moveTo')paths.push({start:grid(args),steps:[]})
    else if(command==='lineTo'||command==='quadraticCurveTo')paths.at(-1).steps.push(grid(args))
  }
  const own=[]
  number(own,paths.length)
  for(const {start,steps} of paths){
    let [x,y]=start
    // Drop steps that end where they start.
    const kept=steps.filter(s=>{const [u,v]=s.slice(-2),moved=u!==x||v!==y;[x,y]=[u,v];return moved})
    number(own,kept.length)
    for(let i=0;i<kept.length;i+=8)own.push(kept.slice(i,i+8).reduce((b,s,j)=>b|(s.length===4)<<j,0))
    const points=kept.flatMap(s=>s.length===4?[s.slice(0,2),s.slice(2)]:[s])
    for(const axis of [0,1]){
      let last=0
      for(const p of [start,...points]){signed(own,p[axis]-last);last=p[axis]}
    }
  }
  number(bytes,own.length)
  bytes.push(...own)
  names.push(plain(e)+' '+name)
}
const pack=data=>Buffer.from(deflateSync(data,{level:9})).toString('base64')
writeFileSync('src/assets/emoji.json',JSON.stringify({names:pack(Buffer.from(names.join('\n'))),drawings:pack(Uint8Array.from(bytes))}))
console.log(names.length+' emoji for artwork, '+tidied+' tidied')

// ---- Flutes: a few emoji as solid shapes -------------------------------------
// The font's lines are too thin to print this small, so these are bolder. Units
// match the letters: 4.96 tall is as high as a capital. Walls are .64 or more
// and gaps .5 or more, which is about .4 and .3 mm next to long words.
const TALL=4.96,WIDE=5.5,NARROW=.83
const oval=(x,y,a,b=a,turn=0)=>CrossSection.circle(1,48).scale([a,b]).rotate(turn).translate([x,y])
const poly=(...n)=>{const l=Array.from({length:n.length/2},(_,i)=>[n[2*i],n[2*i+1]]);return new CrossSection([signedArea(l)<0?l.reverse():l])}
const line=(w,...n)=>CrossSection.union(Array.from({length:n.length/2-1},(_,i)=>CrossSection.hull([oval(n[2*i],n[2*i+1],w/2),oval(n[2*i+2],n[2*i+3],w/2)])))
const add=(...parts)=>CrossSection.union(parts)
const both=shape=>add(shape,shape.mirror([1,0]))
const below=(shape,y)=>shape.intersect(poly(-9,-9,9,-9,9,y,-9,y))
const above=(shape,y)=>shape.subtract(poly(-9,-9,9,-9,9,y,-9,y))
// Outlines of the font's drawing, filled and fitted to the size of a letter.
function solid(e,...which){
  const all=flatten(outlines(e))
  const used=which.map(i=>all[i]),points=used.flat()
  const [x0,x1,y0,y1]=[0,1].flatMap(k=>[Math.min(...points.map(p=>p[k])),Math.max(...points.map(p=>p[k]))])
  const k=Math.min(TALL/(y1-y0),WIDE/(x1-x0))
  return add(...used.map(l=>poly(...l.flatMap(([x,y])=>[(x-(x0+x1)/2)*k,(y-(y0+y1)/2)*k]))))
}
const filled=shape=>new CrossSection(shape.toPolygons().filter(l=>signedArea(l)>0))
const face=()=>oval(0,0,2.48)
const drawings={
  '😀':()=>face().subtract(add(both(oval(.85,.65,.36,.58)),below(oval(0,-.45,1.35),-.62))),
  '😎':()=>face().subtract(add(both(poly(-.1,1,1.6,1,1.45,-.1,.6,-.1,.42,.5,-.1,.5)),line(.5,-.9,-1,-.5,-1.28,0,-1.38,.5,-1.28,.9,-1))),
  '💀':()=>solid('💀',0).subtract(add(both(oval(.9,.1,.56,.62)),poly(-.34,-1.4,.34,-1.4,0,-.72),both(poly(.33,-3,.83,-3,.83,-1.95,.33,-1.95)))),
  '👻':()=>solid('👻',0).subtract(add(oval(-.02,.8,.34,.55),oval(1.1,.8,.34,.55),oval(.54,-.55,.42,.5))),
  '👽':()=>solid('👽',0).subtract(both(oval(.98,.1,.5,.95,-32))),
  '🤖':()=>add(poly(-1.9,-2.35,1.9,-2.35,1.9,1.1,-1.9,1.1).offset(.13,'Round',2,32),both(line(.7,2.3,-1,2.3,.1)),line(.7,0,1,0,2),oval(0,1.95,.53))
    .subtract(add(both(oval(.88,.2,.46)),line(.52,-1,-1.35,1,-1.35))),
  '🎃':()=>filled(solid('🎃',0,12,11)).subtract(add(both(poly(.45,.02,1.6,.02,1.0,.95)),below(oval(0,-.5,1.7,1.25),-.65).subtract(poly(-.34,-.5,.34,-.5,.34,-1.1,-.34,-1.1)))),
  '🐱':()=>solid('🐱',0).subtract(add(both(oval(.98,-.1,.36,.55)),poly(-.5,-.85,.5,-.85,0,-1.5))),
  '🐻':()=>add(solid('🐻',0,5,7),both(oval(1.75,1.7,.7))).subtract(add(both(oval(.85,.25,.36,.42)),oval(0,-.85,.7,.46))),
  '🐸':()=>solid('🐸',0).subtract(add(both(oval(1.33,1.2,.38,.44)),below(oval(0,-.2,1.9,1.35),-.4))),
  '🦇':()=>both(poly(-.1,-1.7,-.1,.75,.25,.75,.6,1.5,.9,.6,1.35,.55,2,1.45,2.75,-.6,2.15,-.35,1.7,-1,1.15,-.6,.6,-1.15,0,-1.9)),
  '🐾':()=>add(oval(0,-1.3,1.45,1.15),both(add(oval(1.98,.35,.5,.75,-15),oval(.74,1.6,.55,.85)))),
  '🔥':()=>solid('🔥',0).subtract(add(oval(.05,-1.25,.52,.62),poly(-.42,-1,.52,-1,.2,.1))),
  '⚡':()=>solid('⚡',0),
  '⭐':()=>solid('⭐',0),
  '✨':()=>solid('✨',0,1,3),
  '🌙':()=>solid('🌙',0),
  '☀':()=>add(oval(0,0,1.2),...[0,1,2,3,4,5,6,7].map(i=>line(.66,2.03,0,2.15,0).rotate(45*i))),
  '❄':()=>add(...[0,1,2,3,4,5].map(i=>add(line(.64,0,0,2.16,0),line(.64,1.35,0,1.72,.5),line(.64,1.35,0,1.72,-.5)).rotate(60*i+30))),
  '💧':()=>solid('💧',0),
  '🌸':()=>solid('🌸',0).subtract(oval(0,.05,.62)),
  '🍀':()=>add(both(add(oval(1.02,1.45,1.02),oval(1.02,-.55,1.02))),oval(0,.45,.8),line(.7,0,0,.25,-1.4,.8,-2.12)),
  '🍄':()=>add(above(oval(0,-.4,2.6,2.85),-.45),poly(-.85,-.3,.85,-.3,1.05,-2.3,-1.05,-2.3).offset(.12,'Round',2,32)).subtract(add(oval(-1.3,.5,.45),oval(.05,1.35,.48),oval(1.35,.45,.42))),
  '🚀':()=>add(above(oval(0,-.9,1.2,3.6),-1.45),both(poly(.8,.1,1.95,-1.2,1.95,-2.1,.8,-1.4)),poly(-.55,-1.95,.55,-1.95,0,-2.9)).subtract(oval(0,.65,.45)).rotate(-40),
  '💣':()=>add(oval(-.4,-.6,1.88),line(1.1,.6,.4,.95,.75),line(.64,.95,.75,1.4,1.45,2.05,1.55),oval(2.1,1.6,.5)).subtract(oval(-1.1,.05,.36,.5,-40)),
  '💥':()=>solid('💥',0),
  '👑':()=>add(poly(-2.35,1.2,-1.2,-.1,0,1.7,1.2,-.1,2.35,1.2,1.95,-2.1,-1.95,-2.1),both(oval(2.3,1.3,.45)),oval(0,1.85,.5)).subtract(line(.5,-1.1,-1.2,1.1,-1.2)),
  '💎':()=>poly(-1.5,1.95,1.5,1.95,2.7,.55,0,-2.4,-2.7,.55).subtract(poly(-3,.2,-.75,.2,0,-.45,.75,.2,3,.2,3,.72,.55,.72,0,.25,-.55,.72,-3,.72)),
  '👁':()=>oval(0,-1.15,3,3).intersect(oval(0,1.15,3,3)).subtract(oval(0,0,1.18)).add(oval(0,0,.62)),
  '🎵':()=>add(line(.66,-.95,-1.6,-.95,1.55),line(.66,1.95,-1.1,1.95,2),line(.8,-.95,1.5,1.95,1.95),oval(-1.6,-1.7,.92,.72,20),oval(1.3,-1.2,.92,.72,20)),
  '👍':()=>add(poly(-.65,.6,2.1,.6,2.1,-2.3,-.65,-2.3).offset(.12,'Round',2,32),poly(-.65,.3,.35,2.6,1.15,2.55,1.05,.3).offset(.1,'Round',2,32),poly(-2.6,.5,-1.45,.5,-1.45,-2.4,-2.6,-2.4))
    .subtract(add(line(.5,1.3,-.27,4,-.27),line(.5,1.3,-1.45,4,-1.45))),
  '✔':()=>solid('✔',0),
}
const small={}
for(const [e,draw] of Object.entries(drawings)){
  const shape=draw().offset(-.12,'Round',2,32).offset(.12,'Round',2,32).simplify(.015)
  const {min,max}=shape.bounds(),k=Math.min(1,TALL/(max[1]-min[1]),WIDE/(max[0]-min[0])),mid=[0,1].map(i=>(min[i]+max[i])/2)
  // How much is lost to a line this wide, and to a gap this narrow.
  const lost=w=>1-shape.offset(-w/2,'Round',2,32).offset(w/2+.02,'Round',2,32).intersect(shape).area()/shape.area()
  const closed=w=>shape.offset(w/2,'Round',2,32).offset(-w/2-.02,'Round',2,32).subtract(shape).area()/shape.area()
  if(lost(.6/k)>.03||closed(.45/k)>.03)console.log(e,'thin walls',lost(.6/k).toFixed(3),'narrow gaps',closed(.45/k).toFixed(3))
  // Letters are set a little narrow. Widen the emoji to make up for it.
  small[e]=shape.toPolygons().map(l=>[...l].map(([x,y])=>[+((x-mid[0])*k/NARROW).toFixed(2),+((y-mid[1])*k).toFixed(2)]))
}
writeFileSync('src/assets/small.json','{\n'+Object.entries(small).map(([e,l])=>JSON.stringify(e)+':'+JSON.stringify(l)).join(',\n')+'\n}\n')
console.log(Object.keys(small).length+' emoji for flutes')
