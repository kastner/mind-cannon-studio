import {
  WebGLRenderer, Scene, Group, PerspectiveCamera, Mesh, ShaderMaterial,
  BufferGeometry, BufferAttribute, Color, Matrix4, Vector3
} from 'three'

// Local coordinates stay in the print frame. In the studio view the back
// plate is on the right and the side lettering reads from left to right.
const vertexShader=`
varying vec3 P, N, V;
void main(){
  P=position;
  N=normalMatrix*normal;
  vec4 vp=modelViewMatrix*vec4(position,1.);
  V=-vp.xyz;
  gl_Position=projectionMatrix*vp;
}`
const fragmentShader=`
uniform vec3 pigment;
uniform float body;
uniform float bodyLength;
varying vec3 P, N, V;
float grain(vec2 p){return fract(52.982*fract(dot(p,vec2(.06711056,.00583715))));}
void main(){
  vec3 n=normalize(N), v=normalize(V);
  float r=length(P.xy);
  float a=atan(P.y,P.x);
  float d=1.2566370614;
  float k=d*floor(.5+a/d);
  vec2 axis=18.*vec2(cos(k),sin(k));
  float bore=distance(P.xy,axis);
  float z=min(P.z,bodyLength-P.z);
  float cavity=min(smoothstep(7.0,7.25,bore),smoothstep(5.,6.,r));
  float occ=mix(.045,1.,max(cavity,exp(-.38*max(0.,z))));
  if(bore>7.8 && bore<10.18 && P.z<1.35)occ*=.27+.73*exp(-2.6*P.z);
  float h=d*(floor(a/d)+.5);
  float flute=distance(P.xy,32.*vec2(cos(h),sin(h)));
  if(r>23. && abs(a-h)<.165 && P.z>2. && P.z<bodyLength-16.2 && body>.5 && flute<7.44){
    float lettering=smoothstep(7.04,7.34,flute);
    occ*=mix(1.,.12,lettering);
  }
  vec3 l=normalize(vec3(-.48,.82,.53));
  vec3 b=normalize(vec3(.88,.35,.26));

  float key=max(0.,dot(n,l));
  float bounce=max(0.,dot(n,b));
  float edge=pow(1.-max(0.,dot(n,v)),3.);
  float sheen=pow(max(0.,dot(n,normalize(v+l))),28.);
  float rim=pow(max(0.,dot(n,normalize(vec3(.3,.93,-.12)))),22.);
  vec3 light=vec3(.39,.40,.48)+key*vec3(.91,.90,.97)+bounce*vec3(.66,.66,.75);
  vec3 c=pigment*light;
  float right=pow(max(0.,dot(n,normalize(vec3(.96,.5,.25)))),12.);
  float left=pow(max(0.,dot(n,normalize(vec3(-.94,.15,.19)))),7.);
  float soft=pow(max(0.,dot(n,normalize(vec3(.8,.17,.79)))),22.);
  c+=vec3(.046,.05,.069)*right+vec3(.09,.081,.15)*left+vec3(.027,.031,.046)*soft;
  vec3 shine=vec3(1.,.98,1.)*(.14*sheen+.19*rim)+vec3(.53,.62,1.)*(.12*edge+.042*pow(bounce,9.));
  c=(c+shine*(.62+.38*body))*occ;
  float faceRim=1.-smoothstep(0.,.46,min(P.z,bodyLength-P.z));
  if(body>.5 && faceRim>.0)c+=vec3(.04,.039,.056)*edge*faceRim;
  if(body>.5 && r>24. && abs(n.y)<.98)c*=1.+.019*sin(P.z*31.416);
  float noise=grain(gl_FragCoord.xy)-.5;
  c+=noise*(.004+.085*c);
  gl_FragColor=vec4(max(vec3(0.),c),1.);
  #include <colorspace_fragment>
}`
function makeGeometry(data){
  const g=new BufferGeometry()
  g.setAttribute('position',new BufferAttribute(data.vertices,3))
  g.setIndex(new BufferAttribute(data.indices,1))
  // Face normals keep the relief edges crisp. Smooth the drum and bore
  // surfaces analytically, without rounding across the machined edges.
  const geo=g.toNonIndexed()
  g.dispose()
  geo.computeVertexNormals()
  const p=geo.attributes.position.array,n=geo.attributes.normal.array
  for(let i=0;i<p.length;i+=9){
    const x=p[i],y=p[i+1],r=Math.hypot(x,y)
    if(Math.abs(n[i+2])>.001)continue
    let cx=0,cy=0,sign=1
    if(r<29.95){
      const a=Math.round(Math.atan2(y,x)/(2*Math.PI/5))*2*Math.PI/5
      cx=18*Math.cos(a);cy=18*Math.sin(a)
      if(Math.hypot(x-cx,y-cy)>7.25)continue
      sign=-1
    }
    const dot=(n[i]*(x-cx)+n[i+1]*(y-cy))*sign/Math.hypot(x-cx,y-cy)
    if(!(dot>.996))continue
    for(let j=i;j<i+9;j+=3){
      const u=p[j]-cx,v=p[j+1]-cy,s=sign/Math.hypot(u,v)
      n[j]=u*s;n[j+1]=v*s;n[j+2]=0
    }
  }
  return geo
}

