import emoji from './assets/small.json' with {type:'json'}
// Single-line lettering for the flutes. Coordinates are stroke centers in mm,
// with y=0 on the baseline, y=3 on small letters and y=4 at cap height.
const O = [0.82,0, 0,0.84, 0,3.16, 0.82,4, 1.88,4, 2.7,3.16, 2.7,0.84, 1.88,0, 0.82,0]
// The round part of a, d, g and q, the one of b and p, and the arch of h and n.
const bowl = [2.3,2.4, 1.6,3, 0.7,3, 0,2.3, 0,0.7, 0.7,0, 1.6,0, 2.3,0.6]
const bowlRight = [0,2.4, 0.7,3, 1.6,3, 2.3,2.3, 2.3,0.7, 1.6,0, 0.7,0, 0,0.6]
const arch = [0,2.3, 0.7,3, 1.5,3, 2.2,2.3, 2.2,0]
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
  a:[bowl, [2.3,3, 2.3,0]],
  b:[[0,4, 0,0], bowlRight],
  c:[[2.15,2.6, 1.7,3, 0.7,3, 0,2.3, 0,0.7, 0.7,0, 1.7,0, 2.15,0.4]],
  d:[bowl, [2.3,4, 2.3,0]],
  e:[[0,1.5, 2.3,1.5, 2.3,2.3, 1.6,3, 0.7,3, 0,2.3, 0,0.7, 0.7,0, 2,0]],
  f:[[1.8,4, 1.25,4, 0.65,3.4, 0.65,0], [0,2.4, 1.7,2.4]],
  g:[bowl, [2.3,3, 2.3,-0.8, 1.65,-1.45, 0.4,-1.45]],
  h:[[0,4, 0,0], arch],
  i:[[0,2.7, 0,0], [0,4.2]],
  j:[[0.95,2.7, 0.95,-0.8, 0.3,-1.45, 0,-1.45], [0.95,4.2]],
  k:[[0,4, 0,0], [0,1.1, 2.1,3], [0.8,1.8, 2.25,0]],
  l:[[0,4, 0,0.6, 0.6,0, 0.9,0]],
  m:[[0,3, 0,0], [0,2.4, 0.6,3, 1.1,3, 1.7,2.4, 1.7,0], [1.7,2.4, 2.3,3, 2.8,3, 3.4,2.4, 3.4,0]],
  n:[[0,3, 0,0], arch],
  o:[[0.7,0, 0,0.7, 0,2.3, 0.7,3, 1.6,3, 2.3,2.3, 2.3,0.7, 1.6,0, 0.7,0]],
  p:[[0,3, 0,-1.45], bowlRight],
  q:[bowl, [2.3,3, 2.3,-1.45]],
  r:[[0,3, 0,0], [0,2.1, 0.9,3, 1.6,3]],
  s:[[2.05,2.65, 1.6,3, 0.6,3, 0,2.5, 0,2.05, 0.5,1.65, 1.65,1.35, 2.15,0.95, 2.15,0.5, 1.6,0, 0.5,0, 0,0.35]],
  t:[[0.65,4, 0.65,0.6, 1.25,0, 1.8,0], [0,3, 1.75,3]],
  u:[[0,3, 0,0.7, 0.7,0, 1.5,0, 2.2,0.7], [2.2,3, 2.2,0]],
  v:[[0,3, 1.15,0, 2.3,3]],
  w:[[0,3, 0.6,0, 1.6,1.9, 2.6,0, 3.2,3]],
  x:[[0,3, 2.2,0], [0,0, 2.2,3]],
  y:[[0,3, 1.2,0.1], [2.35,3, 0.65,-1.45]],
  z:[[0,3, 2.2,3, 0,0, 2.2,0]],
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

const cap=4.96, gap=.69, space=2

export const LETTERS=8
export const smallEmoji=Object.keys(emoji)
// Emoji that share a drawing with another one.
const alike=Object.entries({'♥':'❤🧡💛💚💙💜🖤🤍🤎🩷🩵🩶💖💗💓','💀':'☠','⭐':'🌟','☀':'🌞','✨':'💫','😀':'😃😄😁🙂😊','🐱':'🐈','🐻':'🧸','🎵':'🎶♪♫','✔':'✅☑✓',
  '🌙':'🌛🌜☾','💥':'🗯','🌸':'🌼💮','🍀':'☘','👁':'👀'}).flatMap(([to,from])=>Array.from(from,c=>[c,to]))
