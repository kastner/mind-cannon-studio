import {test} from 'node:test'
import assert from 'node:assert/strict'
import {unzipSync,strFromU8} from 'fflate'
import {mod,build} from '../tools/engine.mjs'
import {initial,edit,choices,LENGTHS,useEmoji,spellOut} from '../src/model.js'
import {smallEmoji} from '../src/lettering.js'
import {drawEmoji} from '../src/emoji.js'
import {families} from '../src/versions.js'
import {write3MF,printHours} from '../src/threeMF.js'

const {Manifold,Mesh}=mod
const solid=p=>new Manifold(new Mesh({numProp:3,vertProperties:p.vertices,triVerts:p.indices}))
const near=(a,b,by,note)=>assert.ok(Math.abs(a-b)<=by,`${note??''} ${a} should be ${b} ± ${by}`)
const bores=[0,1,2,3,4].map(i=>[18*Math.cos(i*2*Math.PI/5),18*Math.sin(i*2*Math.PI/5)])
const solids=design=>build(design).parts.map(solid)
const plain=edit(initial,-1,{motif:'none',frame:'none',symbol:'none',left:'',right:'',dots:0})

for(const lengthMm of LENGTHS)test(lengthMm+' mm: flat back, straight bores and a loading taper',()=>{
  for(const boreMm of [12.8,13,13.2]){
    const whole=Manifold.union(solids({...plain,lengthMm,boreMm})),{min,max}=whole.boundingBox()
    near(min[2],0,.001);near(max[2],lengthMm,.001)
    assert.equal(whole.decompose().length,1)
    // Measure the opening of each bore from thin slices.
    for(const z of [.002,.6,1.3,30,lengthMm-.01])for(const [x,y] of bores){
      const disk=Manifold.cylinder(.002,8,8,180).translate([x,y,z-.001]),open=disk.subtract(whole).volume()
      near(2*Math.sqrt(open/.002/Math.PI),15-(15-boreMm)*Math.min(z/1.2,1),.02,`z ${z}`)
    }
  }
})
test('nothing but the mouths, hub and flutes is cut into the back',()=>{
  const [body]=solids({...initial,colors:['#000000'],...Object.fromEntries(Object.keys(initial).filter(k=>k.endsWith('Ink')).map(k=>[k,0]))})
  const post=(h,r)=>([x,y])=>Manifold.cylinder(h,r,r,180).translate([x,y,0]),turn=Math.PI/5
  const flutes=bores.map(([x,y])=>[(x*Math.cos(turn)-y*Math.sin(turn))*32/18,(x*Math.sin(turn)+y*Math.cos(turn))*32/18])
  const open=Manifold.union([...bores.map(post(1.6,7.51)),...flutes.map(post(1.6,8.6)),post(1.6,5.5)([0,0])])
  near(Manifold.cylinder(1.6,28,28,360).subtract(open).subtract(body).volume(),0,.01)
})
test('the longer body only adds a straight section',()=>{
  const [long]=solids(plain),[short]=solids({...plain,lengthMm:62.1})
  near(long.trimByPlane([0,0,-1],-30).subtract(short).volume(),0,.3)
  near(long.trimByPlane([0,0,1],42).translate([0,0,-11.4]).subtract(short).volume(),0,.3)
  near(long.volume()-short.volume(),11.4*short.slice(30).area(),.2)
})
test('filaments never overlap and leave one connected body',()=>{
  const designs=[initial,
    edit({...initial,colors:['#000000','#ff0000','#ffffff','#0000ff']},-1,{frameInk:2,symbolInk:3,leftInk:-1,rightInk:0,dotsInk:2}),
    edit(initial,-1,{motif:'owl',motifPair:true,motifTurn:20,frame:'vines',framePair:true,symbol:'star',lit:-2,textTurn:0,left:'WWWWWWWW',right:'#♥&?',textScale:150}),
    edit(edit(initial,1,{symbol:'moon',lit:0}),3,{motif:'none',frame:'none',symbol:'paw',lit:0b10101,etch:false}),
    edit({...initial,lengthMm:62.1,colors:['#c52c18']},-1,{motifInk:0,frameInk:0,symbolInk:0,leftInk:0,rightInk:0,dotsInk:0,motifShift:19,motifScale:160,frameShift:-19})]
  for(const d of designs){
    const {parts,volume}=build(d),all=parts.map(solid),whole=Manifold.union(all)
    assert.deepEqual(parts.map(p=>p.ink),[...new Set(parts.map(p=>p.ink))].sort())
    assert.ok(all.every(s=>s.status()==='NoError'))
    near(whole.volume(),volume,.002)
    assert.equal(whole.decompose().length,1)
  }
})
test('dots sit flush in the back, one more on each chamber',()=>{
  const [body,dots]=solids(edit(plain,-1,{dots:-1}))
  const pieces=dots.decompose().map(s=>s.boundingBox())
  assert.equal(pieces.length,15)
  for(const {min,max} of pieces){
    near(min[2],0,.001);near(max[2],.52,.001)
    assert.ok(Math.hypot(...max)<10.3)
  }
  const counts=[0,0,0,0,0]
  for(const {min,max} of pieces)counts[(Math.round(Math.atan2(min[1]+max[1],min[0]+max[0])/(2*Math.PI/5))+5)%5]++
  assert.deepEqual(counts,[1,2,3,4,5])
  near(body.intersect(dots).volume(),0,.001)
})
test('engraved letters cut in, colored ones stand out',()=>{
  const base=edit(plain,-1,{left:'MIND'}),none=solids(plain)[0].volume(),[cut]=solids(edit(base,-1,{leftInk:-1})),filled=solids(base)
  assert.ok(cut.volume()<none-1)
  assert.equal(filled.length,2)
  assert.ok(filled[0].volume()+filled[1].volume()>none+1)
})
test('every small letter prints, in both directions',()=>{
  for(const [left,right] of [['abcdefgh','ijklmnop'],['qrstuvwx','yz']])for(const textTurn of [0,-90])for(const textScale of [50,100,150])
    build(edit(plain,-1,{left,right,textTurn,textScale}))
})
test('emoji print on the flutes and as motifs',()=>{
  for(let i=0;i<smallEmoji.length;i+=8)for(const textTurn of [0,-90])
    build(edit(plain,-1,{left:smallEmoji.slice(i,i+4).join(''),right:smallEmoji.slice(i+4,i+8).join(''),textTurn}))
  useEmoji(drawEmoji)
  for(const motifScale of [30,67,160])
    build(spellOut(['💀','🐙','⚔','👩‍🚀','❤'].reduce((d,motif,i)=>edit(d,i,{motif}),edit(plain,-1,{motifScale}))))
})
test('a motif may cover its frame, and built-in shapes work at every size',()=>{
  assert.equal(build(edit(initial,-1,{motif:'flower',motifScale:100,frame:'vines',frameScale:20})).parts.length,2)
  for(const [name,...sizes] of [['motif',20,160],['frame',20,160],['symbol',40,100]])for(const kind of Object.keys(choices[name]))for(const size of sizes)
    build(edit(plain,-1,{[name]:kind,[name+'Scale']:size,lit:1}))
})
test('versions of a motif print at every size',()=>{
  for(const [family,{order}] of Object.entries(families))for(const size of [20,67,160])for(const picked of new Set([order.slice(0,5),order.slice(5)]))
    build(picked.reduce((d,n,i)=>edit(d,i,{motif:family+'-'+n}),edit(plain,-1,{motifScale:size})))
  // The lit side of the moon grows from new to full and shrinks again.
  const v=families.moon.order.map(n=>solids(edit(plain,-1,{motif:'moon-'+n,motifScale:100}))[1].volume())
  for(const i of [1,2,3,4])assert.ok(v[i]>v[i-1])
  for(const i of [1,2,3])near(v[i],v[8-i],.5)
})
test('a drawing with nothing to print is reported and the next build works',()=>{
  const hair=[[[0,0],[9,9],[9,9.01]]]
  assert.throws(()=>build(edit(initial,-1,{motif:'custom',motifArt:hair})),/too fine/)
  assert.equal(build(initial).parts.length,2)
})
test('print times are close to the slicer',()=>{
  const hours=d=>printHours(build(d).parts,d.lengthMm)
  // Bambu Studio: 12 h 2 min with 248 swaps, and about 3 to 3.5 h in one color.
  assert.ok(Math.abs(hours(initial)-12)<.5)
  assert.ok(Math.abs(hours({...plain,colors:['#000000'],motifInk:0,frameInk:0,symbolInk:0,leftInk:0,rightInk:0,dotsInk:0,lengthMm:62.1})-3.4)<.1)
})
test('the 3MF is one aligned Bambu Studio project with the tested settings',()=>{
  const d={...initial,title:'A <b> & "c"',lengthMm:62.1},{parts}=build(d),files=unzipSync(write3MF(parts,d)),text=k=>strFromU8(files[k])
  const model=text('3D/3dmodel.model'),settings=JSON.parse(text('Metadata/project_settings.config'))
  assert.match(model,/unit="millimeter"/)
  assert.match(model,/<metadata name="Title">A &lt;b&gt; &amp; &quot;c&quot;</)
  assert.equal(model.match(/<component /g).length,2)
  for(const [i,part] of parts.entries()){
    const body=model.split(`<object id="${i+1}"`)[1].split('</object>')[0]
    const points=[...body.matchAll(/<vertex x="(.+?)" y="(.+?)" z="(.+?)"/g)].flatMap(m=>m.slice(1).map(Number))
    assert.deepEqual(new Float32Array(points),part.vertices)
    assert.equal(body.match(/<triangle /g).length,part.indices.length/3)
  }
  assert.deepEqual(settings.filament_colour,['#000000','#C52C18'])
  for(const [key,value] of Object.entries({wall_loops:'4',wall_generator:'classic',sparse_infill_density:'15%',layer_height:'0.2',curr_bed_type:'High Temp Plate',enable_prime_tower:'1'}))
    assert.equal(settings[key],value)
  assert.deepEqual([...text('Metadata/layer_config_ranges.xml').matchAll(/min_z="(.+?)" max_z="(.+?)".*?>([\d.]+)</g)].map(m=>m.slice(1)),
    [['0','1.80','0.16'],['61.20','62.10','0.18']])
  const one=unzipSync(write3MF(parts.slice(0,1),d))
  assert.equal(JSON.parse(strFromU8(one['Metadata/project_settings.config'])).enable_prime_tower,'0')
})
