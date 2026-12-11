import { cozyItems,cozyRecipes,cozyNeighbors,cozyFurniture,cozyHouses } from './expansion.js';

export const items = {
  strawberry: { name:'Fresa', plural:'Fresas', icon:'strawberry', price:10, sell:4 },
  flour: { name:'Harina', icon:'flour', price:7 },
  milk: { name:'Leche', icon:'milk', price:8 },
  sugar: { name:'Azúcar', icon:'sugar', price:6 },
  berry: { name:'Arándanos', icon:'berry', price:12 },
  tulip: { name:'Tulipán', plural:'Tulipanes', icon:'tulip', price:12 },
  cake: { name:'Tarta de fresa', icon:'cake', sell:39 },
  drink: { name:'Batido del barrio', icon:'drink', sell:25 },
  cookie: { name:'Galletas de arándanos', icon:'cookie', sell:35 },
  ...cozyItems,
};

export const recipes = [
  { id:'cake', category:'Dulces', ingredients:{ strawberry:1, flour:1, milk:1, sugar:1 }, games:['chop','mix','bake'] },
  { id:'drink', category:'Bebidas', ingredients:{ strawberry:1, milk:1 }, games:['chop','mix'] },
  { id:'cookie', category:'Dulces', ingredients:{ berry:1, flour:1, sugar:1 }, games:['mix','bake'] },
  ...cozyRecipes,
];

export const ingredients = ['strawberry','flour','milk','sugar','berry','lavender','mint','peach','honey','lemon','tomato','rice','coconut','chamomile'];

export const neighbors = {
  lulu:{
    district:'city', name:'Lulú', description:'Conejita · Panadera', x:327,y:276,
    introduction:'¡Hola! Me llamo Lulú. Las tartas que quedan un poquito torcidas son mis favoritas.',
    lines:['A veces dibujo recetas en servilletas. Luego se me olvida en qué delantal las dejé.','Huele a fresas, ¿verdad? Alguien debe de haber abierto la panadería.'],
    favorite:'cake', prank:'¡Confeti en el delantal! Menos mal que hoy tocaba lavarlo.',
    task:{ title:'Una tarta para Lulú', item:'cake', reward:55, offer:'¿Puedes preparar una tarta de fresa para la merienda? En el mercado tienen fresas, y en la cocina de tu casa tienes lo demás.', done:'¡Está preciosa! Voy a cortar dos trozos. Uno es para ti.' },
  },
  miel:{
    district:'city', name:'Miel', description:'Zorrita · Florista', x:817,y:266,
    introduction:'Soy Miel. Si ves una flor que se sale del tiesto, déjala. Está buscando su sitio.',
    lines:['Me gusta abrir el mercado antes de que se despierte la plaza.','Un tulipán puede alegrar toda una mesa. Los amarillos duran más en mi ventana.'],
    favorite:'tulip', prank:'Ese confeti se parece a los pétalos. Si cae en las macetas, me ayudas a recogerlo.',
    task:{ title:'Flores para la plaza', item:'tulip', reward:28, offer:'Quiero poner un tulipán en la fuente. Tráeme uno del mercado y yo lo planto.', done:'Voy a plantarlo al lado del banco. Ven a verlo cuando florezca.' },
  },
  nico:{
    district:'city', name:'Nico', description:'Humano · Vecino', x:558,y:398,
    introduction:'Soy Nico. Llevo toda la mañana buscando un sitio para el picnic. Este banco queda perfecto.',
    lines:['Los días de sol me traigo un libro y me olvido de mirar la hora.','Las meriendas saben mejor en el jardín, sobre todo si hay compañía.'],
    favorite:'drink', prank:'¡Ja! Justo iba a hacer un dibujo. Voy a añadirle todo ese confeti.',
    task:{ title:'Picnic improvisado', item:'drink', reward:34, offer:'¿Me preparas un batido del barrio? Te doy unas coras para el próximo picnic.', done:'¡Gracias! Me lo llevo al banco antes de que se caliente.' },
  },
  ...cozyNeighbors,
};

export const places = [
  { id:'bakery', name:'Panadería', icon:'cake', x:216,y:239,lx:216,ly:221 },
  { id:'home', name:'Mi casa', icon:'house', x:488,y:236,lx:488,ly:219 },
  { id:'market', name:'Mercado', icon:'tulip', x:786,y:237,lx:786,ly:219 },
  { id:'garden', name:'Huerto', icon:'plant', x:178,y:449,lx:178,ly:464 },
  { id:'to-garden', name:'Ir al jardín', icon:'tulip', x:489,y:518,lx:490,ly:524 },
];

export const furniture = {
  bed:{name:'Cama rosa',icon:'bed',price:38},
  plant:{name:'Maceta',icon:'plant',price:18},
  chair:{name:'Sillón',icon:'chair',price:26},
  lamp:{name:'Lámpara',icon:'lamp',price:22},
  ...cozyFurniture,
};

export const houses = {
  cottage:{name:'Casita rosa', wall:'#f4cce0',floor:'#eec6a9',rug:'#fbc7de',price:0},
  loft:{name:'Loft de lavanda',wall:'#daceef',floor:'#deccd3',rug:'#c2aceb',price:55},
  garden:{name:'Casa jardín',wall:'#dceac7',floor:'#e4c7a0',rug:'#b6d5a0',price:62},
  ...cozyHouses,
};

export const colors = ['#603849','#d94e8a','#f17bad','#ffb9d6','#fff1ed','#f4ae8f','#a477ce','#71b2a2','#eda959','#91badc','#252535','#ffffff'];

const defaults = {
  day:1, money:120, name:'Tú', sound:false, music:false, mood:'day', district:'city', pranks:0, lastHarvest:0,
  position:{x:378,y:289},
  inventory:{ flour:2,milk:2,sugar:2,strawberry:0,berry:0,tulip:0,cake:0,drink:0,cookie:0 },
  ownMeals:[], ownRecipes:[], discovered:{}, travels:{},
  plants:[null,null,null,null,null,null,null,null],
  seeds:{strawberry:2,lavender:2,mint:1,peach:1,tomato:2,chamomile:1,pansy:1},
  foraged:{}, fishingCasts:{}, stored:{},
  friendships:Object.fromEntries(Object.keys(neighbors).map(id=>[id,0])),
  tasks:Object.fromEntries(Object.keys(neighbors).map(id=>[id,0])), met:{},
  art:{feet:'shoes-pink',body:'outfit-pink',face:'face-human',hair:'hair-pink',accessory:'acc-bow'},
  house:'cottage', ownedHouses:['cottage'], wallpaper:null, floor:null,
  decor:[{id:'bed',x:22,y:62,angle:0},{id:'plant',x:80,y:57,angle:0}],
};

export const saveKey = 'heartcity-v1';
export function load() {
  let saved;
  try { saved = JSON.parse(localStorage.getItem(saveKey)); } catch { saved = null; }
  const fresh = structuredClone(defaults);
  const discovered={...saved?.discovered};
  for (const [id,n] of Object.entries(saved?.inventory ?? {})) if (n>0) discovered[id] ??= saved.day ?? 1;
  return { ...fresh, ...saved, discovered,
    inventory:{...fresh.inventory,...saved?.inventory}, friendships:{...fresh.friendships,...saved?.friendships},
    art:{...fresh.art,...saved?.art},seeds:{...fresh.seeds,...saved?.seeds}, tasks:{...fresh.tasks,...saved?.tasks},
  };
}
