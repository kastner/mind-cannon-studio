// Motifs that come in several versions, so each chamber can have its own. A
// version is a motif of its own, named after its family: moon-1, moon-2 and so
// on. Saved designs use these names, so add new versions at the end.
import art from './assets/art.json' with {type:'json'}
import {symbols} from './symbols.js'

const tau=2*Math.PI
const point=(x,y)=>[+x.toFixed(4)||0,+y.toFixed(4)||0]
const circle=(cx,cy,r,n)=>Array.from({length:n},(_,i)=>point(cx+r*Math.cos(tau*i/n),cy+r*Math.sin(tau*i/n)))
const hole=loop=>[...loop].reverse()
const mirror=loops=>loops.map(l=>hole(l.map(([x,y])=>point(-x,y))))
const grow=(loops,k)=>loops.map(l=>l.map(([x,y])=>point(k*x,k*y)))
// A shape as an outline: a smaller copy is cut out of its middle.
function outline(loop,k){
  const n=loop.length,cx=loop.reduce((s,p)=>s+p[0],0)/n,cy=loop.reduce((s,p)=>s+p[1],0)/n
  return [loop,hole(loop.map(([x,y])=>point(cx+k*(x-cx),cy+k*(y-cy))))]
}

// The moon: a thin ring, the lit side, and the craters that fit on it.
const R=8.7,craters=[[3.5,-2.7,1.75],[-3.1,2.9,1.8],[-2.6,-3.7,1.35],[2.6,3.9,1.2],[6.3,1.2,.8],[.1,.3,.85],[-6.2,-.9,.8],[.5,-6.3,.7],[-.6,6.5,.65]]
function moon(edge){
  const side=Array.from({length:49},(_,i)=>{const a=Math.PI*(i/48-.5);return point(R*Math.cos(a),R*Math.sin(a))})
  const inner=Array.from({length:47},(_,i)=>{const a=Math.PI*(.5-(i+1)/48);return point(edge*R*Math.cos(a),R*Math.sin(a))})
  const fits=([x,y,r])=>Math.hypot(x,y)+r<R-.6&&x-r>edge*Math.sqrt(R*R-y*y)+.6
  return [circle(0,0,R,96),hole(circle(0,0,R-1,96)),[...side,...inner],...craters.filter(fits).map(c=>hole(circle(...c,28)))]
}
const [crescent,quarter,gibbous]=[.42,0,-.42].map(moon),newMoon=[circle(0,0,R,96),hole(circle(0,0,R-1,96))]
const full=[circle(0,0,R,96),...craters.map(c=>hole(circle(...c,28)))]

const petals=grow(symbols.flower.parts,3.35)
// The small sparks move out a little, to keep a printable gap to the big one.
const sparks=grow(symbols.star.parts,3.75).map(l=>{
  const [x,y]=[0,1].map(axis=>Math.sign(Math.round(l.reduce((s,p)=>s+p[axis],0)/l.length))*.5)
  return l.map(p=>point(p[0]+x,p[1]+y))
})
const counted=(shapes,order,k)=>[1,2,3,4,5].map(n=>shapes.flatMap((s,i)=>order.indexOf(i)<n?[s]:outline(s,k)))

// The sun of the Peaks drawing, on its way across the sky.
const scenery=art.peaks.slice(0,-1),sun=[[-5.4,2.3],[-3.9,4.6],[.2,5.9],[3.7,4.5],[5.4,2]]

// order is how the versions are offered. The first five fill the chambers.
export const families={
  moon:{names:['Crescent','First quarter','Full moon','Last quarter','Last crescent','New moon','Gibbous','Waning gibbous'],order:[6,1,2,7,3,8,4,5],
    drawings:[crescent,quarter,full,mirror(quarter),mirror(crescent),newMoon,gibbous,mirror(gibbous)]},
  flower:{names:['1 petal','2 petals','3 petals','4 petals','5 petals'],drawings:counted(petals,[0,1,2,3,4],.6).map(d=>[circle(0,0,1.8,32),...d])},
  paw:{names:['1 toe','2 toes','3 toes','4 toes','5 toes'],drawings:counted(art.paw.slice(1),[2,1,3,0,4],.5).map(d=>[art.paw[0],...d])},
  star:{names:['1 spark','2 sparks','3 sparks','4 sparks','5 sparks'],drawings:[1,2,3,4,5].map(n=>sparks.slice(0,n))},
  peaks:{names:['Sunrise','Morning','Noon','Afternoon','Sunset'],drawings:sun.map(([x,y])=>[...scenery,circle(x,y,1.35,32)])},
}
for(const f of Object.values(families))f.order??=[1,2,3,4,5]
export const versions=Object.fromEntries(Object.entries(families).flatMap(([family,{drawings}])=>drawings.map((loops,i)=>[family+'-'+(i+1),loops])))
export const familyOf=kind=>Object.hasOwn(versions,kind)?kind.slice(0,-2):kind