const poses={studio:[-.69,.30,-.17],side:[0,0,0],flute:[0,Math.PI/5,0],rear:[-Math.PI/2,0,0],front:[Math.PI/2,0,0]}
const TAU=2*Math.PI
function closest(angle,target){return target+TAU*Math.round((angle-target)/TAU)}
export function viewport(canvas,onMove) {
  const scene=new Scene(), unit=new Group()
  scene.add(unit)
  const bodyLength={value:62.1}
  const camera=new PerspectiveCamera(30,1,20,500)
  camera.position.z=200
  const context=canvas.getContext('webgl2',{alpha:true,antialias:true,preserveDrawingBuffer:true})
  const renderer=context?new WebGLRenderer({canvas,context,antialias:true,alpha:true,preserveDrawingBuffer:true}):null
  const cpu=renderer?null:canvas.getContext('2d')
  const mats=[0,1,2,3].map(i=>new ShaderMaterial({vertexShader,fragmentShader,
    uniforms:{bodyLength,pigment:{value:new Color()},body:{value:i?0:1}}}))
  let pose=poses.studio.slice(),zoom=1,width=0,height=0,frame=0,tween=0,spin=false,colors=[]
  const pointers=new Map()
  function invalidate(){if(!frame)frame=requestAnimationFrame(draw)}
  function draw(){
    frame=0
    if(width===0||height===0)return
    unit.rotation.set(0,pose[0],pose[2],'ZYX')
    unit.rotateX(pose[1])
    unit.rotateY(-Math.PI/2)
    camera.aspect=width/height
    camera.zoom=zoom*Math.hypot(62.1,60)/Math.hypot(bodyLength.value,60)*Math.min(1, camera.aspect/1.18)*1.12
    camera.updateProjectionMatrix()
    if(renderer)renderer.render(scene,camera)
    else software(cpu,unit,camera,colors)
  }
  function fit(){
    width=canvas.clientWidth;height=canvas.clientHeight
    const scale=renderer?Math.min(2,window.devicePixelRatio||1):Math.min(1,820/Math.max(width,height))
    if(renderer){renderer.setPixelRatio(scale);renderer.setSize(width,height,false)}
    else {canvas.width=width*scale;canvas.height=height*scale}
    invalidate()
  }
  new ResizeObserver(fit).observe(canvas)
  function stop(){cancelAnimationFrame(tween);spin=false}
  function view(name='studio',chamber=0,roll=0) {
    stop()
    const goal=poses[name].slice()
    goal[1]+=chamber*TAU/5
    goal[2]+=roll
    const p=pose.slice(), t=performance.now(),z=zoom
    const duration=matchMedia('(prefers-reduced-motion: reduce)').matches||cpu?0:360
    function tick(now){
      const s=duration?Math.min(1,(now-t)/duration):1
      const ease=s*s*(3-2*s)
      pose=p.map((v,i)=>v+(closest(v,goal[i])-v)*ease)
      zoom=z+((name==='flute'?(roll?1.16:1.31):1)-z)*ease
      invalidate()
      if(s<1)tween=requestAnimationFrame(tick)
    }
    tick(t)
  }
  function distance(){
    const [a,b]=[...pointers.values()]
    return Math.max(1,Math.hypot(a.clientX-b.clientX,a.clientY-b.clientY))
  }
  function magnify(f){zoom=Math.max(.52,Math.min(2.6,zoom*f));invalidate()}
  // Keep a swipe in screen coordinates when the inscription is upright.
  function drag(dx,dy){
    const c=Math.cos(pose[2]),s=Math.sin(pose[2])
    pose[0]+=c*dx-s*dy
    pose[1]+=s*dx+c*dy
    invalidate()
  }
  canvas.addEventListener('pointerdown',e=>{
    stop()
    canvas.setPointerCapture(e.pointerId)
    pointers.set(e.pointerId,e)
    canvas.classList.add('grabbing')
    onMove(false)
  })
  canvas.addEventListener('pointermove',e=>{
    const last=pointers.get(e.pointerId)
    if(!last)return
    const prev=pointers.size>1?distance():0
    pointers.set(e.pointerId,e)
    if(prev)magnify(distance()/prev)
    else{
      const k=4.6/Math.min(width,height)
      drag((e.clientX-last.clientX)*k,(e.clientY-last.clientY)*k)
      onMove(true)
    }
  })
  canvas.addEventListener('lostpointercapture',e=>{
    pointers.delete(e.pointerId)
    if(!pointers.size)canvas.classList.remove('grabbing')
  })
  canvas.addEventListener('wheel',e=>{
    e.preventDefault();stop();onMove(false)
    magnify(Math.exp(-.0018*Math.max(-300,Math.min(300,e.deltaY))))
  },{passive:false})
  canvas.addEventListener('keydown',e=>{
    const deltas={ArrowLeft:[-.18,0],ArrowRight:[.18,0],ArrowUp:[0,-.18],ArrowDown:[0,.18]}
    const change=deltas[e.key]
    if(!change)return
    e.preventDefault();stop();onMove(true)
    drag(...change)
  })
  fit()
  return {
    view,magnify,
    spin(){
      if(spin){stop();return false}
      stop();spin=true
      let last=performance.now()
      const turn=now=>{pose[1]+=(now-last)*.00037;last=now;invalidate();tween=requestAnimationFrame(turn)}
      tween=requestAnimationFrame(turn);return true
    },
    paint(values){colors=values;values.forEach((v,i)=>mats[i].uniforms.pigment.value.set(v));invalidate()},
    replace(items,lengthMm){
      bodyLength.value=lengthMm
      const old=unit.children.slice()
      unit.clear()
      for(const item of items){
        // Core, paw and rear meshes are stable between artwork edits.
        const copy=old.find(o=>o.userData.key===item.key && item.key)
        if(copy){old.splice(old.indexOf(copy),1);unit.add(copy);continue}
        const mesh=new Mesh(makeGeometry(item),mats[item.role])
        mesh.position.z=-lengthMm/2
        mesh.userData={key:item.key,role:item.role}
        unit.add(mesh)
      }
      old.forEach(m=>m.geometry.dispose());invalidate()
    },
    capture(){draw();return canvas.toDataURL('image/png')}
  }
}

