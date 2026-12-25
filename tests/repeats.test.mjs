import test from 'node:test'
import assert from 'node:assert/strict'
import {initial,validate,rows,changes,fields,sequence,transform,importedFrame} from '../src/model.js'
import {encode,decode,forSharing} from '../src/share.js'
import {make,art,mod} from '../tools/engine.mjs'

const edit=(d,i,patch)=>({...d,...changes(d,i,patch)})
test('Original links upgrade without changing the printed pattern or disabled details',()=>{
  const legacy={v:1,title:'Mind Cannon',motif:'bear',frame:'vines',scale:100,turn:0,flip:false,
    pair:false,offset:0,panels:31,marks:true,dots:true,trim:0,colors:initial.colors,custom:null}
  assert.deepEqual(decode(encode(legacy)),{...initial,boreMm:null})
  const off=decode(encode({...legacy,marks:false}))
  assert.equal(off.paw,false)
  assert.ok(rows(off).every(r=>!r.left&&!r.right))
  assert.deepEqual(rows(off).map(r=>r.pips),[1,2,3,4,5])
})

test('A single property can be varied without unlinking the rest of the artwork',()=>{
  const d={...initial,step:60,pips:-3,left:'NO #',right:'ROSE'}
  assert.deepEqual(rows(d).map(r=>r.turn),[0,60,120,-180,-120])
  const next=edit(edit(d,2,{toes:1,right:'STAR',turn:0,frame:'none'}),-1,{left:'MIND',frame:'moonvine'})
  assert.deepEqual(rows(next).map(r=>r.pips),[1,2,1,4,5])
  assert.deepEqual(rows(next).map(r=>r.right),['ROSE','ROSE','STAR','ROSE','ROSE'])
  assert.deepEqual(rows(next).map(r=>r.turn),[0,60,0,-180,-120])
  assert.ok(rows(next).every(r=>r.frame==='moonvine'))
  assert.deepEqual(rows(d).map(r=>r.left),['NO 1','NO 2','NO 3','NO 4','NO 5'])
  assert.deepEqual(rows(edit(next,-1,{toes:-2})).map(r=>r.toes),[...sequence].reverse())
  assert.deepEqual(rows({...initial,motif:'paw',motifToes:-1}).map(r=>transform(r,art).loops.length),[2,3,4,5,6])
  assert.deepEqual(decode(encode(next)),next)
  assert.deepEqual(Object.keys(fields).filter(k=>next.overrides[2][k]!=null).sort(),['right','toes','turn'])
})
const sketch=[
  [[-8,-2],[-4,-2],[-4,2],[-8,2]],
  [[-2,-2],[2,-2],[2,2],[-2,2]],
  [[4,-2],[8,-2],[8,2],[4,2]]
]
test('Visibility follows SVG paths without rescaling remaining shapes or leaking unused uploads',()=>{
  let d={...initial,motif:'custom',custom:sketch,motifMasks:[1,31,21],frame:'custom',
    frameArt:importedFrame(sketch),frameMasks:[21,21,21],fTurn:17,fFlip:true,fScale:140}
  const panels=rows(d).map(a=>transform(a,art).loops)
  const frames=rows(d).map(a=>transform(a,art,true).loops)
  assert.deepEqual(panels.map(a=>a.length),[3,1,2,1,2])
  assert.deepEqual(frames.map(a=>a.length),[3,0,3,0,3])
  assert.deepEqual(panels[0][1],panels[1][0])
  assert.deepEqual(frames[0],frames[4])
  d=edit(d,2,{frame:'custom',frameArt:art.vines,frameMasks:[],motif:'none'})
  const shared=forSharing(d)
  assert.deepEqual(decode(encode(shared)),shared)
  const removed=forSharing(edit(d,-1,{motif:'none',frame:'vines'}))
  assert.equal(removed.custom,null)
  assert.equal(removed.frameArt,null)
  assert.equal(removed.overrides[2].frameArt,undefined)
  validate(removed)
  for(const delta of [{left:'123456789'},{motifMasks:[32,1,2]},{pawInk:5},{toes:32},{pips:-4},
     {overrides:[{trim:50},{},{},{},{}]},{overrides:[{paw:false}]}]){
    assert.throws(()=>validate({...d,...delta}))
  }
})

test('Custom outlines, stepped motifs, all four swatches, lettering and counts survive 3MF separation',()=>{
  let d={...initial,turn:18,step:28,frame:'custom',frameArt:art.vines,frameMasks:art.vines.map((_,i)=>i?31:21),
    left:'BEAR',right:'NO #',pips:-3,colors:['#202536','#8899ee','#f9b163','#5fcecc']}
  d=edit(edit(d,1,{toes:17,pawInk:2,motif:'owl',frameInk:1}),3,{paw:false,left:'WILD',right:'FLOWER',motif:'paw',motifToes:0})
  const preview=make(d)
  assert.ok(preview.meshes.some(m=>m.role===3))
  const result=make(d,true)
  assert.deepEqual(result.parts.map(p=>p.color),d.colors)
  for(const part of result.parts){
    const m=new mod.Manifold(new mod.Mesh({numProp:3,vertProperties:part.vertices,triVerts:part.indices}))
    assert.equal(m.status(),'NoError')
    assert.ok(m.volume()>0)
    if(part.color===d.colors[3]){
      const pips=m.slice(.1)
      assert.equal(pips.numContour(),1+2+3+0+5)
      pips.delete()
    }
    m.delete()
  }
})

test('Editing one path keeps untouched frame contours compact and lossless in links',()=>{
  const d={...initial,frame:'custom',frameArt:art.vines,frameMasks:art.vines.map((_,i)=>i===3?17:31)}
  assert.ok(encode(d).length<1000)
  const edited=structuredClone(d)
  edited.frameArt[0][0][1]+=.01
  for(const item of [d,edited])assert.deepEqual(decode(encode(item)),item)
})
