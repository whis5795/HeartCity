const ingredient=(name,icon,price,sell)=>({name,icon,price,sell});
const dish=(name,icon,sell)=>({name,icon,sell});
export const cozyItems={
  lavender:ingredient('Lavanda','lavender',9,5),
  mint:ingredient('Menta','mintleaf',7,4),
  peach:ingredient('Melocotón','peach',12,6),
  honey:ingredient('Miel de flores','honey',11,6),
  lemon:ingredient('Limón','lemon',8,4),
  tomato:ingredient('Tomate','tomato',8,5),
  rice:ingredient('Arroz','rice',9,5),
  coconut:ingredient('Coco','coconut',11,6),
  chamomile:ingredient('Manzanilla','daisy',8,4),
  pansy:ingredient('Pensamiento','pansy',10,5),
  shell:ingredient('Caracola rosa','shell',null,6),
  sanddollar:ingredient('Estrella de arena','sanddollar',null,8),
  seaglass:ingredient('Vidrio de mar','seaglass',null,10),
  carp:ingredient('Carpa dorada','fish-gold',null,12),
  minnow:ingredient('Pececillo violeta','fish-purple',null,7),
  trout:ingredient('Trucha arcoíris','fish-pink',null,16),
  mackerel:ingredient('Caballa azul','fish-blue',null,13),
  bream:ingredient('Dorada de costa','fish-gold',null,17),
  moonfish:ingredient('Pez luna','fish-purple',null,22),
  lavenderTea:dish('Té de lavanda','tea',25),
  mintLemonade:dish('Limonada de menta','drink',31),
  peachTart:dish('Tartaleta de melocotón','cake',47),
  honeyToast:dish('Tostada con miel','toast',30),
  gardenBowl:dish('Ensalada del huerto','salad',29),
  riceBowl:dish('Arroz de la costa','rice',45),
  cocoBites:dish('Coquitos dorados','cookie',40),
  chamomileTea:dish('Té de manzanilla','tea',25),
  berryJam:dish('Mermelada de arándanos','jam',32),
  peachFizz:dish('Soda de melocotón','drink',32),
  lemonCake:dish('Bizcocho de limón','cake',45),
  gardenToast:dish('Tostada de tomate','toast',33),
  berryYogurt:dish('Vasito de arándanos','yogurt',33),
  honeyCookies:dish('Galletas de miel','cookie',40),
  coconutRice:dish('Arroz dulce con coco','rice',38),
  floralSoda:dish('Soda floral','drink',34),
};

const recipe=(id,category,ingredients,games)=>({id,category,ingredients,games});
export const cozyRecipes=[
  recipe('lavenderTea','Bebidas',{lavender:1,honey:1},['brew']),
  recipe('mintLemonade','Bebidas',{mint:1,lemon:1,sugar:1},['chop','mix']),
  recipe('peachTart','Dulces',{peach:1,flour:1,sugar:1},['chop','bake','plate']),
  recipe('honeyToast','Dulces',{flour:1,honey:1},['bake','plate']),
  recipe('gardenBowl','Salados',{tomato:1,mint:1,lemon:1},['chop','plate']),
  recipe('riceBowl','Salados',{rice:1,mackerel:1,tomato:1},['brew','plate']),
  recipe('cocoBites','Dulces',{coconut:1,flour:1,sugar:1},['mix','bake']),
  recipe('chamomileTea','Bebidas',{chamomile:1,honey:1},['brew']),
  recipe('berryJam','Dulces',{berry:1,sugar:1,lemon:1},['mix','brew']),
  recipe('peachFizz','Bebidas',{peach:1,lemon:1,honey:1},['chop','mix']),
  recipe('lemonCake','Dulces',{lemon:1,flour:1,milk:1,sugar:1},['mix','bake','plate']),
  recipe('gardenToast','Salados',{tomato:1,flour:1,mint:1},['chop','plate']),
  recipe('berryYogurt','Dulces',{berry:1,milk:1,honey:1},['mix','plate']),
  recipe('honeyCookies','Dulces',{honey:1,flour:1,milk:1},['mix','bake']),
  recipe('coconutRice','Dulces',{rice:1,coconut:1,milk:1},['brew','plate']),
  recipe('floralSoda','Bebidas',{lavender:1,chamomile:1,lemon:1},['brew','mix']),
];

