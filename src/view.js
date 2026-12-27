import {WebGLRenderer,Scene,Group,PerspectiveCamera,Mesh,ShaderMaterial,BufferGeometry,BufferAttribute,Color} from 'three'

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
  float h=d*(floor(a/d)+.5);
  float flute=distance(P.xy,32.*vec2(cos(h),sin(h)));
  if(r>23. && abs(a-h)<.165 && P.z>2. && P.z<bodyLength-16.2 && body>.5 && flute<7.44){
    float lettering=smoothstep(7.04,7.34,flute);
    // Dark filament needs a deep shadow to show engraving. On light filament
    // the same shadow would look like black filament.
    float shade=dot(pigment,vec3(.2126,.7152,.0722));
    occ*=mix(1.,mix(.12,.55,smoothstep(.01,.2,shade)),lettering);
  }
  vec3 l=normalize(vec3(-.48,.82,.53));
  vec3 b=normalize(vec3(.88,.35,.26));

  float key=max(0.,dot(n,l));
  float bounce=max(0.,dot(n,b));
  float edge=pow(1.-max(0.,dot(n,v)),3.);
  float sheen=pow(max(0.,dot(n,normalize(v+l))),28.);
  float rim=pow(max(0.,dot(n,normalize(vec3(.3,.93,-.12)))),22.);
  // White light that adds up to about 1 on the visible sides, so a filament
  // looks like its swatch instead of brighter or tinted.
  float light=.58+.52*key+.28*bounce;
  vec3 c=pigment*light;
  float right=pow(max(0.,dot(n,normalize(vec3(.96,.5,.25)))),12.);
  float left=pow(max(0.,dot(n,normalize(vec3(-.94,.15,.19)))),7.);
  float soft=pow(max(0.,dot(n,normalize(vec3(.8,.17,.79)))),22.);
  // Keep the shine narrow. Spread wide, it turns black filament grey.
  c+=.012*right+.012*left+.006*soft;
  float shine=.08*sheen+.07*rim+.03*edge+.006*pow(bounce,9.);
  c=(c+shine*(.62+.38*body))*occ;
  float faceRim=1.-smoothstep(0.,.46,min(P.z,bodyLength-P.z));
  if(body>.5 && faceRim>.0)c+=.03*edge*faceRim;
  if(body>.5 && r>24. && abs(n.y)<.98)c*=1.+.019*sin(P.z*31.416);
  float noise=grain(gl_FragCoord.xy)-.5;
  c+=noise*(.004+.085*c);
  gl_FragColor=vec4(max(vec3(0.),c),1.);
  #include <colorspace_fragment>
}`
// Flat shading keeps the relief crisp. Only the round drum and the bores are
// smoothed, using their true surface directions.
function makeGeometry({vertices,indices}){
  const shared=new BufferGeometry()
  shared.setAttribute('position',new BufferAttribute(vertices,3))
  shared.setIndex(new BufferAttribute(indices,1))
  const geometry=shared.toNonIndexed()
  geometry.computeVertexNormals()
  const p=geometry.attributes.position.array,n=geometry.attributes.normal.array
  for(let i=0;i<p.length;i+=9){
    if(Math.abs(n[i+2])>.001)continue
    const x=p[i],y=p[i+1]
    let cx=0,cy=0,sign=1
    if(Math.hypot(x,y)<29.95){
      const a=Math.round(Math.atan2(y,x)/SECTOR)*SECTOR
      cx=18*Math.cos(a);cy=18*Math.sin(a);sign=-1
      if(Math.hypot(x-cx,y-cy)>7.25)continue
    }
    if((n[i]*(x-cx)+n[i+1]*(y-cy))*sign<.996*Math.hypot(x-cx,y-cy))continue
    for(let j=i;j<i+9;j+=3){
      const u=p[j]-cx,v=p[j+1]-cy,k=sign/Math.hypot(u,v)
      n[j]=u*k;n[j+1]=v*k;n[j+2]=0
    }
  }
  return geometry
}

const TAU=2*Math.PI,SECTOR=TAU/5
// Yaw, spin about the cylinder's own axis, and roll on the screen.
const poses={studio:[-.69,.30,-.17],side:[0,0,0],flute:[0,SECTOR/2,0],rear:[-TAU/4,0,0]}
const nearest=(from,to)=>to+TAU*Math.round((from-to)/TAU)

export function viewport(canvas,onDrag){
  const scene=new Scene(),unit=new Group(),camera=new PerspectiveCamera(30,1,20,500)
  scene.add(unit)
  camera.position.z=200
  const renderer=new WebGLRenderer({canvas,antialias:true,alpha:true,preserveDrawingBuffer:true})
  const bodyLength={value:73.5}
  const materials=[0,1,2,3].map(i=>new ShaderMaterial({vertexShader,fragmentShader,
    uniforms:{bodyLength,pigment:{value:new Color()},body:{value:i?0:1}}}))
  let pose=poses.studio.slice(),zoom=1,frame=0,tween=0
  const pointers=new Map()

  function draw(){
    frame=0
    const width=canvas.clientWidth,height=canvas.clientHeight
    if(!width||!height)return
    unit.rotation.set(0,pose[0],pose[2],'ZYX')
    unit.rotateX(pose[1])
    unit.rotateY(-TAU/4)
    camera.aspect=width/height
    camera.zoom=zoom*100/Math.hypot(bodyLength.value,60)*Math.min(1,camera.aspect/1.18)
    camera.updateProjectionMatrix()
    renderer.render(scene,camera)
  }
  function invalidate(){frame||=requestAnimationFrame(draw)}
  new ResizeObserver(()=>{
    renderer.setPixelRatio(Math.min(2,devicePixelRatio))
    renderer.setSize(canvas.clientWidth,canvas.clientHeight,false)
    invalidate()
  }).observe(canvas)

  // roll turns the picture so sideways artwork or lettering reads upright.
  function view(name,chamber=0,roll=0){
    cancelAnimationFrame(tween)
    const from=pose,startZoom=zoom,start=performance.now()
    const goal=poses[name].map((v,i)=>nearest(from[i],v+(i===1?chamber*SECTOR:i===2?roll:0)))
    const duration=matchMedia('(prefers-reduced-motion: reduce)').matches?0:360
    const step=now=>{
      const t=duration?Math.min(1,Math.max(0,(now-start)/duration)):1,ease=t*t*(3-2*t)
      pose=from.map((v,i)=>v+(goal[i]-v)*ease)
      zoom=startZoom+((name==='flute'?1.1:1)-startZoom)*ease
      invalidate()
      if(t<1)tween=requestAnimationFrame(step)
    }
    step(start)
  }
  function magnify(factor){
    zoom=Math.max(.5,Math.min(2.6,zoom*factor))
    invalidate()
  }
  function drag(dx,dy){
    cancelAnimationFrame(tween)
    const c=Math.cos(pose[2]),s=Math.sin(pose[2])
    pose=[pose[0]+c*dx-s*dy,pose[1]+s*dx+c*dy,pose[2]]
    invalidate()
    onDrag()
  }
  const spread=()=>{
    const [a,b]=pointers.values()
    return Math.max(1,Math.hypot(a.clientX-b.clientX,a.clientY-b.clientY))
  }
  canvas.addEventListener('pointerdown',e=>{
    canvas.setPointerCapture(e.pointerId)
    pointers.set(e.pointerId,e)
  })
  canvas.addEventListener('pointermove',e=>{
    const last=pointers.get(e.pointerId)
    if(!last)return
    const before=pointers.size>1&&spread()
    pointers.set(e.pointerId,e)
    if(before)return magnify(spread()/before)
    const k=4.6/Math.min(canvas.clientWidth,canvas.clientHeight)
    drag((e.clientX-last.clientX)*k,(e.clientY-last.clientY)*k)
  })
  canvas.addEventListener('lostpointercapture',e=>pointers.delete(e.pointerId))
  canvas.addEventListener('wheel',e=>{
    e.preventDefault()
    magnify(Math.exp(-.0018*Math.max(-300,Math.min(300,e.deltaY))))
  },{passive:false})
  canvas.addEventListener('keydown',e=>{
    const move={ArrowLeft:[-.18,0],ArrowRight:[.18,0],ArrowUp:[0,-.18],ArrowDown:[0,.18]}[e.key]
    if(move){e.preventDefault();drag(...move)}
    else if(e.key==='+'||e.key==='=')magnify(1.16)
    else if(e.key==='-')magnify(1/1.16)
  })
  return {
    view,
    spin(){
      cancelAnimationFrame(tween)
      let last=performance.now()
      const step=now=>{
        pose=[pose[0],pose[1]+(now-last)*.00037,pose[2]]
        last=now
        invalidate()
        tween=requestAnimationFrame(step)
      }
      tween=requestAnimationFrame(step)
    },
    stop:()=>cancelAnimationFrame(tween),
    paint(colors){
      colors.forEach((c,i)=>materials[i].uniforms.pigment.value.set(c))
      invalidate()
    },
    show(parts,lengthMm){
      bodyLength.value=lengthMm
      unit.children.forEach(m=>m.geometry.dispose())
      unit.clear()
      for(const part of parts){
        const mesh=new Mesh(makeGeometry(part),materials[part.ink])
        mesh.position.z=-lengthMm/2
        unit.add(mesh)
      }
      invalidate()
    },
    picture(){draw();return canvas.toDataURL('image/png')},
  }
}
