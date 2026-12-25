// The drawing origin stays fixed as the pattern grows. Every point fits
// inside a 2.65 mm radius so rotating a mark never rescales one stage.
const tau=2*Math.PI
const point=(x,y)=>[+x.toFixed(4)||0,+y.toFixed(4)||0]
const sample=(n,at)=>Array.from({length:n},(_,i)=>at(i/n))
const circle=(r,n)=>sample(n,t=>point(r*Math.cos(tau*t),r*Math.sin(tau*t)))

function petal(slot){
  const a=slot*tau/5,c=Math.cos(a),s=Math.sin(a)
  return sample(24,t=>{
    // Taper toward the center, leaving the seed distinct from the petals.
    const v=Math.sin(tau*t)
    const x=.75*Math.cos(tau*t)*(1+.26*v), y=1.81+.82*v
    return point(c*x-s*y,s*x+c*y)
  })
}
// The artwork uses Y up. Start at twelve o'clock and walk clockwise.
const flower=[circle(.54,24),...[0,-1,-2,2,1].map(petal)]
export function bloomArt(mask){
  return flower.filter((_,i)=>i===0||(mask&(1<<(i-1))))
}

const radius=2.56
const half=Array.from({length:33},(_,i)=>{
  const a=Math.PI*(i/32-.5)
  return point(radius*Math.cos(a),radius*Math.sin(a))
})
// A parabolic terminator keeps the illuminated edge broad near the tips.
// Exclude the two poles, already present on the outer arc.
const crescent=half.concat(Array.from({length:23},(_,i)=>{
  const y=1-(i+1)/12
  return point(1.3*(1-y*y),radius*y)
}))
const mirror=path=>path.map(([x,y])=>point(-x,y)).reverse()
const phases=[crescent,half,circle(radius,64),mirror(half),mirror(crescent)]

function spark(cx,cy,rx,ry){
  // Four concave quadratic arcs with enough width for the small satellites.
  return sample(32,t=>{
    const quadrant=Math.floor(t*4),u=t*4-quadrant,v=1-u
    const bend=.54*u*v
    let x=v*v+bend,y=u*u+bend
    for(let i=0;i<quadrant;i++)[x,y]=[-y,x]
    return point(cx+rx*x,cy+ry*y)
  })
}
const stars=[spark(0,0,1.44,1.6),...[[1,1],[-1,-1],[-1,1],[1,-1]]
  .map(([x,y])=>spark(1.35*x,1.29*y,.92,.94))]
export function sparkArt(mask){
  return stars.filter((_,i)=>mask&(1<<i))
}

// Each growing pattern is a prefix of the final artwork. The SVG editor
// can assign a repeat mask per path without changing any coordinates.
export function patternArt(name,stage){
  if(!Number.isInteger(stage)||stage<1||stage>5)throw RangeError('Choose a pattern stage from 1 to 5.')
  if(name==='flower')return flower.slice(0,stage+1)
  if(name==='moon')return [phases[stage-1]]
  if(name==='star')return stars.slice(0,stage)
  throw RangeError('Unknown flute pattern.')
}