export const cozyNeighbors={
  vera:{
    district:'garden',name:'Vera',description:'Humana · Jardinera',x:318,y:272,
    introduction:'Soy Vera. Siempre tengo tierra en los bolsillos. Es lo que pasa cuando llevas un jardín contigo.',
    lines:['Si te sobran semillas, guárdalas para mañana. Hoy también mereces un descanso.','Este huerto empezó con una maceta prestada. Ahora hasta los tulipanes tienen su rincón.','Al amanecer suelo revisar qué ha brotado. Es mi parte favorita del día.'],
    favorite:'lavender',prank:'¡Mira, la tierra también tiene confeti!',
    task:{title:'Una lavanda para la ventana',item:'lavender',reward:30,offer:'¿Me traes una ramita de lavanda? Puedes plantar una en el invernadero. Quiero ponerla junto a mi ventana.',done:'Muchas gracias. La voy a poner donde le dé la primera luz.'},
  },
  olmo:{
    district:'garden',name:'Olmo',description:'Gatito · Pescador',x:568,y:373,
    introduction:'Me llamo Olmo. Si quieres sentarte a mirar los lirios, hay sitio en el embarcadero.',
    lines:['Me gusta contar las ondas que deja el viento. Nunca llego más allá de cinco.','El pececillo violeta sale por este lado del estanque. Es difícil no encariñarse con él.','A veces llevo el anzuelo sin cebo. Así me dedico a mirar el agua.'],
    favorite:'minnow',prank:'El confeti flota igual que los pétalos. Qué bonito.',
    task:{title:'El pez de los lirios',item:'minnow',reward:32,offer:'Estoy dibujando los peces del estanque. Tráeme un pececillo violeta para terminar mi cuaderno.',done:'Ahí está ese color que buscaba. Lo voy a devolver al estanque cuando termine.'},
  },
  teia:{
    district:'garden',name:'Téa',description:'Conejita · Anfitriona',x:747,y:264,
    introduction:'Soy Téa. Puse sillas al sol por si a alguien le apetecía hacer una pausa.',
    lines:['Cuela la infusión cuando tenga el color que te guste. La taza es tuya.','La tetera de mi abuela hacía un silbido muy bajito. Todavía la uso.','La lavanda y la miel saben bien juntas, sobre todo aquí afuera.'],
    favorite:'lavenderTea',prank:'¡Confeti en el aire! Qué bien queda con el mantel.',
    task:{title:'Una taza al sol',item:'lavenderTea',reward:42,offer:'Quiero probar cómo haces tu té de lavanda. Puedes conseguir miel en mi tienda y lavanda en el invernadero.',done:'Tiene justo el aroma que buscaba. Ven a tomar otra taza cuando quieras.'},
  },
  noa:{
    district:'coast',name:'Noa',description:'Humana · Coleccionista',x:278,y:356,
    introduction:'Soy Noa. Me gusta guardar cosas pequeñas que me recuerden a un día concreto.',
    lines:['Ayer encontré vidrio de mar de color menta. Lo puse donde cae la luz de la tarde.','Escoge una caracola. A veces el dibujo de fuera es más bonito que cualquier sonido.','La marea cambia lo que hay en la playa. Mañana habrá otras cosas.'],
    favorite:'seaglass',prank:'¡Qué colores tan bonitos juntos! Casi dan ganas de dibujarlos.',
    task:{title:'Una caracola para Noa',item:'shell',reward:29,offer:'¿Puedes recogerme una caracola rosa de la orilla? Tengo un hueco en mi cajita para ella.',done:'La voy a dejar al lado de la que encontré el verano pasado. ¡Gracias!'},
  },
  coco:{
    district:'coast',name:'Coco',description:'Gatito · Cocinero',x:629,y:301,
    introduction:'Soy Coco. Si ves la ventana abierta, es que acaba de salir algo del horno.',
    lines:['Me gustan las galletas pequeñas porque cabe una más en el plato.','El coco tiene su propia dulzura. Yo siempre guardo un poco para el arroz.','Cuando cierro, me siento bajo el faro. El agua se vuelve color melocotón.'],
    favorite:'cocoBites',prank:'¡Por un momento creí que eran chispitas de azúcar!',
    task:{title:'Galletas bajo el faro',item:'cocoBites',reward:49,offer:'¿Me enseñas tu versión de los coquitos? Tengo coco y harina en la tienda de la costa.',done:'Quedaron doraditos. Voy a envolver un par para llevarlos al faro.'},
  },
  bruma:{
    district:'coast',name:'Bruma',description:'Conejita · Farera',x:791,y:319,
    introduction:'Soy Bruma, la farera. Cuando enciendo la luz, los barcos parecen puntitos dibujados.',
    lines:['El faro siempre tiene una luz de repuesto y una taza de té. Las dos cosas hacen falta.','En el muelle aparecen peces diferentes a los del estanque. Aquí los ves entre las olas.','Me gusta el turno de noche. Hay tiempo para ver aparecer cada estrella.'],
    favorite:'bream',prank:'Lo voy a confundir con las lucecitas del puerto.',
    task:{title:'Cena junto al mar',item:'riceBowl',reward:58,offer:'¿Me traes un plato de arroz de la costa? Puedes pescar una caballa en el muelle.',done:'Mmm. Voy a cenar mirando el agua. Gracias por acordarte de mí.'},
  },
};

