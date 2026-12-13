// KELIR data: hero roster, enemy bestiary, abilities and the four campaign maps.
// Terrain legend: . screen-cloth  F screen-fold (blocks sight)  L oil lamp (light)
//                 G banana grove (cover)  B bronze resonant tile  W ink river
export const TILE = 68, COLS = 12, ROWS = 9;
export const BOARD_X = 28, BOARD_Y = 118;

export const TERRAIN = {
  '.': { name: 'Screen-cloth', cost: 1, cover: 0, blurb: 'Open cloth. No cover.' },
  F: { name: 'Screen-fold', cost: 99, cover: 0, blocks: true, blurb: 'Painted fold. Blocks sight; stand beside it for cover.' },
  L: { name: 'Oil lamp', cost: 99, cover: 0, blurb: 'Throws light 3 tiles. Lit units are easy to hit; shadow strikes crit.' },
  G: { name: 'Banana grove', cost: 2, cover: 15, blurb: 'Leaf cover: -15% to be hit. Slow to cross.' },
  B: { name: 'Bronze tile', cost: 1, cover: 0, blurb: 'Resonant bronze: abilities from here deal +2 and recharge faster.' },
  W: { name: 'Ink river', cost: 2, cover: 0, blurb: 'Wet ink: slow, and attacks from it lose 10% accuracy.' },
};

export const ABILITIES = {
  keris:   { id:'keris',   name:'Keris Slash',    icon:'K', range:[1,1], dmg:7,  target:'foe',  blurb:'7 dmg, inflicts Bleed 2/turn.' },
  shadowstep:{ id:'shadowstep', name:'Shadow Step', icon:'S', range:[1,4], dmg:0, target:'shadowTile', cooldown:3, blurb:'Teleport to a shadow tile; next strike always crits.' },
  pinshot: { id:'pinshot', name:'Pinning Shot',   icon:'P', range:[2,4], dmg:5,  target:'foe',  blurb:'5 dmg, Pins: foe move halved.' },
  volley:  { id:'volley',  name:'Kite Volley',    icon:'V', range:[2,3], dmg:4,  target:'aoe',  cooldown:3, blurb:'4 dmg to a cross of tiles.' },
  gong:    { id:'gong',    name:'Gong Toll',      icon:'G', range:[1,2], dmg:3,  target:'foe',  blurb:'3 dmg, 45% Stun, pushes foe back.' },
  tempo:   { id:'tempo',   name:'Tempo Blessing', icon:'T', range:[0,3], dmg:0,  target:'ally', cooldown:3, blurb:'Ally heals 4 and gains +1 AP.' },
  strings: { id:'strings', name:'String Pull',    icon:'~', range:[1,3], dmg:3,  target:'foe',  blurb:'3 dmg and drags the foe 1 tile toward you.' },
  swap:    { id:'swap',    name:'Swap Shadows',   icon:'X', range:[1,4], dmg:0,  target:'any',  cooldown:4, blurb:'Trade places with any unit in range.' },
  claw:    { id:'claw',    name:'Raksa Claws',    icon:'C', range:[1,1], dmg:7,  target:'foe',  blurb:'7 dmg.' },
  ember:   { id:'ember',   name:'Ember Hex',      icon:'E', range:[2,3], dmg:5,  target:'foe',  blurb:'5 dmg, inflicts Burn 2/turn.' },
  dagger:  { id:'dagger',  name:'Mask Dagger',    icon:'D', range:[1,1], dmg:5,  target:'foe',  blurb:'5 dmg and steals 1 AP.' },
  slam:    { id:'slam',    name:'Gong Slam',      icon:'O', range:[1,1], dmg:6,  target:'foe',  blurb:'6 dmg, splashes adjacent heroes for 2.' },
  eclipse: { id:'eclipse', name:'Eclipse Slam',   icon:'@', range:[1,2], dmg:8,  target:'foe',  blurb:'8 dmg; below half HP he slams a cross.' },
};

export const HEROES = [
  { kind:'dancer', name:'Sari, Keris Dancer', short:'SARI', hp:22, move:5, spd:9, abilities:['keris','shadowstep'], sash:'#e2483d', role:'Shadow assassin — crits from darkness, bleeds brutes.' },
  { kind:'archer', name:'Layang, Kite Archer', short:'LAYANG', hp:18, move:4, spd:8, abilities:['pinshot','volley'], sash:'#2e9e8f', role:'Pins fast foes, volleys clustered masks.' },
  { kind:'bell', name:'Bima, Bellringer', short:'BIMA', hp:26, move:4, spd:5, abilities:['gong','tempo'], sash:'#e8a33d', role:'Stuns, shoves, and hands out extra actions.' },
  { kind:'dalang', name:'Ki Dalang, Puppeteer', short:'DALANG', hp:20, move:4, spd:7, abilities:['strings','swap'], sash:'#7a5fd0', role:'Drags foes into light, swaps allies out of danger.' },
];

