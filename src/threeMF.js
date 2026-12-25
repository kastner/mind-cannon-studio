import {strToU8,zipSync} from 'fflate'

const XML='<?xml version="1.0" encoding="UTF-8"?>'
const BED='High Temp Plate'
// Bambu Studio only reads the print settings from projects it recognizes.
const FORMAT='02.09.02.65'
const escape=text=>text.replace(/[^\x20-\uD7FF\uE000-\uFFFD\u{10000}-\u{10FFFF}]/gu,' ')
  .replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')
const nameOf=i=>i?'Color '+(i+1):'Cylinder'
const tag=(key,value)=>`<metadata key="${key}" value="${value}"/>`

function triples(values,write){
  const lines=[]
  for(let i=0;i<values.length;i+=3)lines.push(write(values[i],values[i+1],values[i+2]))
  return lines.join('\n')
}
// Nine significant digits keep every 32-bit coordinate exact.
const mesh=({vertices,indices},i)=>`<object id="${i+1}" type="model" name="${nameOf(i)}" pid="6" pindex="${i}"><mesh><vertices>
${triples(vertices,(x,y,z)=>`<vertex x="${+x.toPrecision(9)}" y="${+y.toPrecision(9)}" z="${+z.toPrecision(9)}"/>`)}
</vertices><triangles>
${triples(indices,(a,b,c)=>`<triangle v1="${a}" v2="${b}" v3="${c}"/>`)}
</triangles></mesh></object>`

const model=(parts,title)=>`${XML}
<model unit="millimeter" xml:lang="en-US" xmlns="http://schemas.microsoft.com/3dmanufacturing/core/2015/02" xmlns:BambuStudio="http://schemas.bambulab.com/package/2021">
<metadata name="Application">BambuStudio-${FORMAT}</metadata>
<metadata name="BambuStudio:3mfVersion">1</metadata>
<metadata name="Title">${title}</metadata>
<resources>
<basematerials id="6">${parts.map((p,i)=>`<base name="${nameOf(i)}" displaycolor="${p.color}"/>`).join('')}</basematerials>
${parts.map(mesh).join('\n')}
<object id="7" type="model" name="${title}"><components>${parts.map((_,i)=>`<component objectid="${i+1}"/>`).join('')}</components></object>
</resources>
<build><item objectid="7" transform="1 0 0 0 1 0 0 0 1 128 128 0"/></build>
</model>`

const objects=(parts,title)=>`${XML}
<config>
  <object id="7">${tag('name',title)}${tag('extruder',1)}
    ${parts.map((_,i)=>`<part id="${i+1}" subtype="normal_part">${tag('name',nameOf(i))}${tag('extruder',i+1)}</part>`).join('\n    ')}
  </object>
  <plate>${tag('plater_id',1)}${tag('plater_name',title)}${tag('bed_type',BED)}
    <model_instance>${tag('object_id',7)}${tag('instance_id',0)}${tag('identify_id',1)}</model_instance>
  </plate>
</config>`