// Fallback for browsers without WebGL 2. Use the same triangle meshes and
// camera, with a small software z-buffer and diffuse lighting.
function software(ctx,unit,camera,colors){
  const {width:w,height:h}=ctx.canvas
  if(!w||!h)return
  const out=ctx.createImageData(w,h), pixels=out.data, depth=new Float32Array(w*h).fill(Infinity)
  unit.updateMatrixWorld(true)
  camera.updateMatrixWorld()
  const vec=new Vector3(),matrix=new Matrix4().multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse)
  for(const m of unit.children){
    const vp=new Matrix4().multiplyMatrices(matrix,m.matrixWorld)
    const p=m.geometry.attributes.position.array,n=m.geometry.attributes.normal.array
    const color=parseInt(colors[m.userData.role].slice(1),16)
    const xy=[]
    for(let i=0;i<p.length;i+=9){
      for(let j=0;j<9;j+=3){
        vec.fromArray(p,i+j).applyMatrix4(vp)
        xy[j]=(vec.x+1)*w/2;xy[j+1]=(1-vec.y)*h/2;xy[j+2]=vec.z
      }
      const [x,y,z,r,s,t,l,b,q]=xy
      const den=(s-b)*(x-l)+(l-r)*(y-b)
      if(den>=-1e-8)continue
      vec.fromArray(n,i).transformDirection(m.matrixWorld)
      const light=.57+.63*Math.max(0,-vec.x*.45+vec.y*.72+vec.z*.53)
      const right=Math.min(w-1,Math.ceil(Math.max(x,r,l))),bottom=Math.min(h-1,Math.ceil(Math.max(y,s,b)))
      for(let v=Math.max(0,Math.floor(Math.min(y,s,b)));v<=bottom;v++){
        for(let u=Math.max(0,Math.floor(Math.min(x,r,l)));u<=right;u++){
          const a=((s-b)*(u-l)+(l-r)*(v-b))/den,c=((b-y)*(u-l)+(x-l)*(v-b))/den
          if(a<0||c<0||a+c>1)continue
          const zz=a*z+c*t+(1-a-c)*q,k=v*w+u
          if(zz>=depth[k])continue
          depth[k]=zz
          pixels[k*4]=(color>>16)*light;pixels[k*4+1]=((color>>8)&255)*light
          pixels[k*4+2]=(color&255)*light;pixels[k*4+3]=255
        }
      }
    }
  }
  ctx.putImageData(out,0,0)
}