const same=new Map(alike)
export function cleanText(text,limit=LETTERS){
  return Array.from(text.normalize('NFD').replace(/[‘’]/g,"'").replace(/[–—]/g,'-'),c=>same.get(c)??c)
    .filter(c=>c===' '||Object.hasOwn(type,c)||Object.hasOwn(emoji,c)).slice(0,limit).join('')
}
export const missingEmoji=text=>Array.from(text).find(c=>/\p{Extended_Pictographic}|\p{RI}/u.test(c)&&!cleanText(c))

// A line with round ends, or a disk where both ends meet.
function stroke(ax,ay,bx=ax,by=ay){
  const angle=Math.atan2(by-ay,bx-ax)
  const end=(x,y,from)=>Array.from({length:9},(_,i)=>{
    const t=angle+from+i*Math.PI/8
    return [x+.48*Math.cos(t),y+.48*Math.sin(t)]
  })
  return [...end(bx,by,-Math.PI/2),...end(ax,ay,Math.PI/2)]
}
function glyph(c){
  if(c===' ')return null
  if(emoji[c])return {loops:emoji[c],width:2*Math.max(...emoji[c].flat().map(p=>Math.abs(p[0]))),line:.64}
  const xs=type[c].flatMap(line=>line.filter((_,i)=>i%2===0)),width=Math.max(0,...xs)+.96
  const at=(line,i)=>[line[i]+.48-width/2,line[i+1]-2]
  const loops=type[c].flatMap(line=>line.length===2?[stroke(...at(line,0))]:
    Array.from({length:line.length/2-1},(_,i)=>stroke(...at(line,2*i),...at(line,2*i+2))))
  return {loops,width,line:.96}
}
const measure=(run,size)=>run.reduce((n,g)=>n+(g?size(g)+(n&&gap):space),0)

// The flute runs along x. Turn each letter about its own center, then set
// the letters side by side in reading order.
function setLine(run,c,s,sx,sy){
  const loops=[],unit=Math.min(sx,sy)
  let width=0
  for(const g of run){
    if(!g){width+=space*unit;continue}
    const turned=g.loops.map(l=>l.map(([x,y])=>[c*x*sx+s*y*sy,c*y*sy-s*x*sx]))
    const xs=turned.flat().map(p=>p[0]),min=Math.min(...xs)
    if(width)width+=gap*unit
    for(const l of turned)loops.push(l.map(([x,y])=>[width+x-min,y]))
    width+=Math.max(...xs)-min
  }
  return {loops,width}
}
// The first word, a gap for the symbol, then the second word. Long words
// get narrower and can push the symbol along the flute.
export function caption(left,right,textScale,textTurn){
  const start=-14.45,end=28.8,before=4,after=3.94,room=end-start-before-after,size=textScale/100
  const runs=[left,right].map(t=>Array.from(t.trim(),glyph))
  const length=size=>runs.reduce((n,run)=>n+measure(run,size),0)||1
  const t=textTurn*Math.PI/180,c=Math.cos(t),s=Math.sin(t)
  const wide=Math.min(.83*size,room/length(g=>g.width)),tall=Math.min(size,room/length(()=>cap))
  const sx=wide*c*c+.83*size*s*s,sy=size*c*c+tall*s*s
  const [a,b]=runs.map(run=>setLine(run,c,s,sx,sy))
  const height=Math.max(0,...[...a.loops,...b.loops].flat().map(p=>Math.abs(p[1])))
  const fit=Math.min(1,room/(a.width+b.width||1),4/(height||1))
  const center=Math.max(start+before+a.width*fit,Math.min(1.67,end-after-b.width*fit))
  const put=(line,dx)=>line.loops.map(l=>l.map(([x,y])=>[center+dx+x*fit,y*fit]))
  return {center,left:put(a,-before-a.width*fit),right:put(b,after),thin:Math.min(.96,...runs.flat().map(g=>g?.line??1))*Math.min(sx,sy)*fit<.4}
}
