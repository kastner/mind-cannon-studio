// Compact single-line lettering. Coordinates are stroke centers in mm, with
// y=0 on the baseline and y=4 at cap height. MIND CANNON follows the original
// hand-drawn inscription so the printed design is also the default template.
const O = [0.82,0, 0,0.84, 0,3.16, 0.82,4, 1.88,4, 2.7,3.16, 2.7,0.84, 1.88,0, 0.82,0]
const type = {
  A:[[0,0, 1.4,4, 2.8,0], [0.46,1.18, 2.35,1.18]],
  B:[[0,0, 0,4, 1.9,4, 2.55,3.4, 2.55,2.6, 1.9,2, 0,2], [1.9,2, 2.7,1.4, 2.7,0.65, 2,0, 0,0]],
  C:[[2.41,3.56, 1.95,4, 0.78,4, 0,3.14, 0,0.85, 0.78,0, 2,0, 2.41,0.46]],
  D:[[0,0, 0,4, 1.64,4, 2.7,3, 2.7,1, 1.64,0, 0,0]],
  E:[[2.5,4, 0,4, 0,0, 2.5,0], [0,2, 2,2]],
  F:[[2.5,4, 0,4, 0,0], [0,2, 2,2]],
  G:[[2.56,3.5, 2,4, 0.8,4, 0,3.1, 0,0.9, 0.8,0, 2.7,0, 2.7,1.85, 1.55,1.85]],
  H:[[0,0, 0,4], [0,2, 2.64,2], [2.64,0, 2.64,4]],
  I:[[0,0, 0,4]],
  J:[[2.35,4, 2.35,0.8, 1.55,0, 0.72,0, 0,0.75]],
  K:[[0,0, 0,4], [0,1.60, 2.56,4], [0.96,2.5, 2.7,0]],
  L:[[0,4, 0,0, 2.3,0]],
  M:[[0,0, 0,4, 1.54,1.98, 3.08,4, 3.08,0]],
  N:[[0,0, 0,4, 2.76,0, 2.76,4]],
  O:[O],
  P:[[0,0, 0,4, 1.95,4, 2.6,3.4, 2.6,2.45, 1.95,1.8, 0,1.8]],
  Q:[O, [1.67,1.15, 2.94,-0.1]],
  R:[[0,0, 0,4, 1.95,4, 2.6,3.4, 2.6,2.55, 1.95,1.95, 0,1.95], [1.28,1.95, 2.76,0]],
  S:[[2.5,3.64, 1.98,4, 0.74,4, 0,3.35, 0,2.68, 0.68,2.15, 1.94,1.91, 2.58,1.38, 2.58,0.65, 1.95,0, 0.64,0, 0,0.41]],
  T:[[0,4, 2.7,4], [1.35,4, 1.35,0]],
  U:[[0,4, 0,0.86, 0.8,0, 1.88,0, 2.68,0.86, 2.68,4]],
  V:[[0,4, 1.45,0, 2.9,4]],
  W:[[0,4, 0.48,0, 1.65,1.93, 2.82,0, 3.3,4]],
  X:[[0,4, 2.76,0], [0,0, 2.76,4]],
  Y:[[0,4, 1.4,2, 2.8,4], [1.4,2, 1.4,0]],
  Z:[[0,4, 2.68,4, 0,0, 2.68,0]],
  0:[O, [0.18,0.65, 2.52,3.35]],
  1:[[0,3.12, 1.2,4, 1.2,0], [0.12,0, 2.26,0]],
  2:[[0,3.35, 0.67,4, 1.94,4, 2.55,3.4, 2.55,2.75, 0,0.42, 0,0, 2.64,0]],
  3:[[0,3.65, 0.56,4, 1.95,4, 2.6,3.36, 2.6,2.63, 1.92,2, 1.04,2], [1.92,2, 2.6,1.38, 2.6,0.65, 1.94,0, 0.55,0, 0,0.38]],
  4:[[2.12,0, 2.12,4, 0,1.45, 2.85,1.45]],
  5:[[2.46,4, 0,4, 0,2.08, 1.96,2.08, 2.61,1.46, 2.61,0.67, 1.94,0, 0.55,0, 0,0.38]],
  6:[[2.35,3.77, 1.93,4, 0.84,4, 0,3.03, 0,0.72, 0.74,0, 1.96,0, 2.62,0.66, 2.62,1.4, 1.96,2.07, 0.74,2.07, 0,1.4]],
  7:[[0,4, 2.72,4, 0.64,0]],
  8:[[0.72,2, 0,2.62, 0,3.36, 0.72,4, 1.88,4, 2.6,3.36, 2.6,2.62, 1.88,2, 0.72,2, 0,1.38, 0,0.64, 0.72,0, 1.88,0, 2.6,0.64, 2.6,1.38, 1.88,2]],
  9:[[0.27,0.23, 0.69,0, 1.78,0, 2.62,0.97, 2.62,3.28, 1.88,4, 0.66,4, 0,3.34, 0,2.6, 0.66,1.93, 1.88,1.93, 2.62,2.6]],
  '.':[[0,0]],
  ',':[[0.45,0.35, 0,-0.55]],
  '-':[[0,2, 2.06,2]],
  '+':[[0,2, 2.58,2], [1.29,3.29, 1.29,0.71]],
  '!':[[0,4, 0,1.54], [0,0]],
  '?':[[0,3.32, 0.68,4, 1.91,4, 2.5,3.42, 2.5,2.8, 1.35,1.96, 1.35,1.53], [1.35,0]],
  '&':[[3.05,1.74, 1.51,0, 0.64,0, 0,0.65, 0,1.35, 2.21,3, 2.21,3.44, 1.7,4, 0.79,4, 0.25,3.44, 0.25,2.95, 3.05,0]],
  '/':[[0,0, 2.27,4]],
  "'":[[0.31,4, 0,3.07]],
  '#':[[0,1.17, 3.48,1.17], [0.2,2.83, 3.68,2.83], [1.34,4, 0.7,0], [2.98,4, 2.34,0]],
  '♥':[[1.9,0, 0,2.34, 0,3.31, 0.68,4, 1.28,4, 1.9,3.19, 2.52,4, 3.12,4, 3.8,3.31, 3.8,2.34, 1.9,0]],
}

