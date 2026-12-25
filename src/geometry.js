import {fluteSolids} from './flute.js'
import {rearMarks} from './rear.js'
import {STOCK_LENGTH_MM,applyTrim,validate,transform,names,rows,sequence,fluteShape,fluteRecess} from './model.js'

// Keep each operation's native temporaries alive only until the mesh snapshot.
// The worker retains the four small source solids and last fixed preview.
export function createEngine(mod, blobs, art) {
  const {CrossSection:CS,Manifold:M,Mesh}=mod
  const unpack=(key,trim=0)=>{
    const b=blobs[key], [n,f]=new Uint32Array(b,0,2)
    const xyz=new Float32Array(b,8,n*3).slice()
    applyTrim(xyz,trim)
    return new M(new Mesh({numProp:3,vertProperties:xyz,triVerts:new Uint32Array(b,8+12*n,f*3)}))
  }
  const core=unpack('core'), paws=unpack('paws'), dots=unpack('pips'), letters=unpack('words')
  const makeDots=rearMarks(mod,dots)
  let cacheKey, fixed, revision=0
  const previewId=performance.timeOrigin
  function snapshot(s,role){
    const mesh=s.getMesh()
    return {role,vertices:mesh.vertProperties,indices:mesh.triVerts}
  }
  return function compute(data,exporting=false,progress=()=>{}) {
    const d=validate(data)
    const extra=d.lengthMm-STOCK_LENGTH_MM
    const allocations=[]
    const keep=obj=>{allocations.push(obj);return obj}
    const center=s=>extra?keep(s.translate([0,0,extra/2])):s
    const together=items=>items.length===1?items[0]:keep(M.union(items))
    // Bend strips independently: this keeps wide triangles from cutting
    // through the cylinder and bounds the chord error to <0.005 mm.
    function wrap(section,ri,ro){
      const strips=[]
      const {min,max}=section.bounds()
      for(let i=Math.floor(min[1]);i<Math.ceil(max[1]);i++){
        const band=keep(keep(CS.square([60,1])).translate([-30,i]))
        const part=keep(section.intersect(band))
        if(part.isEmpty())continue
        const raw=keep(part.extrude(ro-ri))
        strips.push(keep(raw.warpBatch(v=>{
          for(let k=0;k<v.length;k+=3){
            const t=v[k+1]/30, r=ri+v[k+2], z=STOCK_LENGTH_MM/2-v[k]
            v[k]=r*Math.cos(t);v[k+1]=r*Math.sin(t);v[k+2]=z
          }
        })))
      }
      return center(together(strips))
    }
    try{
      progress('Fitting artwork')
      const chambers=rows(d)
      // Cache shared 2D operations within each build. Color assignments do
      // not affect the cutouts and never require extra wrapping work.
      const motifs=new Map(),frames=new Map(),elements=[]
      const rotate=(part,i)=>i?keep(part.rotate([0,0,i*72])):part
      for(const [i,a] of chambers.entries()){
        const shape=transform(a,art).loops
        const motifKey=JSON.stringify(shape)
        if(shape.length&&!motifs.has(motifKey)){
          const relief=keep(new CS(shape))
          if(relief.isEmpty()||relief.area()<.25)throw Error('The motif has too little filled area. Try a bolder shape.')
          motifs.set(motifKey,{relief,mesh:wrap(relief,28.8,30.28)})
        }
        const motif=motifs.get(motifKey)
        if(motif)elements.push([a.motifInk,rotate(motif.mesh,i)])
        if(a.frame==='none')continue
        const outline=transform(a,art,true).loops
        if(!outline.length)continue
        const frameKey=motifKey+JSON.stringify(outline)
        if(!frames.has(frameKey)){
          const g=keep(new CS(outline))
          if(g.isEmpty()||g.area()<.25)throw Error('The frame has too little filled area.')
          const trimmed=motif?keep(g.subtract(keep(motif.relief.offset(.26,'Round',2,12)))):g
          frames.set(frameKey,trimmed.isEmpty()?null:wrap(trimmed,29.08,30.38))
        }
        const frame=frames.get(frameKey)
        if(frame)elements.push([a.frameInk,rotate(frame,i)])
      }
      const detail=chambers.map(a=>{
        const {left,right,leftInk,rightInk,textScale,textTurn,textMode,paw,toes,engrave,pips,pawInk,pipInk}=a
        return {left,right,leftInk,rightInk,textScale,textTurn,textMode,paw,toes,engrave,pips,pawInk,pipInk,
          mark:paw?fluteShape(a,art):null,recess:fluteRecess(a,art)}
      })
      const key=JSON.stringify([d.lengthMm,d.boreMm,d.trim,detail])
      const preview=()=>({meshes:[...fixed,...elements.map(([role,s])=>snapshot(s,role))]})
      if(!exporting&&cacheKey===key)return preview()
      progress('Engraving the flutes')
      let base=d.trim?keep(unpack('core',d.trim)):core
      if(extra){
        // Split long triangles in the straight section to keep the entire
        // rear unchanged, including the drive and stepped chamber ramp.
        const [front,rear]=base.splitByPlane([0,0,1],30).map(keep)
        const extended=keep(front.warpBatch(v=>{
          for(let i=2;i<v.length;i+=3)if(v[i]>30.01)v[i]+=extra
        }))
        base=keep(rear.add(extended))
      }
      if(d.boreMm!==null){
        // Fill inside the 8 mm seat edge, then cut through both end faces.
        const plugs=[],bores=[],mouths=[],r=d.boreMm/2
        for(let i=0;i<5;i++){
          const a=i*2*Math.PI/5,x=18*Math.cos(a),y=18*Math.sin(a)
          const cylinder=(h,bottom,top,z=0)=>keep(keep(M.cylinder(h,bottom,top,180)).translate([x,y,z]))
          plugs.push(cylinder(d.lengthMm,7.4,7.4))
          bores.push(cylinder(d.lengthMm+2,r,r,-1))
          mouths.push(cylinder(.7,7.1,r))
        }
        base=keep(keep(base.add(together(plugs))).subtract(together([...bores,...mouths])))
      }
      const marks=[],cuts=[],cache=new Map()
      const original=detail.every((a,i)=>a.left==='MIND'&&a.right==='CANNON'&&a.leftInk===-1&&a.rightInk===-1&&
        a.textScale===100&&a.textTurn===0&&
        a.paw&&a.mark===null&&a.toes===sequence[i]&&a.engrave&&a.pawInk===detail[0].pawInk)
      if(original){
        cuts.push(letters)
        marks.push([detail[0].pawInk,paws])
      }else for(const [i,a] of detail.entries()){
        if(!a.left&&!a.right&&!a.paw)continue
        const flute=fluteSolids(mod,keep,art,a,cache)
        if(flute.cuts)cuts.push(rotate(flute.cuts,i))
        if(flute.ink)marks.push([a.pawInk,rotate(flute.ink,i)])
        for(const [slot,word] of flute.inlays??[])marks.push([slot,rotate(word,i)])
      }
      // Both the stock masks and generated flutes use stock coordinates.
      // Move them together, leaving the rear dots anchored at z=0.
      if(extra){
        cuts.forEach((s,i)=>cuts[i]=center(s))
        marks.forEach(m=>m[1]=center(m[1]))
      }
      for(const slot of new Set(detail.map(a=>a.pipInk))){
        const pips=makeDots(detail.map(a=>a.pipInk===slot?a.pips:0),keep)
        if(pips){
          marks.push([slot,pips])
          // A preview needs the recess to prevent z-fighting on the face.
          if(!exporting)cuts.push(pips)
        }
      }
      if(cuts.length)base=keep(base.subtract(together(cuts)))
      if(!exporting){
        // Keep potentially large SVG outline data out of the mesh IDs.
        revision++
        fixed=[snapshot(base,0),...marks.map(([role,s])=>snapshot(s,role))].map((m,i)=>({...m,key:previewId+'/'+revision+'/'+i}))
        cacheKey=key
        return preview()
      }
      progress('Separating colors')
      elements.push(...marks)
      elements.sort(([a],[b])=>a-b)
      const colors=new Map([[d.colors[0],{solids:[],roles:new Set([0])}]])
      for(const [idx,s] of elements){
        const color=d.colors[idx]
        if(!colors.has(color))colors.set(color,{solids:[],roles:new Set()})
        const group=colors.get(color)
        group.solids.push(s)
        group.roles.add(idx)
      }
      // Union same-color decorations into the base. Cut every contrasting
      // material out of it. No two parts occupy the same volume.
      const groups=[...colors].map(([color,{solids,roles}],i)=>({
        color,name:[...roles].map(k=>names[k]).join(' + '),
        solid:together(i===0?[base,...solids]:solids)
      }))
      progress('Validating solids')
      const whole=together(groups.map(g=>g.solid))
      if(groups.length>1)groups[0].solid=keep(groups[0].solid.subtract(together(groups.slice(1).map(g=>g.solid))))
      const volume=groups.reduce((sum,g)=>sum+g.solid.volume(),0)
      const connected=whole.decompose().map(keep)
      if(connected.length!==1||Math.abs(whole.volume()-volume)>.002||Math.abs(whole.boundingBox().max[2]-d.lengthMm)>.001)
        throw Error('The artwork created a detached or overlapping shape. Try a different size or offset.')
      const parts=groups.map(({solid,color,name},i)=>{
        if(solid.status()!=='NoError'||solid.isEmpty())throw Error('A color could not be separated. Try a simpler shape.')
        return {...snapshot(solid,i),name,color}
      })
      return {parts,volume}
    }finally{
      for(const s of allocations.reverse())s.delete()
    }
  }
}
