import test from 'node:test';
import assert from 'node:assert/strict';
import { strFromU8, unzipSync } from 'fflate';
import { write3MF } from '../src/threeMF.js';

const colors = ['#191a25', '#0085d5', '#ffcd26', '#ffffff'];
function tetra(color, index) {
  const x = index * 5;
  return {
    name: `Color ${index + 1} & <leaf>`, color,
    vertices: new Float32Array([x, 0, 0, x+4, 0, 0, x, 4, 0, x, 0, 1.32123456]),
    indices: new Uint32Array([0, 2, 1, 0, 1, 3, 0, 3, 2, 1, 2, 3]),
  };
}

for (const count of [1, 2, 3, 4]) {
  test(`3MF carries ${count} aligned volumes as one printable object`, () => {
    const parts = colors.slice(0, count).map(tetra);
    const bytes = write3MF(parts, 'MIND 🌙 <&> "sample"\u0000');
    const files = unzipSync(bytes);
    const read = name => strFromU8(files[name]);
    const model = read('3D/3dmodel.model');
    const meta = read('Metadata/model_settings.config');
    const profile = JSON.parse(read('Metadata/project_settings.config'));
    assert.match(read('_rels/.rels'), /Target="\/3D\/3dmodel.model"/);
    assert.match(read('[Content_Types].xml'), /3dmanufacturing-3dmodel/);
    assert.match(model, /MIND 🌙 &lt;&amp;&gt; &quot;sample&quot;/);
    assert.match(meta, /Color 1 &amp; &lt;leaf&gt;/);
    assert.ok(!model.includes('\u0000'));
    assert.equal(model.match(/<item /g).length, 1);
    assert.equal(model.match(/<component /g).length, count);
    assert.equal(model.match(/<triangle /g).length, count * 4);
    assert.deepEqual(profile.filament_colour, parts.map(p => p.color.toUpperCase()));
    assert.equal(profile.flush_volumes_matrix.length, count * count);
    assert.equal(profile.enable_prime_tower, count > 1 ? '1' : '0');
    assert.equal(profile.wall_loops,"4")
    assert.equal(profile.wall_generator,"classic")
    assert.equal(profile.reduce_crossing_wall,"1")
    assert.equal(profile.layer_height,"0.2")
    assert.equal(profile.initial_layer_print_height, '0.2');
    assert.match(read('Metadata/layer_config_ranges.xml'), /max_z="1.80"><option opt_key="layer_height">0.16/);
    assert.deepEqual(profile.filament_start_gcode, parts.map(() => ''));
    assert.deepEqual(profile.filament_end_gcode, parts.map(() => ''));
    assert.equal(profile.initial_layer_line_width, '0.5');
    assert.ok(!Object.keys(files).some(k => k.includes('gcode')));
    const positions = Array.from(model.matchAll(/<vertex x="([^"]+)" y="([^"]+)" z="([^"]+)"/g))
      .flatMap(match => match.slice(1).map(Number));
    assert.deepEqual(new Float32Array(positions), new Float32Array(parts.flatMap(p => [...p.vertices])));
    parts.forEach(({ color }, i) => {
      assert.ok(model.includes(`displaycolor="${color.toUpperCase()}"`));
      assert.ok(model.includes(`pindex="${i}"`));
      assert.ok(model.includes(`<component objectid="${i+1}"/>`));
      assert.ok(meta.includes(`key="extruder" value="${i+1}"`));
    });
  });
}

test('invalid mesh input is rejected before encoding', () => {
  const parts = colors.map(tetra);
  assert.throws(() => write3MF([]));
  assert.throws(() => write3MF([...parts, parts[0]]));
  assert.throws(() => write3MF([{ ...parts[0], color: 'blue' }]));
  assert.throws(() => write3MF([{ ...parts[0], vertices: [NaN, 0, 1] }]));
  assert.throws(() => write3MF([{ ...parts[0], indices: [1, 2, 4] }]));
});

test('Both lengths sit at bed center with seat and top layer overrides',()=>{
  for(const lengthMm of [62.1,73.5]){
    const files=unzipSync(write3MF([tetra(colors[0],0)],'Cylinder',lengthMm))
    const ranges=strFromU8(files['Metadata/layer_config_ranges.xml'])
    assert.ok(ranges.includes('min_z="0" max_z="1.80"><option opt_key="layer_height">0.16'))
    const top=lengthMm===62.1?'61.20" max_z="62.10':'72.60" max_z="73.50'
    assert.ok(ranges.includes('min_z="'+top+'"><option opt_key="layer_height">0.18'))
    assert.match(strFromU8(files['3D/3dmodel.model']),/transform="1 0 0 0 1 0 0 0 1 128 128 0"/)
  }
})