export function cleanText(text) {
  return text.normalize('NFD').toUpperCase().replace(/[‘’]/g,"'").replace(/[–—]/g,'-').replace(/❤/g,'♥')
    .split('').filter(c=>c===' ' || Object.hasOwn(type,c)).slice(0,8).join('')
}

// A segment with rounded ends, or just a disk for a punctuation point.
// The positive-fill union joins all the strokes without filling counters.
function stroke(ax,ay,bx=ax,by=ay) {
  const angle=Math.atan2(by-ay,bx-ax)
  const points=[]
  for(let i=0;i<=8;i++){
    const t=angle+i*Math.PI/8-Math.PI/2
    const dx=.48*Math.cos(t),dy=.48*Math.sin(t)
    points.push([bx+dx,by+dy])
  }
  for(let i=0;i<=8;i++){
    const t=angle+i*Math.PI/8+Math.PI/2
    points.push([ax+.48*Math.cos(t),ay+.48*Math.sin(t)])
  }
  return points
}

function word(text) {
  let x=0
  const loops=[]
  for(const c of text.trim()) {
    if(c===' '){x+=2;continue}
    let width=0
    for(const line of type[c]){
      const px=i=>x+.48+line[i], py=i=>line[i+1]-2
      if(line.length===2) loops.push(stroke(px(0),py(0)))
      for(let i=0;i<line.length;i+=2) {
        width=Math.max(width,line[i])
        if(i)loops.push(stroke(px(i-2),py(i-2),px(i),py(i)))
      }
    }
    x+=width+.96+.69
  }
  return {loops,width:Math.max(0,x-.69)}
}

