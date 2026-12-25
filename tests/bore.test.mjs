import test from 'node:test'
import assert from 'node:assert/strict'
import {make,mod} from '../tools/engine.mjs'
import {initial,validate,DEFAULT_BORE_MM} from '../src/model.js'
import {encode,decode,forSharing} from '../src/share.js'

const plain={...initial,motif:'none',frame:'none',dots:false,paw:false,lettering:false}
const near=(a,b,t=.003)=>assert.ok(Math.abs(a-b)<t,`${a} expected ${b}`)
function check(mesh,volume,sections,lengthMm=62.1){
  const solid=new mod.Manifold(new mod.Mesh({numProp:3,vertProperties:mesh.vertices,triVerts:mesh.indices}))
  try{
    assert.equal(solid.status(),'NoError')
    const pieces=solid.decompose()
    pieces.forEach(p=>p.delete())
    assert.equal(pieces.length,1)
    if(volume)near(solid.volume(),volume,volume*.0002)
    near(solid.boundingBox().min[2],0)
    near(solid.boundingBox().max[2],lengthMm)
    for(const [z,diameter] of sections){
      const section=solid.slice(z),loops=section.toPolygons()
      section.delete()
      for(let i=0;i<5;i++){
        const a=i*2*Math.PI/5,x=18*Math.cos(a),y=18*Math.sin(a)
        const rings=loops.map(loop=>loop.map(([u,v])=>Math.hypot(u-x,v-y)))
          .filter(r=>Math.max(...r)<10.1).sort((a,b)=>a[0]-b[0])
        // Sample the curved seat profile from the unmodified core.
        const seats={.001:[8.149,9.811],.35:[8.015,9.945],.7:[8.017,9.943],1.319:[8.393,9.567]}
        const expected=[diameter/2,...(seats[z]??[])]
        assert.equal(rings.length,expected.length)
        rings.forEach((r,j)=>r.forEach(v=>near(v,expected[j])))
      }
    }
  }finally{solid.delete()}
}
for(const [boreMm,volume] of [[12.8,114650.77],[13,113399.53],[13.6,109529.65]]){
  test('Preview and export preserve five straight bores and seats at '+boreMm,()=>{
    const d={...plain,boreMm}
    const sections=[.001,.35,.7,1.319,1.321,17.99,18,18.01,19,22,40,62.099]
      .map(z=>[z,boreMm+(14.2-boreMm)*Math.max(0,1-z/.7)])
    check(make(d).meshes[0],volume,sections)
    check(make(d,true).parts[0],volume,sections)
    const long={...d,lengthMm:73.5}
    const extended=[...sections,[30,boreMm],[38,boreMm],[65,boreMm],[73.499,boreMm]]
    check(make(long).meshes[0],null,extended,73.5)
    check(make(long,true).parts[0],null,extended,73.5)
  })
}
test('Legacy files and links keep stepped chambers and trim',()=>{
  const {boreMm,...old}=plain
  assert.equal(boreMm,DEFAULT_BORE_MM)
  for(const trim of [-10,0,7]){
    const legacy={...old,v:7,trim}
    const d=validate(legacy)
    assert.deepEqual(d,{...plain,boreMm:null,trim})
    assert.deepEqual(decode(encode(legacy)),d)
    if(!trim)check(make(d).meshes[0],109126.04,[[2,12.8],[17,12.8],[35,14]])
    for(const item of [d,{...plain,boreMm:13.35}]){
      assert.deepEqual(validate(JSON.parse(JSON.stringify(item))),item)
      assert.deepEqual(decode(encode(forSharing(item))),item)
    }
  }
  for(const boreMm of [12.75,13.01,13.65,'13',undefined])assert.throws(()=>validate({...initial,boreMm}))
})

test('Stock and long bodies share the rear 19 mm, including trimmed stepped bores',()=>{
  for(const boreMm of [13,null]){
    const d={...plain,boreMm,trim:boreMm?0:7}
    const objects=[],keep=s=>{objects.push(s);return s}
    try{
      const [stock,long]=[62.1,73.5].map(lengthMm=>{
        const m=make({...d,lengthMm},true).parts[0]
        if(!boreMm&&lengthMm===73.5)check(m,null,[[.7,12.87],[17,12.87],[19,14.07],[35,14.07],[73.49,14.07]],lengthMm)
        const solid=keep(new mod.Manifold(new mod.Mesh({numProp:3,vertProperties:m.vertices,triVerts:m.indices})))
        return keep(solid.trimByPlane([0,0,-1],-19))
      })
      near(keep(stock.subtract(long)).volume(),0,.0001)
      near(keep(long.subtract(stock)).volume(),0,.0001)
    }finally{objects.reverse().forEach(s=>s.delete())}
  }
})

test('Version 8 restores stock length and both lengths round-trip with either bore',()=>{
  const {lengthMm,...v8}=initial
  assert.equal(lengthMm,62.1)
  for(const boreMm of [null,13.35]){
    const old={...v8,v:8,boreMm,trim:boreMm?0:-4}
    const stock={...old,v:9,lengthMm:62.1}
    assert.deepEqual(validate(old),stock)
    assert.deepEqual(decode(encode(old)),stock)
    for(const lengthMm of [62.1,73.5]){
      const d={...stock,lengthMm}
      assert.deepEqual(validate(JSON.parse(JSON.stringify(d))),d)
      assert.deepEqual(decode(encode(forSharing(d))),d)
    }
  }
  assert.throws(()=>validate({...initial,lengthMm:70}))
})

test('Long panels, lettering and flute symbols translate without scaling',()=>{
  const d={...initial,fluteMark:'star',leftInk:2,rightInk:1,dots:false}
  const stock=make({...d,lengthMm:62.1}).meshes.slice(1)
  const long=make({...d,lengthMm:73.5}).meshes.slice(1)
  assert.equal(stock.length,long.length)
  assert.ok(stock.length>=15)
  for(const [i,m] of stock.entries()){
    const extended=long[i]
    assert.equal(m.role,extended.role)
    assert.equal(m.vertices.length,extended.vertices.length)
    for(let j=0;j<m.vertices.length;j++)
      near(extended.vertices[j],m.vertices[j]+(j%3===2?5.7:0),.00001)
  }
})
