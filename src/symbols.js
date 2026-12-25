// Flute symbols. Each one is a base shape plus five parts that can be lit
// one by one, except the moon, which shows one of five phases. Everything
// fits a 2.65 mm radius, so lighting a part never moves or resizes the rest.
import art from './assets/art.json' with {type:'json'}

const tau=2*Math.PI
const point=(x,y)=>[+x.toFixed(4)||0,+y.toFixed(4)||0]
const sample=(n,at)=>Array.from({length:n},(_,i)=>at(i/n))
const circle=(r,n)=>sample(n,t=>point(r*Math.cos(tau*t),r*Math.sin(tau*t)))

// Petal 0 is at twelve o'clock and the rest follow clockwise.
const petal=slot=>sample(24,t=>{
  const a=-slot*tau/5,c=Math.cos(a),s=Math.sin(a),v=Math.sin(tau*t)
  const x=.75*Math.cos(tau*t)*(1+.26*v),y=1.81+.82*v
  return point(c*x-s*y,s*x+c*y)
})

// Four concave arcs with enough width at the tips to print.
const spark=(cx,cy,rx,ry)=>sample(32,t=>{
  const quadrant=Math.floor(t*4),u=t*4-quadrant,v=1-u,bend=.54*u*v
  let x=v*v+bend,y=u*u+bend
  for(let i=0;i<quadrant;i++)[x,y]=[-y,x]
  return point(cx+rx*x,cy+ry*y)
})

// A pointed leaf from its base outward, at an angle in degrees.
const leaf=(x,y,angle,length=2.05)=>sample(20,t=>{
  const a=angle*Math.PI/180,c=Math.cos(a),s=Math.sin(a),side=t<.5?-1:1
  const u=1-Math.abs(1-2*t),v=side*.54*Math.sin(Math.PI*u**.8)
  return point(x+c*length*u-s*v,y+s*length*u+c*v)
})

const r=2.56
const half=Array.from({length:33},(_,i)=>{
  const a=Math.PI*(i/32-.5)
  return point(r*Math.cos(a),r*Math.sin(a))
})
const crescent=half.concat(Array.from({length:23},(_,i)=>{
  const y=1-(i+1)/12
  return point(1.3*(1-y*y),r*y)
}))
const mirror=path=>path.map(([x,y])=>point(-x,y)).reverse()

export const symbols={
  // Toes run left to right. The count starts with the middle toe.
  paw:{label:'Paw',part:'toe',base:art.toes.slice(0,1),parts:art.toes.slice(1),steps:[4,10,14,27,31]},
  flower:{label:'Bloom',part:'petal',base:[circle(.54,24)],parts:[0,1,2,3,4].map(petal)},
  moon:{label:'Moon',part:'phase',base:[],phases:[crescent,half,circle(r,64),mirror(half),mirror(crescent)],
    names:['Crescent','First quarter','Full moon','Last quarter','Last crescent']},
  star:{label:'Spark',part:'spark',base:[],
    parts:[[0,0,1.44,1.6],[1.35,1.29,.92,.94],[-1.35,-1.29,.92,.94],[-1.35,1.29,.92,.94],[1.35,-1.29,.92,.94]].map(v=>spark(...v))},
  // Leaves are lit from the bottom up, so the sprig grows.
  sprig:{label:'Sprig',part:'leaflet',base:[[[-.3,-2.6],[.3,-2.6],[.23,.2],[0,.45],[-.23,.2]]],
    parts:[[-.56,-1.6,148],[.56,-1.6,32],[-.55,-.1,134],[.55,-.1,46],[0,.82,90,1.83]].map(v=>leaf(...v))},
}
export const countBits=n=>n.toString(2).replaceAll('0','').length

// lit is a five-bit mask, -1 to count up by chamber, or -2 to count down.
export function litMask(symbol,lit,index){
  if(lit>=0)return lit
  const n=lit===-1?index+1:5-index
  return symbols[symbol]?.steps?.[n-1]??(1<<n)-1
}
// Split a symbol into the shapes to color and the shapes to engrave.
export function symbolShapes(symbol,mask){
  const {base,parts,phases}=symbols[symbol]
  if(phases){
    const n=countBits(mask)
    return {on:n?[phases[n-1]]:[],off:n===3?[]:[phases[2]]}
  }
  return {on:[...base,...parts.filter((_,i)=>mask&1<<i)],off:parts.filter((_,i)=>!(mask&1<<i))}
}
export const fullSymbol=symbol=>symbolShapes(symbol,symbols[symbol].phases?7:31).on