// The long axis of the flute is x. In letter mode turn each glyph about
// its own center and space the resulting ink bounds, keeping the original
// reading order. In word mode each side turns as a single inscription.
function turnSide(units,c,s,sx,sy) {
  const loops=[]
  const spacing=Math.min(sx,sy)
  let width=0
  for(const glyph of units){
    if(!glyph){width+=2*spacing;continue}
    let min=Infinity,max=-Infinity
    const rotated=glyph.loops.map(loop=>loop.map(([x,y])=>{
      const u=(x-glyph.width/2)*sx, v=y*sy
      const along=c*u+s*v
      min=Math.min(min,along)
      max=Math.max(max,along)
      return [along,c*v-s*u]
    }))
    if(width)width+=.69*spacing
    for(const loop of rotated)loops.push(loop.map(([x,y])=>[width+(x-min),y]))
    width+=max-min
  }
  return {loops,width}
}

export function caption(left,right,{textScale=100,textTurn=0,textMode='letters'}={}) {
  // Constant-depth flute runs from Z=0 to Z=45.7. Keep both ends clear
  // and shift the center mark along the flute for a long first word.
  const start=-14.45, end=28.8, before=4.82*.83, after=4.75*.83
  const available=end-start-before-after, size=textScale/100
  const words=[left,right].map(t=>cleanText(t).trim())
  let sides=words.map(word)
  const horizontal=Math.min(.83*size,available/(sides[0].width+sides[1].width||1))
  let sx=horizontal,sy=size
  if(textTurn){
    const angle=textTurn*Math.PI/180, c=Math.cos(angle),s=Math.sin(angle)
    const runs=words.map((text,i)=>{
      if(!text)return []
      if(textMode==='words')return [sides[i]]
      return Array.from(text,ch=>ch===' '?null:word(ch))
    })
    // Condense along the length first. At a quarter turn this means
    // fitting the cap heights, leaving the letter widths adjustable.
    let capLength=0
    for(const run of runs)for(const [i,glyph] of run.entries()){
      if(!glyph){capLength+=2;continue}
      capLength+=4.96+(i ? .69 : 0)
    }
    const vertical=Math.min(size,available/(capLength||1))
    sx=horizontal*c*c+.83*size*s*s
    sy=size*c*c+vertical*s*s
    sides=runs.map(run=>turnSide(run,c,s,sx,sy))
  }
  // Limit both dimensions together after rotation so diagonal strokes
  // retain their angle. The unturned template keeps its original layout.
  const [a,b]=sides
  let halfHeight=0
  for(const side of sides)for(const loop of side.loops)for(const [,y] of loop)
    halfHeight=Math.max(halfHeight,Math.abs(y))
  const x=textTurn?1:sx,y=textTurn?1:sy
  const fit=Math.min(1,available/((a.width+b.width)*x||1),4/(halfHeight*y||1))
  const scale=x*fit
  const center=Math.max(start+before+a.width*scale, Math.min(1.67,end-after-b.width*scale))
  const position=(glyphs,dx)=>glyphs.loops.map(loop=>loop.map(([u,v])=>[center+dx+u*scale,v*y*fit]))
  return {center,sides:[position(a,-before-a.width*scale),position(b,after)],
    thin:.96*Math.min(sx,sy)*fit<.4,limited:fit<.999}
}

// Warp horizontal strips into the concave flute above chamber 1. The
// reversed extrusion axis keeps triangle winding positive as x becomes -z.
function bend(mod,keep,loops,inner,outer,custom=false) {
  if(!loops.length)return null
  const {CrossSection:CS,Manifold:M}=mod
  const section=keep(keep(new CS(loops)).simplify(.016))
  // An intentional empty selection is handled before bending. A drawn
  // silhouette that vanishes during clipping should be reported to the user.
  if(custom&&(section.isEmpty()||section.area()<.1||keep(section.offset(-.06)).isEmpty()))
    throw Error('The flute SVG is too fine or has no filled area. Try a bolder shape.')
  const step=.4375, {min,max}=section.bounds(), pieces=[]
  for(let i=Math.floor(min[1]/step);i<Math.ceil(max[1]/step);i++){
    const band=keep(keep(CS.square([48,step])).translate([-16,i*step]))
    const slice=keep(section.intersect(band))
    if(slice.isEmpty())continue
    const raw=keep(slice.extrude(outer-inner))
    pieces.push(keep(raw.warpBatch(v=>{
      for(let k=0;k<v.length;k+=3){
        const angle=v[k+1]/7,r=outer-v[k+2],z=31.05-v[k]
        v[k]=32-r*Math.cos(angle)
        v[k+1]=r*Math.sin(angle)
        v[k+2]=z
      }
    })))
  }
  const solid=keep(keep(M.union(pieces)).rotate([0,0,36]))
  if(custom&&(solid.status()!=='NoError'||solid.isEmpty()||!(solid.volume()>0)))
    throw Error('Could not wrap the flute SVG. Try a simpler filled shape.')
  return solid
}

