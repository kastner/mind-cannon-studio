// The printed sample already contains one layout of each size. Keep those
// five stencils for the lifetime of the engine and rotate whole layouts so
// spacing, outlines and the flush rear face stay exactly as in the source.
export function rearMarks({Manifold},dots){
  const groups=Array.from({length:5},()=>[])
  const parts=dots.decompose()
  let layouts
  try{
    for(const part of parts){
      const {min,max}=part.boundingBox()
      const angle=Math.atan2(min[1]+max[1],min[0]+max[0])
      const sector=Math.round(angle*5/(2*Math.PI))
      groups[(sector+5)%5].push(part)
    }
    if(groups.some((g,i)=>g.length!==i+1))throw Error('Invalid rear pip layouts.')
    layouts=groups.map(g=>Manifold.union(g))
  }finally{
    for(const part of parts)part.delete()
  }
  return (counts,keep)=>{
    if(!Array.isArray(counts)||counts.length!==5||!Array.from(counts).every(n=>Number.isInteger(n)&&n>=0&&n<=5))
      throw Error('Choose 0–5 rear dots for each of the five chambers.')
    if(counts.every((n,i)=>n===i+1))return dots
    const placed=[]
    counts.forEach((n,i)=>{
      if(n)placed.push(keep(layouts[n-1].rotate([0,0,72*(i-(n-1))])))
    })
    if(!placed.length)return null
    return placed.length===1?placed[0]:keep(Manifold.union(placed))
  }
}
