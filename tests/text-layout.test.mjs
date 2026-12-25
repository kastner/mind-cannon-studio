import test from 'node:test'
import assert from 'node:assert/strict'
import {art,make,mod} from '../tools/engine.mjs'
import {caption,fluteSolids} from '../src/flute.js'
import {initial} from '../src/model.js'

const span=(loop,i)=>Math.max(...loop.map(p=>p[i]))-Math.min(...loop.map(p=>p[i]))
const middle=(loop,i)=>(Math.max(...loop.map(p=>p[i]))+Math.min(...loop.map(p=>p[i])))/2
const close=(x,y)=>assert.ok(Math.abs(x-y)<1e-6,`${x} differs from ${y}`)

test('Vertical turns each glyph toward the bear, keeps reading order, and preserves the two word slots',()=>{
  const vertical={textTurn:-90}
  const {center,sides:[[first,second],[last]]}=caption('II','I',vertical)
  assert.ok(span(first,0)>span(first,1))
  close(middle(first,1),middle(second,1))
  assert.ok(middle(first,0)<middle(second,0)&&middle(second,0)<center&&center<middle(last,0))
  // In a capital L the stem is left of the foot. Its cap should point
  // to the left end of the flute at -90°, and to the right at +90°.
  for(const angle of [-90,90]){
    const [stem,foot]=caption('L','',{textTurn:angle}).sides[0]
    assert.equal(Math.sign(middle(stem,0)-middle(foot,0)),Math.sign(angle))
  }
  const [a,b]=caption('II','I',{...vertical,textMode:'words'}).sides[0]
  close(middle(a,0),middle(b,0))
  assert.ok(middle(a,1)<middle(b,1))
})

test('Both sides resize, including vertical lettering in a full flute',()=>{
  for(const textTurn of [0,-90,90,180]){
    const layout=textScale=>caption('MIND','CANNON',{textTurn,textScale})
    for(const i of [0,1]){
      const height=n=>span(layout(n).sides[i].flat(),1)
      assert.ok(height(50)<height(100)&&height(100)<height(150))
    }
  }
  assert.equal(caption('MIND','CANNON',{textTurn:-90}).thin,false)
  assert.equal(caption('MIND','CANNON',{textTurn:-90,textMode:'words'}).thin,true)
})

test('Long, spaced and empty inscriptions stay in the flute and clear the symbol at arbitrary angles',()=>{
  for(const textMode of ['letters','words'])for(const textScale of [50,100,150])
    for(const textTurn of [-180,-135,-90,-32,0,1,37,89,90,127,180])
      for(const [left,right] of [['♥♥♥♥♥♥♥♥','QQQ,WWWW'],['I      I','  '],['','A!# / 1']]){
        const {center,sides}=caption(left,right,{textMode,textScale,textTurn})
        assert.ok(center>=-14.45+3.9&&center<=28.8-3.9)
        for(const [i,side] of sides.entries()){
          assert.equal(!!side.length,!![left,right][i].trim())
          for(const loop of side)for(const [x,y] of loop){
            assert.ok(x>=-14.45001&&x<=28.80001&&Math.abs(y)<=4.00001)
            assert.ok(i?x>center+3.9:x<center-3.9)
          }
        }
      }
})

test('Size, angle and mode produce distinct curved inlays and update the live preview',()=>{
  const owned=[],keep=o=>(owned.push(o),o),cache=new Map()
  const base={...initial,motif:'none',frame:'none',dots:false,paw:false,leftInk:1,rightInk:-1}
  const styles=[{}, {textTurn:-90}, {textTurn:-90,textScale:85}, {textTurn:8}, {textTurn:8,textMode:'words'}]
  try{
    const words=new Set(),previews=new Set()
    for(const style of styles){
      const row={...base,...style}
      const {inlays,cuts}=fluteSolids(mod,keep,art,row,cache)
      const left=inlays[0][1]
      assert.equal(left.decompose().map(keep).length,4)
      assert.equal(cuts.decompose().map(keep).length,6)
      assert.ok(keep(left.intersect(cuts)).isEmpty())
      words.add(left)
      previews.add(make(row).meshes[0].key)
    }
    assert.equal(words.size,styles.length)
    assert.equal(previews.size,styles.length)
  }finally{for(const o of owned.reverse())o.delete()}
})

test('The export retains all 50 vertical letters across five chambers',()=>{
  const d={...initial,motif:'none',frame:'none',paw:false,dots:false,
    textTurn:-90,leftInk:2,rightInk:2}
  const {parts}=make(d,true)
  assert.equal(parts.length,2)
  const letters=parts[1]
  assert.equal(letters.color,d.colors[2])
  const solid=new mod.Manifold(new mod.Mesh({
    numProp:3,vertProperties:letters.vertices,triVerts:letters.indices
  }))
  const pieces=solid.decompose()
  try{
    assert.equal(solid.status(),'NoError')
    assert.equal(pieces.length,50)
    assert.ok(pieces.every(s=>s.volume()>1))
  }finally{
    for(const piece of pieces)piece.delete()
    solid.delete()
  }
})