export const FOES = {
  raksa: { kind:'raksa', name:'Hollow Raksa', short:'RAKSA', hp:20, move:4, spd:4, abilities:['claw'], sash:'#8f2f26', role:'Slow brute. Bleed it, kite it, never trade blows.' },
  witch: { kind:'witch', name:'Ash Witch', short:'WITCH', hp:14, move:4, spd:7, abilities:['ember'], sash:'#c65b2e', role:'Burns heroes from range; hates being pinned.' },
  thief: { kind:'thief', name:'Mask Thief', short:'THIEF', hp:13, move:6, spd:10, abilities:['dagger'], sash:'#d8d3c3', role:'Fastest thing on the screen. Steals AP.' },
  golem: { kind:'golem', name:'Gong Golem', short:'GOLEM', hp:26, move:3, spd:3, abilities:['slam'], sash:'#3f7d74', role:'Bronze wall. Slam splashes — spread out.' },
  boss:  { kind:'boss', name:'Eclipse Raksa', short:'ECLIPSE', hp:36, move:4, spd:6, abilities:['eclipse'], sash:'#7d241c', role:'The shadow that ate the moon. Enrages below half HP.' },
};

// Each map: rows of terrain, hero starts, foe placements, objective text.
export const MAPS = [
  {
    name:'I · The First Lamp', objective:'Rout the Hollow Raksa — learn light & shadow',
    intro:'The screen is lit for the first time in a hundred years. Something on the other side objects.',
    rows:[
      '............',
      '..G....F....',
      '....L.......',
      '.F......G...',
      '.....BB.....',
      '..G......F..',
      '.......L....',
      '....F....G..',
      '............',
    ],
    heroes:[[1,7],[2,8],[1,8],[3,7]],
    foes:[['raksa',9,2],['thief',10,5],['raksa',8,6]],
  },
  {
    name:'II · Market of Masks', objective:'Rout the mask-thieves — mind the ink river',
    intro:'Every stall sells a face. None of them are yours. The thieves want your tempo, too.',
    rows:[
      '..F....F....',
      '....GG......',
      '.L..WW...L..',
      '....WW..F...',
      '..F.WW......',
      '....WW..G...',
      '.G..WW......',
      '....WW...F..',
      '..F....B....',
    ],
    heroes:[[1,8],[0,6],[2,8],[1,4]],
    foes:[['thief',10,1],['thief',9,4],['witch',11,3],['raksa',10,7],['thief',8,6]],
  },
  {
    name:'III · Flooded Gamelan Court', objective:'Silence the court — bronze tiles empower abilities',
    intro:'Bronze bells under black water. Stand on them and every strike rings twice as true.',
    rows:[
      '....F.......',
      '.G....L...G.',
      '...BB..BB...',
      '..F.WWWW.F..',
      '....W..W....',
      '.L..WBBW..L.',
      '....WWWW....',
      '..G......G..',
      '.....F......',
    ],
    heroes:[[1,8],[3,8],[0,7],[5,8]],
    foes:[['golem',9,2],['witch',10,5],['raksa',8,6],['thief',11,1],['witch',6,1]],
  },
  {
    name:'IV · The Eclipse Raksa', objective:'Defeat the Eclipse Raksa — the map ends here',
    intro:'He swallowed the moon to own every shadow. Take the light back, one lamp at a time.',
    rows:[
      '.....FF.....',
      '.L........L.',
      '...G....G...',
      '..F..BB..F..',
      '......L.....',
      '..F..BB..F..',
      '...G....G...',
      '.L........L.',
      '.....FF.....',
    ],
    heroes:[[4,8],[7,8],[5,7],[6,7]],
    foes:[['boss',6,1],['witch',2,2],['witch',9,2],['raksa',3,4],['thief',8,4]],
  },
];

export const BOONS = [
  { id:'feast', name:'Village Feast', blurb:'All heroes heal fully and +4 max HP.', icon:'♥' },
  { id:'whet', name:'Meteor Whetstone', blurb:'All hero abilities deal +1 damage.', icon:'†' },
  { id:'sandals', name:'Wind Sandals', blurb:'All heroes +1 Move, +10% shadow crit.', icon:'»' },
  { id:'oil', name:'Bright Lamp Oil', blurb:'+10% accuracy for every hero strike.', icon:'☀' },
];
