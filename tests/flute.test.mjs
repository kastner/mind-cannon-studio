import test from 'node:test'
import assert from 'node:assert/strict'
import {mod,art} from '../tools/engine.mjs'
import {fluteSolids,cleanText,orderedPaw} from '../src/flute.js'

function withFlute(check){
  const owned=[],keep=object=>(owned.push(object),object),cache=new Map()
  try{
    check(row=>fluteSolids(mod,keep,art,row,cache),solid=>solid?.decompose().map(keep)??[],keep)
  }finally{
    for(const obj of owned.reverse())obj.delete()
  }
}

test('Lettering accepts the supported glyphs, keeps spaces and limits each side to eight',()=>{
  assert.equal(cleanText("fóx 42 #!"),'FOX 42 #')
  assert.equal(cleanText("a@;*猫b—c’s❤"),"AB-C'S♥")
  assert.equal(cleanText('   '),'   ')
  for(const s of ['ABCDEFGH','IJKLMNOP','QRSTUVWX','YZ012345','6789.-,♥',"?&/'#! +"])
    assert.equal(cleanText(s),s)
})

test('Letters and punctuation form closed cutters within the constant-radius section of the flute',()=>{
  withFlute((make,split)=>{
    assert.deepEqual(make({left:'  '}),{cuts:null,ink:null})
    for(const [left,right,n] of [['ABCDEFGH','IJKLMNOP',16],['QRSTUVWX','YZ012345',16],['6789.-,♥',"?&/'#! +",17],['♥♥♥♥♥♥♥♥','WWWWWWWW',16]]){
      const {cuts,ink}=make({left,right})
      assert.equal(ink,null)
      assert.equal(cuts.status(),'NoError')
      const parts=split(cuts)
      assert.equal(parts.length,n)
      assert.ok(parts.every(part=>part.volume()>.15))
      const {min,max}=cuts.boundingBox()
      assert.ok(min[2]>2 && max[2]<45.7)
    }
  })
})

test('Original MIND and CANNON positions match the sample with five independent toe counts',()=>{
  withFlute((make,split,keep)=>{
    for(const [i,toes] of [4,10,14,27,31].entries()){
      const {cuts,ink}=make({left:'MIND',right:'CANNON',paw:true,toes,engrave:true})
      const {min,max}=cuts.boundingBox()
      assert.ok(Math.abs(min[2]-4.357)<.02 && Math.abs(max[2]-45.374)<.02)
      assert.equal(split(ink).length,i+2)
      assert.equal(split(cuts).length,14-i)
      assert.ok(keep(cuts.intersect(ink)).isEmpty())
    }
  })
})

test('Every mask inlays only its chosen toes and optionally engraves the others',()=>{
  assert.deepEqual(orderedPaw(art.paw),orderedPaw([...art.paw].reverse()))
  const expectedZ=[-3.05,-1.66,0,1.66,3.05].map(x=>31.05-1.67-x*.82)
  withFlute((make,split)=>{
    for(let toes=0;toes<32;toes++){
      const {cuts,ink}=make({paw:true,toes,engrave:true})
      const filled=split(ink),engraved=split(cuts)
      assert.equal(filled.length+engraved.length,6)
      for(const [bit,z] of expectedZ.entries()){
        const parts=toes&(1<<bit)?filled:engraved
        assert.ok(parts.some(part=>{
          const {min,max}=part.boundingBox()
          return max[2]-min[2]<1.1 && Math.abs((min[2]+max[2])/2-z)<.015
        }))
      }
      assert.equal(make({paw:true,toes,engrave:false}).cuts,null)
    }
  })
})

const rect=(x0,y0,x1,y1)=>[[x0,y0],[x1,y0],[x1,y1],[x0,y1]]
test('A custom flute mark follows the printed curvature, with holes and axes intact',()=>{
  withFlute((make,split,keep)=>{
    const mark=[rect(-3,-2,2,2),rect(.2,.3,1.6,1.5).reverse()]
    const {cuts,ink}=make({paw:true,mark})
    assert.equal(cuts,null)
    assert.equal(ink.status(),'NoError')
    assert.equal(ink.genus(),1)
    assert.equal(split(ink).length,1)
    // Invert chamber 1's rotation and probe the expected X/Y positions in
    // the drawing along the local radius. Increasing drawing X decreases Z.
    const local=keep(ink.rotate([0,0,-36]))
    const probe=(x,y)=>{
      const at=r=>[32-r*Math.cos(y/7),r*Math.sin(y/7),31.05-1.67-x]
      return local.rayCast(at(9),at(6))
    }
    assert.equal(probe(1,1).length,0)
    assert.equal(probe(-1,1).length,2)
    assert.equal(probe(1,-1).length,2)
    assert.equal(probe(2.5,1).length,0)
    assert.equal(probe(-2.5,1).length,2)
    const hits=probe(-1,0)
    assert.equal(hits.length,2)
    assert.ok(Math.abs(hits[0].position[0]-(32-8.22))<1e-5)
    assert.ok(Math.abs(hits[1].position[0]-(32-6.84))<1e-5)
  })
})

test('Flute replacements stay separate from long inscriptions and cache by shape and position',()=>{
  withFlute((make,split,keep)=>{
    const mark=[rect(-3.15,-2.65,3.15,2.65)]
    const row={left:'WWWWWWWW',right:'WWWWWWWW',paw:true,mark}
    const {cuts,ink}=make(row)
    assert.ok(keep(cuts.intersect(ink)).isEmpty())
    assert.equal(make({...row,mark:structuredClone(mark)}).ink,ink)
    const other=make({...row,mark:[rect(-3,-1,-1,1),rect(1,-1,3,1)]})
    assert.equal(other.cuts,cuts)
    assert.equal(split(other.ink).length,2)
    assert.ok(other.ink.volume()<ink.volume())
    const shifted=make({...row,left:'A',right:'B'})
    assert.ok(Math.abs(shifted.ink.boundingBox().min[2]-ink.boundingBox().min[2])>1)
    const crest=art.bear.map(path=>path.map(([x,y])=>[x*.28,y*.28]))
    const detailed=make({...row,mark:crest})
    assert.equal(detailed.ink.status(),'NoError')
    assert.ok(keep(detailed.cuts.intersect(detailed.ink)).isEmpty())
  })
})

test('Hidden SVG paths leave the text and omit the paw, while malformed or tiny marks fail cleanly',()=>{
  withFlute((make,split)=>{
    const row={paw:true,left:'HI',toes:4}
    const {cuts,ink}=make(row)
    assert.equal(split(ink).length,2)
    assert.equal(make({...row,mark:null}).ink,ink)
    const letters=make({...row,paw:false,mark:[rect(-1,-1,1,1)]})
    assert.equal(letters.ink,null)
    assert.ok(letters.cuts.volume()<cuts.volume())
    assert.deepEqual(make({...row,mark:[]}),letters)
    for(const mark of [{},[[]],[[[0,0],[1,0],[NaN,1]]],[rect(0,0,4,1)],
      [rect(0,0,1,1).reverse()],[rect(0,0,.05,.05)],[rect(-2,0,2,.08)]]){
      assert.throws(()=>make({...row,mark}),/flute SVG/i)
    }
    assert.equal(make({...row,mark:[rect(-1,-1,1,1)]}).ink.status(),'NoError')
  })
})
