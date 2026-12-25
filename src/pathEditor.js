// Vector-only editing of the same Y-up contours used by the CAD worker.
// Changes remain local to the dialog until Apply, including the undo stack.
import {MousePointer2,Spline,Hand,Undo2,Redo2,X,Download,Minus,Plus,Link2,Unlink,
  Copy,FlipHorizontal2,FlipVertical2,Trash2,RotateCw,Square,Circle,CircleDashed} from 'lucide'
import {saveFile} from './share.js'

const round=n=>Math.round(n*1e4)/1e4
const area=loop=>loop.reduce((sum,[x,y],i)=>{
  const [u,v]=loop[(i+1)%loop.length]
  return sum+x*v-y*u
},0)/2
function bounds(loops){
  const pts=loops.flat(), xs=pts.map(p=>p[0]), ys=pts.map(p=>p[1])
  const x=Math.min(...xs), y=Math.min(...ys),w=Math.max(...xs)-x,h=Math.max(...ys)-y
  return {x:x+w/2,y:y+h/2,w,h}
}
function contains(loop,[x,y]){
  let inside=false
  for(let i=0,j=loop.length-1;i<loop.length;j=i++){
    const [a,b]=loop[i], [c,d]=loop[j]
    if((b>y)!==(d>y)&&x<a+(c-a)*(y-b)/(d-b))inside=!inside
  }
  return inside
}
// Parent moves should carry cutouts and nested islands along with them.
function members(paths,index,masks){
  if(index<0)return paths.map((_,i)=>i)
  const outer=paths[index]
  // A crescent inside a full moon on a different chamber is independent.
  return paths.flatMap((loop,i)=>i===index||((masks[i]&masks[index])&&loop.every(p=>contains(outer,p)))?[i]:[])
}
function problem(paths){
  if(paths.length>256||paths.flat().length>3000)return 'Use at most 256 paths and 3,000 points.'
  if(paths.flat(2).some(n=>!Number.isFinite(n)||Math.abs(n)>60))return 'Keep the drawing within 60 mm of the origin on each axis.'
  if(!paths.flat(2).some(n=>Math.abs(n)>.1))return 'Increase the size of the artwork.'
  if(!paths.some(p=>area(p)>0))return 'Keep at least one filled path.'
  if(paths.some(p=>p.length<3||Math.abs(area(p))<1e-7))return 'This change would flatten a path.'
}
// The worker keeps positive winding. A detached cutout should never
// appear as a standalone solid in the SVG or in the drawing.
function orphan(paths){
  const solids=paths.filter(p=>area(p)>0)
  return paths.findIndex(p=>area(p)<0&&!p.some(pt=>solids.some(s=>contains(s,pt))))
}
function download(paths,title){
  const {x,y,w,h}=bounds(paths)
  const d=paths.map(loop=>'M'+loop.map(([u,v])=>u+','+-v).join(' ')+'Z').join('')
  const view=[x-w/2,-y-h/2,w,h].map(round).join(' ')
  const svg='<svg xmlns="http://www.w3.org/2000/svg" viewBox="'+view+'" width="'+round(w)+'mm" height="'+round(h)+'mm"><path d="'+d+'" fill="black" fill-rule="nonzero"/></svg>'
  saveFile(svg,'image/svg+xml',title.replace(/[^a-zA-Z0-9]+/g,'-').toLowerCase()+'.svg')
}
function icon(nodes){
  const g=nodes.map(([tag,attrs])=>'<'+tag+' '+Object.entries(attrs).map(([k,v])=>k+'="'+v+'"').join(' ')+'/>').join('')
  return '<svg class="i" aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round">'+g+'</svg>'
}
function button(id,label,image,caption='',cls='icon'){
  return '<button data-act="'+id+'" class="'+cls+'" title="'+label+'" aria-label="'+label+'">'+
    (image?icon(image):'')+(caption?'<span>'+caption+'</span>':'')+'</button>'
}
const field=(name,label)=>'<label><b class="pe-wide">'+label+'</b><b class="pe-compact">'+label[0]+'</b><input aria-label="'+label+' in mm" type="number" step="0.1" data-field="'+name+'"><span>mm</span></label>'