// Extraction order is arbitrary. The heel is the lowest contour, then
// toe bits run left to right in both the curved and the enlarged side paw.
export function orderedPaw(contours) {
  const byAxis=i=>loop=>Math.min(...loop.map(point=>point[i]))
  const x=byAxis(0),y=byAxis(1)
  const [pad,...digits]=[...contours].sort((a,b)=>y(a)-y(b))
  return [pad,...digits.sort((a,b)=>x(a)-x(b))]
}

// Optional cache lives for one geometry build, alongside the objects in keep.
// Bit 0 is the leftmost toe when the inscription is upright.
export function fluteSolids(mod,keep,art,{
  left='',right='',leftInk=-1,rightInk=-1,textScale=100,textTurn=0,textMode='letters',
  paw=false,toes=31,engrave=true,mark=null,recess=[]
},cache=new Map()) {
  function once(key,make){
    if(!cache.has(key))cache.set(key,make())
    return cache.get(key)
  }
  // Both words determine the layout. Keep their materials independent and
  // reuse a bent word across chambers even when its palette slot changes.
  const key='text:'+left+'|'+right+'|'+[textScale,textTurn,textMode]
  const {center,sides}=once(key,()=>caption(left,right,{textScale,textTurn,textMode}))
  const slots=[leftInk,rightInk], engraved=slots.map(slot=>slot===-1)
  const letters=once(key+':cut:'+engraved,()=>
    bend(mod,keep,sides.filter((_,i)=>engraved[i]).flat(),6.82,7.39))
  const inlays=[]
  sides.forEach((loops,i)=>{
    if(loops.length&&!engraved[i])
      inlays.push([slots[i],once(key+':fill:'+i,()=>bend(mod,keep,loops,6.84,8.22))])
  })
  function finish(ink=null,shadow=null){
    const cuts=letters&&shadow?keep(letters.add(shadow)):letters||shadow
    return inlays.length?{cuts,ink,inlays}:{cuts,ink}
  }
  if(!paw)return finish()
  // null keeps the original paw. An empty array hides every SVG path on
  // this chamber. The model fits all paths before applying repeat masks.
  if(mark!==null){
    if(!Array.isArray(mark)||!mark.every(path=>Array.isArray(path)&&path.length>=3&&
      path.every(p=>Array.isArray(p)&&p.length===2&&p.every(Number.isFinite)&&
        Math.abs(p[0])<=3.1501&&Math.abs(p[1])<=2.6501)))
      throw Error('Invalid flute SVG. Keep the drawing within the lettering gap.')
    const place=path=>path.map(([x,y])=>[center+x,y])
    const ink=mark.length?once('mark:'+center+':'+JSON.stringify(mark),()=>
      bend(mod,keep,mark.map(place),6.84,8.22,true)):null
    const shadow=recess.length?once('etch:'+center+':'+JSON.stringify(recess),()=>
      bend(mod,keep,recess.map(place),6.82,7.39)):null
    return finish(ink,shadow)
  }
  const {ink,empty}=once('paw:'+center+':'+toes+':'+engrave,()=>{
    const [pad,...digits]=orderedPaw(art.paw)
    const place=loop=>loop.map(([x,y])=>[center+x*.82,y])
    const filled=[place(pad)], blank=[]
    digits.forEach((loop,i)=>((toes & (1<<i)) ? filled : blank).push(place(loop)))
    return {ink:bend(mod,keep,filled,6.84,8.22),empty:engrave?bend(mod,keep,blank,6.82,7.39):null}
  })
  return finish(ink,empty)
}
