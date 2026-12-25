// Builds the cylinder: one solid per filament, in print coordinates (mm, back
// face at z=0). core.bin is the SR410 body at 62.1 mm with solid chambers and a
// flat back. Its side walls run straight from z=5 to z=45.7, so a longer body
// only needs its front moved.
import {validate,chambers,place} from './model.js'
import {caption} from './lettering.js'

const STOCK=62.1, ORBIT=18, MOUTH=15, TAPER=1.2, SEGMENTS=180
// Rear dots sit between the hub and the bores: mm from the axis, then sideways.
const four=[[5.1,-1.55],[5.1,1.55],[6.9,-1.55],[6.9,1.55]]
const dotLayouts=[[],[[6,0]],[[6,-1.13],[6,1.13]],[[6,-2.1],[6,0],[6,2.1]],four,[...four,[6,0]]]

export function createEngine({CrossSection,Manifold,Mesh},buffer){
  const [points,faces]=new Uint32Array(buffer,0,2)
  const vertices=new Float32Array(buffer,8,points*3),triVerts=new Uint32Array(buffer,8+12*points,faces*3)
  // Solids that the next build is likely to need again.
  let kept=new Map()

  return function build(data){
    const d=validate(data),L=d.lengthMm,temporary=[],used=new Map()
    const own=solid=>{temporary.push(solid);return solid}
    function reuse(key,make){
      if(!used.has(key))used.set(key,kept.get(key)??make())
      return used.get(key)
    }
    const around=(solid,i)=>i?own(solid.rotate([0,0,72*i])):solid

    const printable=flat=>!flat.isEmpty()&&flat.area()>.1&&!own(flat.offset(-.06)).isEmpty()
    function draw(loops,label){
      const flat=own(own(new CrossSection(loops)).simplify(.004))
      if(!printable(flat))throw Error('The '+label+' is too fine to print. Try a bolder shape.')
      return flat
    }
    // Bend a flat drawing onto a cylinder, x running from front to back.
    // Narrow strips keep the flat triangles within 0.005 mm of the curve.
    function wrap(flat,{radius,strip,depth,at}){
      const {min,max}=flat.bounds(),strips=[]
      for(let i=Math.floor(min[1]/strip);i<max[1]/strip;i++){
        const part=own(flat.intersect(own(own(CrossSection.square([60,strip])).translate([-30,i*strip]))))
        if(!part.isEmpty())strips.push(own(own(part.extrude(depth)).warpBatch(v=>{
          for(let k=0;k<v.length;k+=3){
            const [r,x]=at(v[k+2]),t=v[k+1]/radius
            v[k+2]=L/2-v[k]
            v[k]=x+r*Math.cos(t)
            v[k+1]=Math.abs(r)*Math.sin(t)
          }
        })))
      }
      return Manifold.union(strips)
    }
    // The outside is a 30 mm radius. Each flute is a 7 mm hollow around a
    // point 32 mm from the center. Both return [radius, center] at a depth.
    const outside=(from,to)=>({radius:30,strip:1,depth:to-from,at:h=>[from+h,0]})
    const flute=(from,to)=>({radius:7,strip:.4375,depth:to-from,at:h=>[h-to,32]})
    const cut=flute(6.82,7.39),raised=flute(6.84,8.22)
    const inFlute=(loops,shape,label)=>reuse(JSON.stringify([label,shape.depth,L,loops]),()=>
      own(wrap(draw(loops,label),shape)).rotate([0,0,36]))

    try{
      const cuts=[],inks=d.colors.map(()=>[])
      for(const [i,a] of chambers(d).entries()){
        const motif=place(a,'motif').on,frame=place(a,'frame').on
        if(motif.length)inks[a.motifInk].push(around(reuse(JSON.stringify(['motif',L,motif]),()=>
          wrap(draw(motif,'motif'),outside(28.8,30.28))),i))
        if(frame.length){
          // Leave a gap around the motif so the two never touch. A large
          // motif can cover the whole frame.
          const solid=reuse(JSON.stringify(['frame',L,frame,motif]),()=>{
            const gap=own(own(new CrossSection(motif)).offset(.26,'Round',2,12))
            const rest=own(draw(frame,'frame').subtract(gap))
            return printable(rest)?wrap(rest,outside(29.08,30.38)):Manifold.union([])
          })
          inks[a.frameInk].push(around(solid,i))
        }
        const words=caption(a.left,a.right,a.textScale,a.textTurn)
        for(const side of ['left','right'])if(words[side].length){
          const ink=a[side+'Ink'],solid=inFlute(words[side],ink<0?cut:raised,'text')
          ;(ink<0?cuts:inks[ink]).push(around(solid,i))
        }
        const {on,off}=place(a,'symbol'),shift=loops=>loops.map(l=>l.map(([x,y])=>[x+words.center,y]))
        if(on.length)inks[a.symbolInk].push(around(inFlute(shift(on),raised,'symbol'),i))
        if(off.length)cuts.push(around(inFlute(shift(off),cut,'symbol'),i))
        for(const [out,side] of dotLayouts[a.dots])
          inks[a.dotsInk].push(around(own(own(Manifold.cylinder(.52,.65,.65,32)).translate([out,side,0])),i))
      }
      const body=reuse('body '+L+' '+d.boreMm,()=>{
        const moved=vertices.slice(),r=d.boreMm/2
        for(let i=2;i<moved.length;i+=3)if(moved[i]>30)moved[i]+=L-STOCK
        const solid=own(new Manifold(new Mesh({numProp:3,vertProperties:moved,triVerts})))
        const bore=own(own(Manifold.cylinder(L+2,r,r,SEGMENTS)).translate([ORBIT,0,-1]))
        const taper=own(own(Manifold.cylinder(TAPER,MOUTH/2,r,SEGMENTS)).translate([ORBIT,0,0]))
        const one=own(bore.add(taper))
        return solid.subtract(own(Manifold.union([0,1,2,3,4].map(i=>around(one,i)))))
      })
      // The first filament is the body and everything in its color. The
      // others are cut out of it, so no two filaments share a space.
      const solids=inks.map(list=>own(Manifold.union(list))),others=own(Manifold.union(solids.slice(1)))
      const inked=solids.slice(1).reduce((sum,s)=>sum+s.volume(),0)
      solids[0]=own(own(own(body.subtract(own(Manifold.union(cuts)))).add(solids[0])).subtract(others))
      if(solids.some(s=>s.status()!=='NoError')||solids[0].decompose().map(own).length!==1||Math.abs(others.volume()-inked)>.002)
        throw Error('This artwork doesn’t hold together on the cylinder. Try another size or position.')
      const parts=[],volume=solids.reduce((sum,s)=>sum+s.volume(),0)
      solids.forEach((solid,ink)=>{
        if(solid.isEmpty())return
        const mesh=solid.getMesh()
        parts.push({ink,color:d.colors[ink],vertices:mesh.vertProperties,indices:mesh.triVerts})
      })
      return {parts,volume}
    }finally{
      for(const s of temporary)s.delete()
      for(const [key,solid] of kept)if(!used.has(key))solid.delete()
      kept=used
    }
  }
}
