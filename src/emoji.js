// Emoji as drawings. tools/emoji.mjs makes them from the Noto Emoji font.
import {inflateSync,strFromU8} from 'fflate'
import packed from './assets/emoji.json' with {type:'json'}

// One spelling for each emoji: no style mark and no skin tone.
export const plain=text=>text.replace(/[\uFE0E\uFE0F]|[\u{1F3FB}-\u{1F3FF}]/gu,'')

let found
function read(){
  if(found)return found
  const unpack=text=>inflateSync(Uint8Array.from(atob(text),c=>c.charCodeAt(0)))
  const bytes=unpack(packed.drawings)
  let at=0
  const number=()=>{let n=0,shift=0,b;do{b=bytes[at++];n|=(b&127)<<shift;shift+=7}while(b>127);return n}
  const signed=()=>{const n=number();return n&1?-(n+1)/2:n/2}
  const names=new Map(),starts=new Map()
  for(const line of strFromU8(unpack(packed.names)).split('\n')){
    const [emoji]=line.split(' ',1),size=number()
    names.set(emoji,line.slice(emoji.length+1))
    starts.set(emoji,at)
    at+=size
  }
  const drawings=new Map()
  function draw(emoji){
    if(!starts.has(emoji))return null
    if(!drawings.has(emoji)){
      at=starts.get(emoji)
      drawings.set(emoji,Array.from({length:number()},()=>{
        const count=number(),bits=Array.from({length:Math.ceil(count/8)},()=>bytes[at++])
        const curved=Array.from({length:count},(_,i)=>bits[i>>3]>>(i&7)&1),points=1+count+curved.reduce((a,b)=>a+b,0)
        const [xs,ys]=[0,1].map(()=>{let v=0;return Array.from({length:points},()=>(v+=signed())/25)})
        const loop=[[xs[0],ys[0]]]
        let i=1
        for(const curve of curved){
          const [px,py]=[xs[i-1],ys[i-1]]
          if(curve){
            const [cx,cy,x,y]=[xs[i],ys[i],xs[i+1],ys[i+1]]
            // As many pieces as it takes to stay within .02 mm of the curve.
            const n=Math.ceil(Math.sqrt(Math.hypot(px-2*cx+x,py-2*cy+y)/4/.02))||1
            for(let k=1;k<=n;k++){const t=k/n,u=1-t;loop.push([u*u*px+2*u*t*cx+t*t*x,u*u*py+2*u*t*cy+t*t*y].map(v=>+v.toFixed(3)||0))}
            i+=2
          }else loop.push([xs[i],ys[i++]])
        }
        const [a,b]=[loop[0],loop.at(-1)]
        if(a[0]===b[0]&&a[1]===b[1])loop.pop()
        return loop.reverse()
      }).filter(l=>l.length>2))
    }
    return drawings.get(emoji)
  }
  return found={names,draw}
}
export const drawEmoji=emoji=>read().draw(emoji)
export const emojiName=emoji=>read().names.get(emoji)
// The first emoji in the text that has a drawing.
export function emojiIn(text){
  for(const {segment} of new Intl.Segmenter().segment(text)){
    const emoji=plain(segment)
    if(/\P{ASCII}/u.test(emoji)&&emojiName(emoji))return emoji
  }
  return null
}
// Names that start with the word come first.
export function searchEmoji(text,limit){
  const word=text.trim().toLowerCase(),first=[],later=[]
  if(word.length<2)return []
  for(const [emoji,name] of read().names){
    const at=name.toLowerCase().indexOf(word)
    if(at===0||name[at-1]===' ')(at?later:first).push(emoji)
  }
  return [...first,...later].slice(0,limit)
}
