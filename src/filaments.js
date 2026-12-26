// The filaments on hand on December 26, 2026, one line per color. Each color says
// where it comes from:
//   measured  color meter reading of this exact filament, from filamentcolors.xyz
//   maker     published by the manufacturer for this exact filament
//   video     read from a video of the roll, corrected against white labels in the
//             same light and against rolls with a measured color
//   similar   the roll could not be seen, so this is a reading of a close relative
// Every color is different, so a design's color leads back to its filament.
export const library={
  PLA:[
    ['Black','Elegoo PLA','#414242','measured'],
    ['Black','Elegoo PLA+','#424343','measured'],
    ['Black','Bambu Basic','#3d3d3c','measured'],
    ['White','Sunlu','#e6e6e2','similar'],
    ['Bone White','eSun PLA+','#c2baa7','measured'],
    ['Wood','Elegoo','#9d8058','maker'],
    ['Coffee Brown','Sunlu PLA+','#5a3a2a','video'],
    ['Red','Sunlu','#ac3637','measured'],
    ['Abyssal Red','Flashforge','#8a2c46','video'],
    ['Silk Pink','3DHoJor','#ec7196','video'],
    ['Pink','Sunlu','#e683a7','measured'],
    ['Sakura Pink','Elegoo Matte','#f0adbf','video'],
    ['Lavender','Elegoo Matte','#a084cc','video'],
    ['Navy Blue','Elegoo Matte','#3e455d','video'],
    ['Ice Blue','Elegoo Matte','#a3d1d8','video'],
    ['Green','Bambu Basic','#00a553','measured'],
    ['Green','Sunlu','#3fb35a','video'],
  ],
  PETG:[
    ['Black','Creality','#414142','measured'],
    ['Black','Polymaker','#3f4041','similar'],
    ['Grey','eSun','#404246','video'],
    ['Dark Grey','PolyLite','#45474a','video'],
    ['White','Elegoo Rapid','#e9e7df','video'],
    ['Pink','Elegoo Pro','#de3a50','video'],
    ['Red','Polymaker','#c23320','maker'],
    ['Grass Green','Voxelab CF','#566740','video'],
  ],
  'TPU and ASA':[
    ['White','Siraya TPU Air','#efece5','video'],
    ['Transparent','Giantarm TPU','#d3d0be','video'],
    ['Light Blue','Sunlu Silk TPU','#b0e2d6','video'],
    ['Burgundy','Sunlu Silk TPU','#68434f','video'],
    ['Brown','Likesilk ASA','#6d4034','video'],
  ],
}
export const filamentOf=Object.fromEntries(Object.values(library).flat().map(([name,maker,color])=>[color,maker+' '+name]))