// Bambu's own 0.20 mm preset for the A1, spelled out so a copy of the program
// without that preset still prints the same way.
const preset={
  layer_height:'0.2',line_width:'0.42',outer_wall_line_width:'0.42',inner_wall_line_width:'0.45',
  top_surface_line_width:'0.42',internal_solid_infill_line_width:'0.42',sparse_infill_line_width:'0.45',
  outer_wall_speed:['200'],inner_wall_speed:['300'],top_surface_speed:['200'],internal_solid_infill_speed:['250'],
  sparse_infill_speed:['270'],gap_infill_speed:['250'],bridge_speed:['50'],travel_speed:['700'],
  overhang_2_4_speed:['50'],overhang_3_4_speed:['30'],overhang_4_4_speed:['10'],
  default_acceleration:['6000'],outer_wall_acceleration:['5000'],top_surface_acceleration:['2000'],
  initial_layer_acceleration:['500'],travel_acceleration:['10000'],initial_layer_travel_acceleration:['6000'],
  top_surface_pattern:'monotonicline',bottom_surface_pattern:'monotonic',skirt_loops:'0',resolution:'0.012',
}
// What the cylinders that were printed and fired change from that preset.
const changes={
  initial_layer_print_height:'0.2',initial_layer_speed:['22'],initial_layer_infill_speed:['32'],
  initial_layer_line_width:'0.42',initial_layer_infill_line_width:'0.42',
  wall_generator:'classic',wall_loops:'4',elefant_foot_compensation:'0.15',
  top_shell_thickness:'0.8',top_shell_layers:'4',bottom_shell_layers:'4',
  sparse_infill_density:'15%',sparse_infill_pattern:'gyroid',
  reduce_crossing_wall:'1',thick_bridges:'0',enable_arc_fitting:'0',
  brim_type:'no_brim',enable_support:'0',print_sequence:'by layer',
}
function settings(parts){
  const all=value=>parts.map(()=>value)
  const process={...changes,enable_prime_tower:parts.length>1?'1':'0'}
  return JSON.stringify({
    name:'project_settings',from:'project',version:FORMAT,
    printer_model:'Bambu Lab A1',printer_technology:'FFF',printer_variant:'0.4',
    printer_settings_id:'Bambu Lab A1 0.4 nozzle',print_settings_id:'0.20mm Standard @BBL A1',
    nozzle_diameter:['0.4'],single_extruder_multi_material:'1',
    printable_area:['0x0','256x0','256x256','0x256'],printable_height:'256',
    bed_exclude_area:[],curr_bed_type:BED,wipe_tower_x:['48'],wipe_tower_y:['166'],prime_tower_width:'35',
    filament_colour:parts.map(p=>p.color.toUpperCase()),
    filament_start_gcode:all(''),filament_end_gcode:all(''),
    filament_type:all('PLA'),filament_vendor:all('Generic'),filament_ids:all('GFL99'),
    filament_settings_id:all('Generic PLA @BBL A1'),filament_is_support:all('0'),
    filament_density:all('1.24'),filament_diameter:all('1.75'),
    filament_flow_ratio:all('0.98'),filament_max_volumetric_speed:all('12'),
    hot_plate_temp:all('65'),hot_plate_temp_initial_layer:all('65'),
    nozzle_temperature:all('220'),nozzle_temperature_initial_layer:all('220'),
    flush_multiplier:['1'],flush_volumes_vector:[...all('140'),...all('140')],
    flush_volumes_matrix:parts.flatMap((_,i)=>parts.map((_,j)=>i===j?'0':'400')),
    different_settings_to_system:[Object.keys(process).sort().join(';'),...all(''),''],
    ...preset,...process,
  })
}

// Thin layers around the loading tapers and dots, and five that land on the
// exact length: 0.2 + 10 × 0.16 mm at the back, 5 × 0.18 mm at the front.
const layers=length=>`${XML}
<objects><object id="1">
  <range min_z="0" max_z="1.80"><option opt_key="layer_height">0.16</option></range>
  <range min_z="${(length-.9).toFixed(2)}" max_z="${length.toFixed(2)}"><option opt_key="layer_height">0.18</option></range>
</object></objects>`

// A rough print time in hours. A layer with several filaments needs a swap for
// each one after the first. Slices of the printed cylinders come out at about
// 2 minutes per swap plus 3.3 minutes per mm.
export function printHours(parts,lengthMm){
  let swaps=0
  for(const {vertices,indices} of parts.slice(1)){
    const used=new Set()
    for(let i=0;i<indices.length;i+=3){
      const z=[0,1,2].map(k=>vertices[3*indices[i+k]+2]/.2-.5)
      for(let layer=Math.ceil(Math.min(...z));layer<Math.max(...z);layer++)used.add(layer)
    }
    swaps+=used.size
  }
  return (2*swaps+3.3*lengthMm)/60
}

/** One aligned Bambu Studio project with a part for each filament. */
export function write3MF(parts,{title,lengthMm}){
  const label=escape(title)
  const files={
    '[Content_Types].xml':`${XML}
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
  <Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
  <Default Extension="model" ContentType="application/vnd.ms-package.3dmanufacturing-3dmodel+xml"/>
  <Default Extension="config" ContentType="application/octet-stream"/>
  <Default Extension="xml" ContentType="application/xml"/>
</Types>`,
    '_rels/.rels':`${XML}
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rel-1" Target="/3D/3dmodel.model" Type="http://schemas.microsoft.com/3dmanufacturing/2013/01/3dmodel"/>
</Relationships>`,
    '3D/3dmodel.model':model(parts,label),
    'Metadata/model_settings.config':objects(parts,label),
    'Metadata/project_settings.config':settings(parts),
    'Metadata/layer_config_ranges.xml':layers(lengthMm),
  }
  return zipSync(Object.fromEntries(Object.entries(files).map(([k,v])=>[k,strToU8(v)])),{level:4})
}
