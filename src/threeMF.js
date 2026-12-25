import { strToU8, zipSync } from 'fflate';

const XML = '<?xml version="1.0" encoding="UTF-8"?>';
const BED = 'High Temp Plate';
// The Application marker lets Studio find the extra settings on import.
// Pin the format to the version used for the original Mind Cannon project.
const FORMAT = '02.09.02.65';
const escapeXML = value => String(value)
  .replace(/[^\x20-\uD7FF\uE000-\uFFFD\u{10000}-\u{10FFFF}]/gu, ' ')
  .replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;')
  .replaceAll('"', '&quot;').replaceAll("'", '&apos;');

function checkPart({ vertices, indices, color }) {
  if (!/^#[0-9a-f]{6}$/i.test(color)) throw Error('Expected a six-digit filament color.');
  if (!vertices?.length || !indices?.length || vertices.length % 3 || indices.length % 3) {
    throw Error('Incomplete mesh in 3MF export.');
  }
  const count = vertices.length / 3;
  for (const v of vertices) if (!Number.isFinite(v)) throw Error('Non-finite mesh coordinate.');
  for (const i of indices) {
    if (!Number.isInteger(i) || i < 0 || i >= count) throw Error('Invalid triangle vertex.');
  }
}

// Nine significant digits round-trip every Float32, including shared interfaces.
const number = value => Number(value.toPrecision(9));

// Keep only a few thousand individual row strings live for a 300k+ triangle mesh.
function rows(values, write) {
  const chunks = [];
  for (let start = 0; start < values.length; start += 3 * 4096) {
    const end = Math.min(values.length, start + 3 * 4096);
    const lines = [];
    for (let j = start; j < end; j += 3) lines.push(write(values[j], values[j+1], values[j+2]));
    chunks.push(lines.join(''));
  }
  return chunks.join('');
}

function meshXML({ vertices, indices, name }, i) {
  const points = rows(vertices, (x, y, z) =>
    `<vertex x="${number(x)}" y="${number(y)}" z="${number(z)}"/>\n`);
  const faces = rows(indices, (a, b, c) =>
    `<triangle v1="${a}" v2="${b}" v3="${c}"/>\n`);
  return `<object id="${i+1}" type="model" name="${escapeXML(name)}" pid="6" pindex="${i}">
<mesh><vertices>
${points}</vertices><triangles>
${faces}</triangles></mesh></object>`;
}

function model(parts, title) {
  const materials = parts.map(p =>
    `<base name="${escapeXML(p.name)}" displaycolor="${p.color.toUpperCase()}"/>`).join('');
  const components = parts.map((_, i) => `<component objectid="${i+1}"/>`).join('');
  // All volumes use the same origin. The top-level object places them on the bed.
  return `${XML}
<model unit="millimeter" xml:lang="en-US" xmlns="http://schemas.microsoft.com/3dmanufacturing/core/2015/02" xmlns:BambuStudio="http://schemas.bambulab.com/package/2021">
<metadata name="Application">BambuStudio-${FORMAT}</metadata>
<metadata name="BambuStudio:3mfVersion">1</metadata>
<metadata name="Title">${title}</metadata>
<metadata name="Description">Created with Mind Cannon Studio. Confirm printer and filament presets before slicing.</metadata>
<resources>
<basematerials id="6">${materials}</basematerials>
${parts.map(meshXML).join('')}
<object id="7" type="model" name="${title}"><components>${components}</components></object>
</resources>
<build><item objectid="7" transform="1 0 0 0 1 0 0 0 1 128 128 0"/></build>
</model>`;
}

function metadata(parts, title) {
  const tag = (key, value) => `<metadata key="${key}" value="${value}"/>`;
  const count = parts.reduce((sum, part) => sum + part.indices.length / 3, 0);
  const volumes = parts.map(({ name, indices }, i) =>
    `<part id="${i+1}" subtype="normal_part">
      ${tag('name', escapeXML(name))}${tag('extruder', i+1)}
      <mesh_stat face_count="${indices.length / 3}"/>
    </part>`).join('\n');
  return `${XML}
<config>
  <object id="7">
    ${tag('name', title)}${tag('extruder', 1)}
    <metadata face_count="${count}"/>
    ${volumes}
  </object>
  <plate>
    ${tag('plater_id', 1)}${tag('plater_name', title)}${tag('bed_type', BED)}
    ${tag('filament_map_mode', 'Auto For Flush')}
    ${tag('filament_maps', parts.map(() => 1).join(' '))}
    ${tag('filament_volume_maps', parts.map(() => 0).join(' '))}
    <model_instance>${tag('object_id', 7)}${tag('instance_id', 0)}${tag('identify_id', 1)}</model_instance>
  </plate>
</config>`;
}

// Preserve the proven geometry-sensitive overrides while referencing stock presets.
// Keep custom machine scripts, network identifiers and physical AMS slots out of the project.
function settings(parts) {
  const all = value => parts.map(() => value);
  const process = {
    layer_height: '0.2', initial_layer_print_height: '0.2',
    wall_generator: 'classic', wall_loops: '4', elefant_foot_compensation: '0.15',
    line_width: '0.42', outer_wall_line_width: '0.42', inner_wall_line_width: '0.45',
    initial_layer_line_width: '0.5', initial_layer_infill_line_width: '0.5',
    top_surface_line_width: '0.42', internal_solid_infill_line_width: '0.42',
    sparse_infill_line_width: '0.45', top_shell_thickness: '0.8', reduce_crossing_wall: '1',
    top_shell_layers: '5', bottom_shell_layers: '5',
    sparse_infill_density: '15%', sparse_infill_pattern: 'gyroid',
    enable_prime_tower: parts.length > 1 ? '1' : '0',
    brim_type: 'no_brim', enable_support: '0', print_sequence: 'by layer',
  };
  return JSON.stringify({
    name: 'project_settings', from: 'project', version: FORMAT,
    printer_model: 'Bambu Lab A1', printer_technology: 'FFF', printer_variant: '0.4',
    printer_settings_id: 'Bambu Lab A1 0.4 nozzle', print_settings_id: '0.20mm Standard @BBL A1',
    nozzle_diameter: ['0.4'], single_extruder_multi_material: '1',
    printable_area: ['0x0', '256x0', '256x256', '0x256'], printable_height: '256',
    bed_exclude_area: [], curr_bed_type: BED,
    wipe_tower_x: ['48'], wipe_tower_y: ['166'], prime_tower_width: '35',
    filament_colour: parts.map(p => p.color.toUpperCase()),
    // Studio CLI indexes these vectors even when the project contains no scripts.
    filament_start_gcode: all(''), filament_end_gcode: all(''),
    filament_type: all('PLA'), filament_vendor: all('Generic'), filament_ids: all('GFL99'),
    filament_settings_id: all('Generic PLA @BBL A1'), filament_is_support: all('0'),
    filament_density: all('1.24'), filament_diameter: all('1.75'),
    filament_flow_ratio: all('0.98'), filament_max_volumetric_speed: all('12'),
    hot_plate_temp: all('65'), hot_plate_temp_initial_layer: all('65'),
    nozzle_temperature: all('220'), nozzle_temperature_initial_layer: all('220'),
    flush_multiplier: ['1'], flush_volumes_vector: [...all('140'), ...all('140')],
    flush_volumes_matrix: parts.flatMap((_, i) => parts.map((_, j) => i === j ? '0' : '400')),
    different_settings_to_system: [Object.keys(process).sort().join(';'), ...all(''), ''],
    ...process,
  });
}

/** A single, aligned multipart 3MF, one solid per filament. Input coordinates are mm. */
export function write3MF(parts, title = 'Mind Cannon', lengthMm = 62.1) {
  if (!Array.isArray(parts) || parts.length < 1 || parts.length > 4) {
    throw Error('A project needs one to four material meshes.');
  }
  parts.forEach(checkPart);
  const label = escapeXML(title);
  return zipSync({
    '[Content_Types].xml': strToU8(`${XML}
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
  <Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
  <Default Extension="model" ContentType="application/vnd.ms-package.3dmanufacturing-3dmodel+xml"/>
  <Default Extension="config" ContentType="application/octet-stream"/>
  <Default Extension="xml" ContentType="application/xml"/>
</Types>`),
    '_rels/.rels': strToU8(`${XML}
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rel-1" Target="/3D/3dmodel.model" Type="http://schemas.microsoft.com/3dmanufacturing/2013/01/3dmodel"/>
</Relationships>`),
    '3D/3dmodel.model': strToU8(model(parts, label)),
    'Metadata/model_settings.config': strToU8(metadata(parts, label)),
    'Metadata/project_settings.config': strToU8(settings(parts)),
    // Initial 0.20 mm, then 0.16 mm to 1.80. The 1.32 mm seat bridges on layer 9.
    'Metadata/layer_config_ranges.xml': strToU8(`${XML}
<objects><object id="1">
  <range min_z="0" max_z="1.80"><option opt_key="layer_height">0.16</option></range>
  <range min_z="${(lengthMm-.9).toFixed(2)}" max_z="${lengthMm.toFixed(2)}"><option opt_key="layer_height">0.18</option></range>
</object></objects>`),
  }, { level: 4 });
}