export function editPaths({loops,title="Edit artwork",onApply,masks,startPath=-1,note=''}){
  const dialog=document.createElement('dialog')
  const repeating=Array.isArray(masks)
  const initialMasks=loops.map((_,i)=>masks?.[i]??31)
  let visibility=initialMasks
  dialog.className=repeating?'paths pe-repeating':'paths'
  dialog.setAttribute('aria-label',title)
  dialog.innerHTML='<div class="pe-head"><h2></h2>'+
    button('undo','Undo path edit',Undo2)+button('redo','Redo path edit',Redo2)+button('close','Close without applying',X)+'</div>'+
    '<div class="pe-tools"><div class="seg">'+
    button('select','Select shapes',MousePointer2,'Select','')+button('nodes','Edit points',Spline,'Points','')+
    button('pan','Pan drawing',Hand,'Pan','')+'</div><div class="pe-strip">'+
    button('out','Zoom out',Minus)+button('fit','Fit drawing in view',null,'100%','')+button('in','Zoom in',Plus)+'</div></div>'+
    '<canvas class="pe-canvas" tabindex="0" aria-label="Editable vector artwork"></canvas>'+
    '<div class="pe-controls"><div class="pe-selection"><select aria-label="Selected path"></select><div class="pe-strip">'+
    button('circle','Add circle',Circle)+button('square','Add square',Square)+
    button('hole','Toggle cutout',CircleDashed,'Cutout','outline')+button('copy','Duplicate selection',Copy,'Duplicate','')+
    button('mirror','Mirror horizontally',FlipHorizontal2,'Flip','')+button('vertical','Mirror vertically',FlipVertical2)+
    button('turn','Rotate 15° clockwise',RotateCw)+button('remove','Delete selection',Trash2)+'</div></div>'+
    (repeating?'<div class="pe-repeat" role="group" aria-label="Repeat selection on chambers"><span>Repeat<span class="pe-wide"> selection</span> on</span>'+
      [1,2,3,4,5].map(n=>'<button class="outline" data-chamber="'+(n-1)+'" aria-label="Repeat selection on chamber '+n+'">'+n+'</button>').join('')+
      button('allChambers','Repeat selection on all chambers',null,'All','link')+'</div>':'')+
    '<div class="pe-fields">'+field('x','X')+field('y','Y')+field('w','Width')+button('lock','Lock proportions',Link2)+
    field('h','Height')+'</div><p class="pe-tip" role="status"></p></div><div class="pe-foot">'+
    button('download','Download SVG',Download,'SVG','outline')+button('cancel','Cancel',null,'Cancel','')+
    button('apply','Apply changes',null,'Apply changes','primary')+'</div>'
  document.body.append(dialog)
  const $=s=>dialog.querySelector(s)
  const act=id=>$('[data-act="'+id+'"]')
  const tip=$('.pe-tip'),select=$('select'),canvas=$('canvas'),ctx=canvas.getContext('2d')
  const fields=[...dialog.querySelectorAll('[data-field]')]
  $('h2').textContent=title
  const repeatButtons=[...dialog.querySelectorAll('.pe-repeat [data-chamber]')]
  const history=[],future=[]
  let paths=loops, current=startPath, node=-1, selected=members(paths,current,visibility),mode='select',locked=true
  let unit,zoom=1,ox,oy,drag,box
  const scale=()=>unit*zoom
  const point=e=>{
    const rect=canvas.getBoundingClientRect()
    return [(e.clientX-rect.left-ox)/scale(),(oy+canvas.clientTop+rect.top-e.clientY)/scale()]
  }
  const screen=([x,y])=>[ox+x*scale(),oy-y*scale()]
  function message(text,error=false){
    tip.dataset.error=String(error)
    tip.textContent=text
  }
  function focusPath(i,n=-1){
    current=i
    node=n
    selected=members(paths,i,visibility)
  }
  const snapshot=()=>({paths,current,node,visibility})
  function record(before){
    if(before.paths===paths&&before.visibility===visibility)return
    history.push(before)
    if(history.length>50)history.shift()
    future.length=0
  }
  function restore(state){
    paths=state.paths
    visibility=state.visibility
    if(state.node>=0)mode='nodes'
    focusPath(state.current,state.node)
    render()
  }
  function travel(from,to){
    if(!from.length)return
    to.push(snapshot())
    restore(from.pop())
  }
  function change(next,i=current,n=node,nextMasks=visibility){
    const error=problem(next)
    if(error)return message(error,true)
    const before=snapshot()
    paths=next
    visibility=nextMasks
    record(before)
    focusPath(i,n)
    render()
  }
  function transform(original,fn,reverse=false){
    return original.map((loop,i)=>{
      if(!selected.includes(i))return loop
      const out=loop.map(([x,y],j)=>node<0||node===j&&i===current?fn(x,y).map(round):[x,y])
      return reverse?out.reverse():out
    })
  }
  function around(original,b,sx,sy,angle=0){
    const c=Math.cos(angle),s=Math.sin(angle)
    return transform(original,(x,y)=>[
      b.x+(x-b.x)*sx*c-(y-b.y)*sy*s,
      b.y+(x-b.x)*sx*s+(y-b.y)*sy*c
    ],sx*sy<0)
  }
  const shift=(original,dx,dy)=>transform(original,(x,y)=>[x+dx,y+dy])
  function move(dx,dy){change(shift(paths,dx,dy))}
  function remove(){
    if(node>=0){
      if(paths[current].length<=3)return message('Each path needs at least three points.',true)
      change(paths.map((loop,i)=>i===current?loop.filter((_,n)=>node!==n):loop),current,-1)
    }else{
      const keep=(_,i)=>!selected.includes(i)
      change(paths.filter(keep),-1,-1,visibility.filter(keep))
    }
  }
  function addShape(square){
    const r=Math.max(.3,Math.min(4,35/scale())),x=(canvas.clientWidth/2-ox)/scale(),y=(oy-canvas.clientHeight/2)/scale()
    const shape=square?[[-1,-1],[1,-1],[1,1],[-1,1]]:
      Array.from({length:40},(_,i)=>[Math.cos(i*Math.PI/20),Math.sin(i*Math.PI/20)])
    mode='select'
    change([...paths,shape.map(([u,v])=>[round(x+r*u),round(y+r*v)])],paths.length,-1,[...visibility,31])
  }
  function drawPath(loop){
    ctx.moveTo(...screen(loop[0]))
    for(let j=1;j<loop.length;j++)ctx.lineTo(...screen(loop[j]))
    ctx.closePath()
  }
  function dot([x,y],size,color){
    ctx.beginPath()
    ctx.arc(x,y,size,0,Math.PI*2)
    ctx.fillStyle=color;ctx.fill();ctx.stroke()
  }
  function handles(b){
    const [x,y]=screen([b.x,b.y]), w=b.w*scale()/2,h=b.h*scale()/2
    return {turn:[x,y-h-21],size:[x+w,y+h],x,y,w,h}
  }
  // Fade artwork belonging exclusively to other chambers. The selection
  // can still be changed via the path picker or by clicking its outline.
  const sameChamber=i=>current<0||i===current||!!(visibility[i]&visibility[current])
  function draw(){
    const w=canvas.clientWidth,h=canvas.clientHeight
    ctx.clearRect(0,0,w,h)
    const spacing=scale()*Math.pow(2,Math.ceil(Math.log2(16/scale())))
    ctx.fillStyle='#c6c9ff35'
    for(let x=ox%spacing;x<w;x+=spacing)for(let y=oy%spacing;y<h;y+=spacing)ctx.fillRect(x,y,1.25,1.25)
    ctx.strokeStyle='#d7d8ff28';ctx.lineWidth=1
    ctx.beginPath();ctx.moveTo(0,oy);ctx.lineTo(w,oy);ctx.moveTo(ox,0);ctx.lineTo(ox,h);ctx.stroke()
    // Paint contours together so a clockwise loop cuts a hole.
    function paint(loops,color){
      ctx.save()
      ctx.beginPath()
      for(const loop of loops)if(area(loop)>0)drawPath(loop)
      ctx.clip()
      ctx.beginPath()
      for(const loop of loops)drawPath(loop)
      ctx.fillStyle=color;ctx.fill()
      ctx.restore()
    }
    if(current>=0&&repeating)paint(paths,'#bca6ff33')
    paint(paths.filter((_,i)=>sameChamber(i)),'#bca6ff')
    if(mode==='pan')return
    ctx.strokeStyle='#f5efff';ctx.lineWidth=1.35
    if(current>=0){ctx.beginPath();drawPath(paths[current]);ctx.stroke()}
    if(mode==='nodes'&&current>=0){
      ctx.strokeStyle='#26213c';ctx.lineWidth=1
      paths[current].forEach((p,i)=>{if(i!==node)dot(screen(p),2.6,'#f3ecff')})
      if(node>=0)dot(screen(paths[current][node]),5,'#6dffdc')
    }else{
      const {turn,size,x,y,w,h}=handles(box)
      ctx.strokeStyle='#d6caffc9';ctx.lineWidth=1
      ctx.setLineDash([4,3]);ctx.strokeRect(x-w,y-h,w*2,h*2);ctx.setLineDash([])
      ctx.beginPath();ctx.moveTo(x,y-h);ctx.lineTo(...turn);ctx.stroke()
      ctx.strokeStyle='#28203c'
      dot(turn,6,'#a0f8de')
      ctx.fillStyle='#fff';ctx.fillRect(size[0]-5,size[1]-5,10,10);ctx.strokeRect(size[0]-5,size[1]-5,10,10)
    }
  }
  function updateFields(){
    box=bounds(selected.map(i=>paths[i]))
    const [x,y]=node>=0?paths[current][node]:[box.x,box.y]
    for(const field of fields){
      const key=field.dataset.field
      field.value=String(Math.round(({...box,x,y})[key]*100)/100)
      field.disabled=node>=0&&'wh'.includes(key)
    }
  }
  // A selected contour is the source of truth for its own switches. Its
  // cutouts follow it on a toggle. Selecting a cutout lets it vary alone.
  function renderVisibility(){
    repeatButtons.forEach((button,i)=>{
      const shows=j=>Boolean(visibility[j]&(1<<i))
      const state=current>=0?shows(current):selected.every(shows)?true:selected.some(shows)?'mixed':false
      button.setAttribute('aria-pressed',String(state))
      button.title=(state===true?'Hide selection on ':state==='mixed'?'Some paths visible. Show all on ':'Show selection on ')+'chamber '+(i+1)
    })
  }
  function setVisibility(bits,show){
    if(drag)return
    const next=visibility.map((mask,i)=>!selected.includes(i)?mask:show?mask|bits:mask&~bits)
    if(next.some((mask,i)=>mask!==visibility[i]))change(paths,current,node,next)
  }
  repeatButtons.forEach((button,i)=>button.onclick=()=>setVisibility(1<<i,button.getAttribute('aria-pressed')!=='true'))
  if(repeating)act('allChambers').onclick=()=>setVisibility(31,true)
  function render(){
    renderVisibility()
    updateFields()
    select.innerHTML='<option value="-1">All paths ('+paths.length+')</option>'+paths.map((p,i)=>{
      const mask=visibility[i], chamber=mask&&!(mask&(mask-1))?' · Chamber '+(1+Math.log2(mask)):''
      return '<option value="'+i+'">'+(area(p)<0?'Cutout ':'Shape ')+(i+1)+chamber+'</option>'
    }).join('')
    select.value=current
    for(const name of ['select','nodes','pan'])act(name).setAttribute('aria-pressed',mode===name)
    act('undo').disabled=!history.length
    act('redo').disabled=!future.length
    act('lock').setAttribute('aria-pressed',locked)
    act('lock').innerHTML=icon(locked?Link2:Unlink)
    act('hole').disabled=current<0||node>=0
    act('hole').setAttribute('aria-pressed',current>=0&&area(paths[current])<0)
    for(const key of ['mirror','vertical','turn','copy','lock'])act(key).disabled=node>=0
    act('remove').disabled=node<0&&selected.length===paths.length
    hint()
    draw()
  }
  function checkArtwork(){
    const i=orphan(paths)
    if(i<0)return true
    focusPath(i)
    mode='select'
    render()
    message('Cutout '+(i+1)+' is outside the artwork. Move it onto a shape, delete it or switch off Cutout.',true)
    return false
  }
  function close(){dialog.close();resize.disconnect();dialog.remove()}
  function hint(){
    message(mode==='pan'?'Drag to pan. Tap the zoom percentage to fit the artwork.':
      mode==='nodes'?'Drag a point to reshape the path. Double-click an edge to add a point. Delete removes the selected point.':
      'Drag a shape to move it. Drag the green dot to rotate or the square to resize. Drag empty space to pan.')
  }
  function fit(){
    const {x,y,w,h}=bounds(paths)
    const width=canvas.clientWidth,height=canvas.clientHeight
    unit=Math.min(Math.max(1,width-68)/Math.max(.01,w),Math.max(1,height-72)/Math.max(.01,h))
    zoom=1
    ox=width/2-x*unit;oy=height/2+y*unit+5
    act('fit').textContent='100%'
    draw()
  }
  function magnify(factor,cx=canvas.clientWidth/2,cy=canvas.clientHeight/2){
    const next=Math.max(.3,Math.min(32,zoom*factor))
    ox=cx+(ox-cx)*next/zoom;oy=cy+(oy-cy)*next/zoom
    zoom=next
    act('fit').textContent=Math.round(zoom*100)+'%'
    draw()
  }
  function setMode(name){
    mode=name
    if(mode==='nodes'&&current<0){
      const areas=paths.map(p=>Math.abs(area(p)))
      focusPath(areas.indexOf(Math.max(...areas)))
    }else node=-1
    render()
  }
  const commands={
    select:()=>setMode('select'),nodes:()=>setMode('nodes'),pan:()=>setMode('pan'),
    in:()=>magnify(1.4),out:()=>magnify(1/1.4),fit,
    undo:()=>travel(history,future),redo:()=>travel(future,history),
    lock:()=>{locked=!locked;render()},
    mirror:()=>change(around(paths,box,-1,1)),vertical:()=>change(around(paths,box,1,-1)),
    turn:()=>change(around(paths,box,1,1,-Math.PI/12)),
    copy:()=>{
      const moved=shift(paths,14/scale(),-14/scale())
      const copies=selected.map(i=>moved[i]), index=current<0?0:selected.indexOf(current)
      change([...paths,...copies],paths.length+index,-1,[...visibility,...selected.map(i=>visibility[i])])
    },
    hole:()=>change(paths.map((p,i)=>i===current?[...p].reverse():p)),
    square:()=>addShape(true),circle:()=>addShape(false),remove,
    download:()=>{if(checkArtwork())download(paths,title)},
    close,cancel:close,
    apply:()=>{
      if(!checkArtwork())return
      try{
        if(paths!==loops||visibility!==initialMasks){
          const rounded=paths.map(p=>p.map(([x,y])=>[round(x),round(y)]))
          const err=problem(rounded)
          if(err)return message(err,true)
          if(repeating)onApply(rounded,visibility.every(mask=>mask===31)?[]:visibility)
          else onApply(rounded)
        }
        close()
      }
      catch(e){message(e.message,true)}
    }
  }
  for(const [name,fn] of Object.entries(commands))act(name).onclick=()=>{if(!drag)fn()}
  select.onchange=()=>{focusPath(+select.value);if(current===-1||mode==='pan')mode='select';render()}
  for(const field of fields){
    field.onkeydown=e=>{if(e.key==='Enter')field.blur()}
    field.onchange=()=>{
      const v=field.valueAsNumber,key=field.dataset.field
      if(!Number.isFinite(v))return updateFields()
      if(key==='x'||key==='y'){
        const [x,y]=node>=0?paths[current][node]:[box.x,box.y]
        move(key==='x'?v-x:0,key==='y'?v-y:0)
      }else if(v>0){
        const factor=v/box[key]
        change(around(paths,box,locked||key==='w'?factor:1,locked||key==='h'?factor:1))
      }
      updateFields()
    }
  }
  const distance=(p,q)=>Math.hypot(p[0]-q[0],p[1]-q[1])
  function pick(p){
    // Prefer the visible shapes over the dimmed phases behind them.
    let hit=-1,behind=-1,frontSize=Infinity,backSize=Infinity
    paths.forEach((loop,i)=>{
      if(!contains(loop,p))return
      const a=Math.abs(area(loop))
      if(sameChamber(i)){
        if(a<frontSize){frontSize=a;hit=i}
      }else if(a<backSize){backSize=a;behind=i}
    })
    return hit>=0?hit:behind
  }
  function edgeAt(p){
    const loop=paths[current]
    let index=-1,nearest=10/scale(),insert
    for(let j=0;j<loop.length;j++){
      const [x,y]=loop[j],[u,v]=loop[(j+1)%loop.length],dx=u-x,dy=v-y
      const t=((p[0]-x)*dx+(p[1]-y)*dy)/(dx*dx+dy*dy)
      if(!(t>.01&&t<.99))continue
      const q=[x+t*dx,y+t*dy],dist=distance(q,p)
      if(dist<nearest){index=j+1;nearest=dist;insert=q.map(round)}
    }
    return {index,insert}
  }
  function target(e){
    const p=point(e),radius=e.pointerType==='touch'?15:9
    if(mode==='pan')return {kind:'pan'}
    if(mode==='select'){
      const {turn,size}=handles(box)
      if(distance(turn,screen(p))<radius)return {kind:'turn'}
      if(distance(size,screen(p))<radius)return {kind:'size'}
    }else if(current>=0){
      let nearest=-1,d=radius/scale()
      paths[current].forEach((q,i)=>{
        const dx=distance(q,p)
        if(dx<d){nearest=i;d=dx}
      })
      if(nearest>=0)return {kind:'point',index:nearest}
      if(edgeAt(p).index>=0)return {kind:'move',index:current}
    }
    const index=pick(p)
    return index<0?{kind:'pan'}:{kind:'move',index}
  }
  canvas.onpointerdown=e=>{
    if(drag||e.button!==0)return
    canvas.focus({preventScroll:true})
    canvas.setPointerCapture(e.pointerId)
    const {kind,index}=target(e)
    if(kind==='point')focusPath(current,index)
    if(kind==='move')focusPath(e.shiftKey&&mode==='select'?-1:index)
    if(kind==='pan'&&mode==='nodes')node=-1
    render()
    const p=point(e)
    drag={id:e.pointerId,kind,p,before:snapshot(),box,ox,oy,client:[e.clientX,e.clientY]}
    canvas.style.cursor='grabbing'
  }
  canvas.onpointermove=e=>{
    if(!drag){
      const kind=target(e).kind
      canvas.style.cursor=({size:'nwse-resize',turn:'crosshair',point:'pointer',pan:'grab',move:'move'})[kind]
      return
    }
    if(drag.id!==e.pointerId)return
    const {p,kind,box:b,before,client}=drag
    const dx=e.clientX-client[0],dy=e.clientY-client[1]
    if(Math.hypot(dx,dy)<2&&!drag.moved)return
    drag.moved=true
    if(kind==='pan'){
      ox=drag.ox+dx;oy=drag.oy+dy;draw();return
    }
    const q=point(e)
    let next
    if(kind==='size'){
      const center=[b.x,b.y],factor=distance(q,center)/distance(p,center)
      next=around(before.paths,b,factor,factor)
      message('Scale · '+Math.round(factor*100)+'%')
    }else if(kind==='turn'){
      const angle=([x,y])=>Math.atan2(y-b.y,x-b.x)
      let theta=angle(q)-angle(p)
      if(e.shiftKey)theta=Math.round(theta*12/Math.PI)*Math.PI/12
      next=around(before.paths,b,1,1,theta)
      message('Rotation · '+Math.round(-theta*180/Math.PI)+'°')
    }else next=shift(before.paths,q[0]-p[0],q[1]-p[1])
    const error=problem(next)
    if(error)return message(error,true)
    paths=next
    updateFields();draw()
  }
  canvas.onlostpointercapture=e=>{
    if(!drag||e.pointerId!==drag.id)return
    if(drag.kind==='pan'&&!drag.moved&&mode==='select')focusPath(-1)
    record(drag.before)
    drag=null;canvas.style.cursor='grab';render()
  }
  canvas.ondblclick=e=>{
    if(mode!=='nodes'||current<0)return
    const {index,insert}=edgeAt(point(e))
    const loop=paths[current]
    if(index<0)return
    const copy=loop.slice()
    copy.splice(index,0,insert)
    change(paths.map((l,i)=>i===current?copy:l),current,index)
  }
  canvas.addEventListener('wheel',e=>{
    e.preventDefault()
    if(!drag)magnify(Math.exp(-e.deltaY*.0015),e.offsetX,e.offsetY)
  },{passive:false})
  dialog.onkeydown=e=>{
    e.stopPropagation()
    if(drag||e.target.matches('input,select'))return
    const cmd=e.metaKey||e.ctrlKey,step=e.shiftKey?1:.1
    if(cmd&&e.key.toLowerCase()==='z'){e.preventDefault();commands[e.shiftKey?'redo':'undo']()}
    else if(cmd&&e.key.toLowerCase()==='d'){e.preventDefault();act('copy').click()}
    else if(e.key==='Delete'||e.key==='Backspace'){e.preventDefault();act('remove').click()}
    else if(e.key.startsWith('Arrow')){
      e.preventDefault()
      move((e.key==='ArrowRight'?1:e.key==='ArrowLeft'?-1:0)*step,
        (e.key==='ArrowUp'?1:e.key==='ArrowDown'?-1:0)*step)
    }
  }
  const resize=new ResizeObserver(()=>{
    if(!dialog.open)return
    canvas.width=Math.round(canvas.clientWidth*devicePixelRatio)
    canvas.height=Math.round(canvas.clientHeight*devicePixelRatio)
    ctx.setTransform(devicePixelRatio,0,0,devicePixelRatio,0,0)
    fit()
  })
  dialog.oncancel=e=>{e.preventDefault();close()}
  dialog.showModal()
  updateFields()
  fit()
  render()
  if(note)message(note)
  resize.observe(canvas)
}
