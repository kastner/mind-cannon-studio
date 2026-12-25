// Small helpers for loops of [x, y] points in mm, with y pointing up.
export const area=loop=>loop.reduce((sum,[x,y],i)=>{
  const [u,v]=loop[(i+1)%loop.length]
  return sum+(x*v-u*y)/2
},0)
export const pathData=loops=>loops.map(l=>'M'+l.map(([x,y])=>x+','+-y).join(' ')+'Z').join('')
export const iconSVG=nodes=>'<svg class="i" aria-hidden="true" viewBox="0 0 24 24">'+nodes.map(([tag,attrs])=>
  '<'+tag+' '+Object.entries(attrs).map(([k,v])=>k+'="'+v+'"').join(' ')+'/>').join('')+'</svg>'