export const districts={
  city:{
    name:'Barrio Corazón',short:'Corazón',icon:'heart',image:'barrio',spawn:{x:378,y:289},
    tip:'Habla con los vecinos y regálales algo que les guste para ganar amistad.',
  },
  garden:{
    name:'Jardín de los Suspiros',short:'Jardín',icon:'tulip',image:'jardin',spawn:{x:479,y:311},
    tip:'Riega lo que plantes y vuelve otro día para recoger la cosecha.',
  },
  coast:{
    name:'Costa Brisa',short:'Costa',icon:'shell',image:'costa',spawn:{x:473,y:331},
    tip:'En el muelle puedes dejar la caña en el agua hasta que te apetezca recogerla.',
  },
};

export const districtPlaces={
  garden:[
    {id:'gardenbeds',name:'Invernadero',icon:'plant',x:233,y:233,lx:233,ly:212},
    {id:'teahouse',name:'Tetería',icon:'tea',x:673,y:233,lx:673,ly:212},
    {id:'pond',name:'Estanque',icon:'fish-purple',x:658,y:388,lx:658,ly:418},
    {id:'herbs',name:'Paseo de hierbas',icon:'mintleaf',x:356,y:377,lx:356,ly:397},
    {id:'to-city',name:'Barrio Corazón',icon:'map',x:473,y:513,lx:473,ly:525},
  ],
  coast:[
    {id:'coastshop',name:'Tienda del puerto',icon:'bag',x:201,y:276,lx:201,ly:253},
    {id:'terrace',name:'Terraza de Coco',icon:'coconut',x:543,y:275,lx:543,ly:253},
    {id:'lighthouse',name:'Faro',icon:'lamp',x:829,y:278,lx:829,ly:252},
    {id:'pier',name:'Muelle',icon:'fish-blue',x:519,y:458,lx:519,ly:485},
    {id:'shells',name:'Orilla',icon:'shell',x:168,y:376,lx:168,ly:410},
    {id:'to-city',name:'Barrio Corazón',icon:'map',x:910,y:320,lx:904,ly:339},
  ],
};

export const crops={
  strawberry:{days:1,price:6,yield:2},
  lavender:{days:1,price:6,yield:2},
  mint:{days:1,price:5,yield:3},
  peach:{days:2,price:8,yield:3},
  tomato:{days:1,price:5,yield:3},
  chamomile:{days:1,price:6,yield:2},
  pansy:{days:2,price:6,yield:3},
};

export const fishing={
  pond:{name:'Estanque de los lirios',items:['minnow','carp','trout']},
  pier:{name:'Muelle de Costa Brisa',items:['mackerel','bream','moonfish']},
};

export const cozyFurniture={
  shelf:{name:'Estantería',icon:'shelf',price:28},
  teaTable:{name:'Mesa de té',icon:'tea-table',price:23},
  aquarium:{name:'Acuario',icon:'aquarium',price:35},
  vanity:{name:'Tocador',icon:'vanity',price:32},
  cushion:{name:'Cojín corazón',icon:'heart',price:14},
  bouquet:{name:'Ramo lavanda',icon:'lavender',price:17},
  frame:{name:'Cuadro floral',icon:'frame',price:19},
  basket:{name:'Cesta de picnic',icon:'basket',price:21},
  rug:{name:'Alfombra redonda',icon:'rug',price:25},
  gramophone:{name:'Tocadiscos',icon:'record',price:31},
};
export const cozyHouses={
  beach:{name:'Casita de playa',wall:'#d3ede8',floor:'#ead6ba',rug:'#96c9d3',price:65},
  tearoom:{name:'Casa de té',wall:'#f4debf',floor:'#d9ae94',rug:'#f0b79e',price:75},
  pastel:{name:'Casa de estrellas',wall:'#d9d5f9',floor:'#d3aecd',rug:'#e0c6f7',price:85},
};

export const markets={
  market:{name:'Mercado de Miel',icon:'tulip',goods:['strawberry','flour','milk','sugar','berry','tulip','tomato','pansy']},
  bakery:{name:'Panadería de Lulú',icon:'cake',goods:['flour','milk','sugar','honey','peach']},
  teahouse:{name:'Tetería de Téa',icon:'tea',goods:['lavender','mint','honey','chamomile','lemon','milk','sugar']},
  terrace:{name:'Terraza de Coco',icon:'coconut',goods:['coconut','rice','peach','mint','honey','flour']},
  coastshop:{name:'Tienda del puerto',icon:'shell',goods:['coconut','rice','lemon','peach','honey','flour','sugar','milk']},
};

export const collections={
  'Flores y huerto':['strawberry','tulip','lavender','mint','peach','berry','tomato','chamomile','pansy','lemon','coconut'],
  'Pesca':['carp','minnow','trout','mackerel','bream','moonfish'],
  'Orilla':['shell','sanddollar','seaglass'],
  'Platos':['cake','drink','cookie',...cozyRecipes.map(r=>r.id)],
};

export const moods={
  day:{name:'Día claro',icon:'sun',description:'Luz de primavera'},
  sunset:{name:'Atardecer',icon:'sunset',description:'Luz dorada y sombras lilas'},
  night:{name:'Noche',icon:'moon',description:'Luz azul y estrellas'},
};
