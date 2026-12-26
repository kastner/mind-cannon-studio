// The filaments on hand on December 26, 2026, one line per color. Each color says
// where it comes from:
//   measured  color meter reading of this exact filament, from filamentcolors.xyz
//   maker     published by the manufacturer for this exact filament
//   video     read from a video of the roll, corrected against white labels in the
//             same light and against rolls with a measured color
//   similar   the roll could not be seen, so this is a reading of a close relative
// A meter also picks up about 4% of glare from the surface, which is most of what
// it reads on black. The preview adds its own shine, so that glare is taken out
// here. The reading itself is kept next to the source.
// Every color is different, so a design's color leads back to its filament.
export const library={
  PLA:[
    ['Black','Elegoo PLA','#1c1e1e','measured #414242'],
    ['Black','Elegoo PLA+','#1e2020','measured #424343'],
    ['Black','Bambu Basic','#1b1b1a','measured #3d3d3c'],
    ['White','Sunlu','#e5e5e1','similar #e6e6e2'],
    ['Bone White','eSun PLA+','#bfb6a2','measured #c2baa7'],
    ['Wood','Elegoo','#9d8058','maker'],
    ['Coffee Brown','Sunlu PLA+','#5a3a2a','video'],
    ['Red','Sunlu','#a91518','measured #ac3637'],
    ['Abyssal Red','Flashforge','#8a2c46','video'],
    ['Silk Pink','3DHoJor','#ec7196','video'],
    ['Pink','Sunlu','#e57aa2','measured #e683a7'],
    ['Sakura Pink','Elegoo Matte','#f0adbf','video'],
    ['Lavender','Elegoo Matte','#a084cc','video'],
    ['Navy Blue','Elegoo Matte','#1f2a45','video'],
    ['Ice Blue','Elegoo Matte','#a3d1d8','video'],
    ['Green','Bambu Basic','#00a553','measured #00a553'],
    ['Green','Sunlu','#3fb35a','video'],
  ],
  PETG:[
    ['Black','Creality','#1c1c1e','measured #414142'],
    ['Black','Polymaker','#1a1d1f','similar #3f4041'],
    ['Grey','eSun','#1f2228','video'],
    ['Dark Grey','PolyLite','#2c2f33','video'],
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
