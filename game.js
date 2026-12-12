import { items, recipes, ingredients, neighbors, furniture, houses, colors, load, saveKey } from './data.js';
import { createWorld, asset } from './world.js';
import { districts, fishing, markets, moods } from './expansion.js';
import { createActivities } from './activities.js';
import { makeMusic } from './sound.js';
import { mountEditorViewport, lassoPath, lassoRegion } from './editor-viewport.js';

const $ = (selector,root=document) => root.querySelector(selector);
const $$ = (selector,root=document) => [...root.querySelectorAll(selector)];
const state = load();
const dialog = $('#dialog');
const body = $('#modal-body');
const title = $('#modal-title');
const keys = new Map(Object.entries({w:'up',a:'left',s:'down',d:'right',arrowup:'up',arrowleft:'left',arrowdown:'down',arrowright:'right'}));
const layerNames = { feet:'Calzado',body:'Cuerpo',face:'Rostro',hair:'Pelo',accessory:'Accesorios' };
const presets = {
  feet:{'shoes-pink':'Rosa','shoes-cream':'Crema','shoes-lilac':'Lavanda'},
  body:{'outfit-pink':'Rosa','outfit-lilac':'Lavanda','outfit-peach':'Melocotón'},
  face:{'face-human':'Humana','face-bunny':'Conejita','face-cat':'Gatita'},
  hair:{'hair-pink':'Rosa','hair-honey':'Miel','hair-lavender':'Lavanda'},
  accessory:{'acc-bow':'Moño','acc-flower':'Flor','acc-glasses':'Gafas'},
};
const escapeHtml = value => String(value).replace(/[&<>"']/g,char=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char]));
const icon = name => '<img class="pixel-icon" src="assets/'+name+'.png" alt="" draggable="false">';
const itemName = (id) => items[id]?.name ?? id;
const count = id => state.inventory[id] ?? 0;
const affordable = price => state.money >= price;
const have = list => Object.entries(list).every(([id,n]) => count(id)>=n);
const ingredientsText = list => Object.entries(list).map(([id,n])=>n+' × '+itemName(id).toLowerCase()).join(' · ');
const button = (label,action,style='secondary',disabled=false) =>
  '<button type="button" class="'+style+'" data-action="'+action+'"'+(disabled?' disabled':'')+'>'+label+'</button>';

let view = 'city';
let currentNpc = null;
let shopTab = 'ingredients';
let editorLayer = 'body';
let editorColor = colors[1];
let editorTool = 'brush';
let editorSize = 2;
let solo = false;
let grid = false;
let layerCanvases = {};
let editorReady = false;
let editorSession = 0;
let presetChange = 0;
const editorUndo = [];
const editorCamera = { scale: 1, x: .5, y: .5 };
const editorMirror = { vertical: false, horizontal: false };
let editorSelection, editorClipboard, pasteAt;
let toolBeforePaste = 'lasso';
let cancelEditorGesture;
let roomItem = -1;
let kitchenTab = 'recipes';
let recipeCategory='Todos';
let recipeSearch='';
let run = null;
let room = null;
let joining = false;
let onlineTimer;
let soundContext;
let ambience;
let saveTimer;
let toastTimer;
let currentLocation = '';
let cookSerial = 0;

function fillIcons(root=document) {
  for (const element of $$('[data-icon]',root)) element.innerHTML=icon(element.dataset.icon);
}
fillIcons();

function writeSave() {
  try { localStorage.setItem(saveKey,JSON.stringify(state)); }
  catch { $('.saved').textContent='Guardado no disponible'; }
}

function save() {
  for (const [id,n] of Object.entries(state.inventory)) if (n>0) state.discovered[id] ??= state.day;
  writeSave();
  renderDiary();
  renderHud();
}

function applyMood(startMusic=false) {
  $('#viewport').dataset.mood=state.mood;
  const mood=moods[state.mood];
  $('#mood-icon').innerHTML=icon(mood.icon);
  $('#mood-label').textContent=state.mood==='day'?'Luz y música':mood.name;
  if (startMusic && state.music) {
    try {
      soundContext ??= new AudioContext();
      ambience ??= makeMusic(soundContext);
      soundContext.resume().catch(()=>{});
    } catch { /* Audio is optional. */ }
  }
  ambience?.set(state.music,state.district);
}

function playSound(hz=520, duration=.10) {
  if (!state.sound) return;
  try {
    soundContext ??= new AudioContext();
    if (soundContext.state==='suspended') soundContext.resume().catch(()=>{});
    const note=soundContext.createOscillator(), energy=soundContext.createGain();
    const t=soundContext.currentTime;
    note.type='triangle';
    note.frequency.setValueAtTime(hz,t);
    note.frequency.exponentialRampToValueAtTime(hz*1.23,t+duration);
    energy.gain.setValueAtTime(.04,t);
    energy.gain.exponentialRampToValueAtTime(.001,t+duration);
    note.connect(energy).connect(soundContext.destination);
    note.start(t);
    note.stop(t+duration);
  } catch { /* The game is also playable without audio. */ }
}

function toast(message) {
  const node=$('#toast');
  clearTimeout(toastTimer);
  node.textContent=message;
  node.hidden=false;
  toastTimer=setTimeout(()=>{node.hidden=true;},3200);
}

function announce(message) {
  if (!dialog.open) { toast(message); return; }
  let note=$('#modal-message');
  if (!note) {
    note=document.createElement('div');
    note.className='modal-message';
    note.id='modal-message';
    note.setAttribute('role','status');
    body.prepend(note);
  }
  note.textContent=message;
}

function hearts(n) {
  return '<span class="hearts" aria-label="'+n+' de 5 corazones">'+Array.from({length:5},(_,i)=>'<span class="'+(i<n?'':'empty')+'">'+icon(i<n?'heart':'heart-empty')+'</span>').join('')+'</span>';
}

function addFriend(id, amount=1) {
  state.friendships[id]=Math.max(0,Math.min(5,state.friendships[id]+amount));
}

function renderHud() {
  $('#day').textContent=state.day;
  $('#money').textContent=state.money;
  const sound=$('#sound');
  const isAudible=state.sound || state.music;
  sound.setAttribute('aria-label',isAudible?'Silenciar sonido':'Activar sonido');
  sound.setAttribute('aria-pressed',String(isAudible));
  sound.firstElementChild.innerHTML=icon(isAudible?'sound':'mute');
}

function renderDiary() {
  const heading=$('.diary-body>.section-label');
  const quest=$('#quest');
  const locals=Object.entries(neighbors).filter(([,n])=>n.district===state.district);
  const localIds=locals.map(([id])=>id);
  const active=localIds.find(id=>state.tasks[id]===1) ?? localIds.find(id=>state.tasks[id]===0);
  if (!active) {
    heading.textContent='ENCARGOS';
    quest.innerHTML='<article class="quest-card"><div class="quest-head"><span class="quest-icon">'+icon('heart')+'</span><div><h3>¡Barrio al día!</h3><p>Completaste los encargos de este barrio.</p></div></div></article>';
  } else {
    heading.textContent='ENCARGO ACTIVO';
    const n=neighbors[active];
    const step=state.tasks[active]===0?0:count(n.task.item)>0?2:1;
    const steps=active==='lulu'?['Habla con Lulú','Prepara la tarta','Lleva la tarta a Lulú']:
      ['Habla con '+n.name,'Consigue '+itemName(n.task.item).toLowerCase(),'Regresa con '+n.name];
    quest.innerHTML='<article class="quest-card"><div class="quest-head"><span class="quest-icon">'+icon(active==='lulu'?'strawberry':items[n.task.item].icon)+'</span><div><h3>'+n.task.title+'</h3><p>Recompensa · '+n.task.reward+' coras</p></div></div><div class="quest-progress"><div class="progress-track" role="progressbar" aria-label="Pasos del encargo" aria-valuemin="0" aria-valuemax="3" aria-valuenow="'+step+'"><span style="width:'+step/3*100+'%"></span></div><span>'+step+' / 3</span></div><div class="quest-step"><span>'+steps[step]+'</span><button type="button" data-guide="'+active+'">Ver</button></div></article>';
  }
  $('#neighbor-count').textContent=localIds.filter(id=>state.met[id]).length+' / '+localIds.length;
  $('#neighbors').innerHTML=locals.map(([id,n])=>
    '<button class="neighbor" data-neighbor="'+id+'"><span class="neighbor-avatar '+id+'"><img src="assets/'+id+'.png" alt=""></span><span class="neighbor-info"><b>'+n.name+'</b><small>'+n.description+'</small></span>'+hearts(state.friendships[id])+'</button>').join('');
  $('#diary-tip').textContent=state.district==='city' && state.tasks.lulu===1 && count('strawberry')===0 && count('cake')===0
    ? 'Hay fresas en el mercado. También puedes recoger una gratis en el huerto cada día.'
    : districts[state.district].tip;
  $('#collection-progress').textContent=activities.discovered()+' / '+activities.total;
}

function setNav() {
  for (const nav of $$('.nav-button')) {
    const active=nav.dataset.view===(dialog.open ? view : 'city');
    nav.classList.toggle('active',active);
    if (active) nav.setAttribute('aria-current','page');
    else nav.removeAttribute('aria-current');
  }
}

function changeView(next, option) {
  if (next==='city') {
    if (dialog.open) dialog.close();
    return;
  }
  if (document.fullscreenElement=== $('#viewport')) document.exitFullscreen().catch(()=>{});
  if (view==='editor' && next!=='editor') leaveEditor();
  view=next;
  dialog.classList.toggle('editor-dialog',next==='editor');
  if (next==='npc') currentNpc=option;
  if (markets[next]) shopTab=option ?? 'ingredients';
  if (next==='kitchen') kitchenTab=option ?? 'recipes';
  if (next!=='cooking') run=null;
  activities.enter(next,option);
  world.setPaused(true);
  if (!dialog.open) dialog.showModal();
  renderView();
  setNav();
  playSound(400);
}

function renderView() {
  const screens = {
    kitchen:['Cocina','chef',renderKitchen], cooking:['Cocina','chef',renderCooking],
    editor:['Taller de personaje','person',renderEditor], home:['Mi casa','house',renderHome],
    bag:['Inventario','bag',renderBag],
    gardenbeds:['Invernadero','plant',activities.render], journal:['Cuaderno','book',activities.render],
    fishing:['Pesca','fish-blue',activities.render], mood:['Luz y música','moon',activities.render],
    lighthouse:['Faro de Costa Brisa','lamp',activities.render],
    help:['Controles','help',renderHelp], friends:['Jugar con amigos','friends',renderFriends],
    npc:[neighbors[currentNpc]?.name,'heart',renderNpc],
  };
  const market=markets[view];
  const [name,image,render]=market?[market.name,market.icon,()=>renderShop(view)]:screens[view];
  title.textContent=name;
  $('#modal-icon').innerHTML=icon(image);
  render();
}

dialog.setAttribute('aria-labelledby','modal-title');
$('#close-dialog').addEventListener('click',()=>dialog.close());
dialog.addEventListener('click',event=>{
  if (event.target!==dialog) return;
  const rect=dialog.getBoundingClientRect();
  if (event.clientX<rect.left || event.clientX>rect.right || event.clientY<rect.top || event.clientY>rect.bottom) dialog.close();
});
dialog.addEventListener('close',()=>{
  if (dialog.open) return;
  if (view==='editor') leaveEditor();
  view='city';
  dialog.classList.remove('editor-dialog');
  activities.enter('city');
  run=null;
  world.setPaused(false);
  setNav();
});

function onInteract(id) {
  if (neighbors[id]) {
    if (!state.met[id]) { state.met[id]=true; addFriend(id); save(); }
    changeView('npc',id);
  } else if (id.startsWith('to-')) {
    switchDistrict(id.slice(3));
  } else if (id==='garden') {
    if (state.lastHarvest===state.day) { toast('Ya recogiste la fresa de hoy.'); return; }
    state.inventory.strawberry++;
    state.lastHarvest=state.day;
    save();
    playSound(720);
    toast('Recogiste 1 fresa.');
  } else if (fishing[id]) {
    changeView('fishing',id);
  } else if (id==='shells' || id==='herbs') {
    forage(id);
  } else changeView(id);
}

function forage(id) {
  if (state.foraged[id]===state.day) { toast('Ya recogiste lo que había hoy. Puedes volver mañana.'); return; }
  const findings=id==='shells'?['shell',state.day%2===0?'seaglass':'sanddollar']:['mint',state.day%2===0?'lavender':'chamomile'];
  for (const find of findings) state.inventory[find]=count(find)+1;
  state.foraged[id]=state.day;
  save();
  playSound(700,.16);
  toast('Encontraste '+findings.map(itemName).join(' y ').toLowerCase()+'.');
}

function onNear(mark) {
  const action=$('#world-action');
  action.hidden=!mark;
  if (!mark) return;
  const labels={garden:'Recoger una fresa',shells:'Buscar conchas',herbs:'Recoger hierbas',pond:'Pescar en el estanque',pier:'Pescar en el muelle'};
  $('#action-text').textContent=mark.npc?'Hablar con '+mark.name:
    labels[mark.id] ?? (mark.id.startsWith('to-')?'Ir a '+districts[mark.id.slice(3)].name:'Entrar · '+mark.name);
}

function onMove(player) {
  clearTimeout(saveTimer);
  saveTimer=setTimeout(writeSave,390);
  let location;
  if (state.district==='garden') location=player.y<286?'Paseo de la tetería':player.x>583?'Estanque de los lirios':'Sendero de los pétalos';
  else if (state.district==='coast') location=player.y>425?'Muelle':player.y<300?'Paseo del puerto':'Playa de las caracolas';
  else location=player.y>454?'Puente del arroyo':player.x<250 && player.y>342?'Huerto comunitario':player.y<260?'Paseo de las tiendas':'Plaza de las Flores';
  if (location!==currentLocation) { currentLocation=location; $('#location').textContent=location; }
}

function onPrank(id) {
  state.pranks++;
  save();
  playSound(570,.12);
  toast(id?neighbors[id].name+' · «'+neighbors[id].prank+'»':'¡Lluvia de confeti!');
}

const world=createWorld({canvas:$('#world'),viewport:$('#viewport'),overlay:$('#world-overlay'),player:state.position,district:state.district,onInteract,onNear,onMove,onPrank});
const activities=createActivities({state,body,save,announce,icon,button,itemName,navigate:goTo,openView:changeView,playSound,applyMood});

function renderDistricts() {
  const zone=districts[state.district];
  $('#district-title').textContent=zone.name;
  document.title='HeartCity · '+zone.name;
  $('#districts').innerHTML=Object.entries(districts).map(([id,d])=>'<button type="button" class="district-button" data-district="'+id+'" aria-pressed="'+(id===state.district)+'" aria-label="'+d.name+'">'+icon(d.icon)+'<span>'+d.short+'</span></button>').join('');
}

function switchDistrict(id) {
  if (id===state.district || !districts[id]) return;
  state.travels[state.district]={...state.position};
  state.district=id;
  world.setDistrict(id,state.travels[id] ?? districts[id].spawn);
  renderDistricts();
  if (room) world.setPeers(room.peers.filter(peer=>peer.district===id));
  applyMood();
  save();
}

function goTo(id,district=state.district) {
  const arrive=()=>{
    switchDistrict(district);
    world.approach(id);
  };
  if (!dialog.open) { arrive(); return; }
  dialog.addEventListener('close',arrive,{once:true});
  dialog.close();
}

const taskSources={
  tulip:['market','city'],lavender:['gardenbeds','garden'],minnow:['pond','garden'],shell:['shells','coast'],
};
function guideTask(id) {
  const n=neighbors[id], item=n.task.item;
  if (state.tasks[id]!==1 || count(item)>0) { goTo(id,n.district); return; }
  if (taskSources[item]) { goTo(...taskSources[item]); return; }
  if (n.district==='city' && count('strawberry')===0) { goTo('market','city'); return; }
  changeView('kitchen');
}

document.addEventListener('click',event=>{
  const menu=event.target.closest('[data-view]');
  if (menu) changeView(menu.dataset.view,menu.dataset.journal);
  const district=event.target.closest('[data-district]');
  if (district) switchDistrict(district.dataset.district);
  const friend=event.target.closest('[data-neighbor]');
  if (friend) goTo(friend.dataset.neighbor,neighbors[friend.dataset.neighbor].district);
  const guide=event.target.closest('[data-guide]');
  if (guide) guideTask(guide.dataset.guide);
  if (state.music && !ambience) applyMood(true);
});

$('#interact').addEventListener('click',()=>world.interact());
$('#sound').addEventListener('click',()=>{
  const active=!(state.sound || state.music);
  state.sound=active;
  state.music=active;
  applyMood(active);
  save();
  if (state.sound) playSound(480);
});
$('#touch-prank').addEventListener('click',()=>world.prank());
for (const control of $$('[data-dir]')) {
  control.addEventListener('pointerdown',event=>{
    control.setPointerCapture(event.pointerId);
    world.keys(control.dataset.dir,true);
  });
  for (const type of ['pointerup','pointercancel','lostpointercapture']) {
    control.addEventListener(type,()=>world.keys(control.dataset.dir,false));
  }
}

function toggleFullscreen() {
  if (document.fullscreenElement) document.exitFullscreen().catch(()=>{});
  else if ($('#viewport').requestFullscreen) $('#viewport').requestFullscreen().catch(()=>toast('Pantalla completa no disponible.'));
  else toast('Pantalla completa no disponible.');
}
$('#fullscreen').addEventListener('click',toggleFullscreen);

window.addEventListener('keydown',event=>{
  if (dialog.open || event.ctrlKey || event.metaKey || event.altKey) return;
  const key=event.key.toLowerCase(), dir=keys.get(key);
  if (dir) { event.preventDefault(); world.keys(dir,true); }
  if (!event.repeat && key==='e') world.interact();
  if (!event.repeat && key==='f') world.prank();
});
window.addEventListener('keyup',event=>{
  const dir=keys.get(event.key.toLowerCase());
  if (dir) world.keys(dir,false);
});
window.addEventListener('blur',()=>world.clearKeys());
window.addEventListener('pagehide',writeSave);

function renderHelp() {
  body.innerHTML='<div class="panel-grid"><div class="list-card"><h3>Moverte</h3><p><kbd>W</kbd> <kbd>A</kbd> <kbd>S</kbd> <kbd>D</kbd> o las flechas. También puedes tocar un punto del mapa para caminar hasta allí.</p></div><div class="list-card"><h3>Interactuar</h3><p>Pulsa <kbd>E</kbd> cerca de un vecino o una puerta. Si tocas su nombre, tu personaje se acerca.</p></div><div class="list-card"><h3>Hacer travesuras</h3><p>Pulsa <kbd>F</kbd> o el botón de confeti. Los vecinos reaccionan si están cerca.</p></div><div class="list-card"><h3>Continuar tu partida</h3><p>El juego guarda el progreso en este navegador. Descansa en casa para empezar otro día.</p></div></div>';
}

function renderNpc(line) {
  const id=currentNpc, n=neighbors[id], task=state.tasks[id];
  const canDeliver=task===1 && count(n.task.item)>0;
  const speech=line ?? [n.task.offer,n.task.offer,n.task.done][task];
  const gifts=Object.entries(state.inventory).filter(([item,number])=>number>0 && items[item]?.sell);
  body.innerHTML='<div class="conversation"><img class="npc-big" src="assets/'+id+'.png" alt=""><div><h3>'+n.name+'</h3><p>'+n.description+'</p>'+hearts(state.friendships[id])+'</div></div>'+
    (task===0?'<p class="bubble">'+n.introduction+'</p>':'')+'<div class="bubble">'+escapeHtml(speech)+'</div>'+
    '<div class="action-row">'+(task===0?button('Aceptar encargo','accept','primary'):canDeliver?button('Entregar '+itemName(n.task.item).toLowerCase(),'deliver','primary'):'')+button('Conversar','chat')+
    (task===1 && !canDeliver ? button('Buscar lo que falta','guide-task:'+id):'')+'</div>'+
    (gifts.length?'<h3 class="section-heading">Regalar</h3><div class="chips">'+gifts.map(([item,number])=>button(icon(items[item].icon)+escapeHtml(itemName(item))+' · '+number,'gift:'+item)).join('')+'</div>':'');
}

function renderShop(kind) {
  const buy=markets[kind].goods;
  const sell=Object.entries(state.inventory).filter(([id,n])=>n>0 && items[id]?.sell);
  const tabs='<div class="tabs">'+[['ingredients','Comprar'],['sell','Vender']].map(([value,label])=>'<button data-action="shop-tab:'+value+'" aria-pressed="'+(shopTab===value)+'">'+label+'</button>').join('')+'</div>';
  const cards=shopTab==='sell'?sell.map(([id,n])=>shopCard(id,items[id].sell,'sell',n)):
    buy.map(id=>shopCard(id,items[id].price,'buy',count(id)));
  const ownSale = shopTab==='sell' ? state.ownMeals.map((meal,i)=>'<article class="list-card"><div class="item-title">'+icon('cake')+'<h3>'+escapeHtml(meal.name)+'</h3></div><p>Receta propia</p>'+button('Vender · '+meal.value+' coras','sell-own:'+i,'primary')+'</article>') : [];
  body.innerHTML=tabs+((cards.length || ownSale.length)?'<div class="panel-grid">'+cards.join('')+ownSale.join('')+'</div>':'<p>Los platos que prepares aparecerán aquí.</p>');
}

function shopCard(id,price,mode,amount) {
  return '<div class="list-card"><div class="item-title">'+icon(items[id].icon)+'<h3>'+itemName(id)+'</h3></div><p>Tienes '+amount+'</p>'+
    button((mode==='buy'?'Comprar':'Vender')+' · '+price+' coras',mode+':'+id,mode==='buy'?'primary':'secondary',mode==='buy' && !affordable(price))+'</div>';
}
function renderBag() {
  const grouped=Object.entries(state.inventory).filter(([,n])=>n>0);
  const own=state.ownMeals.map(meal=>'<span class="chip">'+icon('cake')+escapeHtml(meal.name)+'</span>');
  body.innerHTML='<div class="action-row"><span class="chip">'+icon('coin')+state.money+' coras</span><span class="chip">'+icon('confetti')+state.pranks+' '+(state.pranks===1?'travesura':'travesuras')+'</span></div><h3 class="section-heading">En tu mochila</h3><div class="chips">'+
    (grouped.length || own.length ? grouped.map(([id,n])=>'<span class="chip">'+icon(items[id].icon)+itemName(id)+' × '+n+'</span>').join('')+own.join(''):'<p class="form-note">Tu mochila está vacía.</p>')+'</div>'+
    '<div class="action-row">'+button('Ir al mercado','guide-market')+button('Abrir cocina','open-kitchen')+'</div>';
}

function recipeCard(recipe,index=null) {
  const fromBook=index===null;
  const name=fromBook?itemName(recipe.id):escapeHtml(recipe.name);
  return '<article class="list-card"><div class="item-title">'+icon(fromBook?items[recipe.id].icon:'cake')+'<h3>'+name+'</h3></div><p>'+ingredientsText(recipe.ingredients)+'</p>'+
    button(have(recipe.ingredients)?'Cocinar':'Faltan ingredientes',fromBook?'recipe:'+recipe.id:'own-recipe:'+index,'primary',!have(recipe.ingredients))+'</article>';
}

function renderKitchen() {
  const tabs='<div class="tabs">'+[['recipes','Recetario'],['custom','Crear receta']].map(([value,label])=>'<button data-action="kitchen-tab:'+value+'" aria-pressed="'+(kitchenTab===value)+'">'+label+'</button>').join('')+'</div>';
  if (kitchenTab==='recipes') {
    const filters='<div class="recipe-filters"><div class="tabs">'+['Todos','Dulces','Bebidas','Salados'].map(category=>'<button data-action="recipe-category:'+category+'" aria-pressed="'+(recipeCategory===category)+'">'+category+'</button>').join('')+'</div><label class="field"><span class="visually-hidden">Buscar receta</span><input type="search" id="recipe-search" placeholder="Buscar receta" value="'+escapeHtml(recipeSearch)+'"></label></div>';
    body.innerHTML=tabs+filters+'<div class="panel-grid" id="recipe-list"></div>'+
      (state.ownRecipes.length?'<h3 class="section-heading">Mis recetas</h3><div class="panel-grid">'+state.ownRecipes.map(recipeCard).join('')+'</div>':'')+
      '<div class="action-row">'+button('Comprar ingredientes','guide-local')+'</div>';
    const results=$('#recipe-list');
    const search=$('#recipe-search');
    const update=()=>{
      const clean=(text)=>text.normalize('NFD').replace(/\p{M}/gu,'').toLocaleLowerCase('es');
      const visible=recipes.filter(recipe=>(recipeCategory==='Todos' || recipe.category===recipeCategory) &&
        clean(itemName(recipe.id)+' '+ingredientsText(recipe.ingredients)).includes(clean(recipeSearch.trim())));
      results.innerHTML=visible.length?visible.map(recipe=>recipeCard(recipe)).join(''):'<p class="form-note">No hay recetas que coincidan.</p>';
    };
    search.addEventListener('input',()=>{recipeSearch=search.value; update();});
    update();
  } else {
    body.innerHTML=tabs+'<form id="custom-form"><label class="field">Nombre de la receta <input name="name" required maxlength="28" placeholder="Mi postre"></label><h3 class="section-heading">Elige entre 2 y 4 ingredientes</h3><div class="panel-grid">'+ingredients.map(id=>'<label class="ingredient-choice">'+icon(items[id].icon)+'<span>'+itemName(id)+' <small>(tienes '+count(id)+')</small></span><input type="checkbox" name="ingredient" value="'+id+'"></label>').join('')+
      '</div><label class="field prep-field">Acabado <select name="method"><option value="cold">Mezclar y servir</option><option value="baked">Hornear</option><option value="brew">Preparar una infusión</option><option value="plate">Decorar el plato</option></select></label><div class="action-row"><button class="primary" type="submit">Guardar receta</button></div></form>';
  }
}

body.addEventListener('submit',event=>{
  if (event.target.id!=='custom-form') return;
  event.preventDefault();
  const form=new FormData(event.target);
  const name=String(form.get('name')).trim();
  const selected=form.getAll('ingredient').filter(id=>ingredients.includes(id));
  if (!name || selected.length<2 || selected.length>4) { announce('Escribe un nombre y elige entre 2 y 4 ingredientes.'); return; }
  const recipe={name,ingredients:Object.fromEntries(selected.map(id=>[id,1])),games:selected.includes('strawberry')?['chop','mix']:['mix']};
  const finish={baked:'bake',brew:'brew',plate:'plate'}[form.get('method')];
  if (finish) recipe.games.push(finish);
  state.ownRecipes.push(recipe);
  save();
  kitchenTab='recipes';
  renderKitchen();
  announce('Guardaste «'+name+'» en tu recetario.');
});

function startCooking(recipe) {
  if (!recipe || !have(recipe.ingredients)) return;
  run={recipe,step:0,serial:++cookSerial,done:new Set(),mixes:0,brew:0,decorations:new Set(),start:performance.now()};
  changeView('cooking');
}

function nextCookingStep() {
  run.step++;
  run.start=performance.now();
  if (run.step>=run.recipe.games.length) {
    const recipe=run.recipe;
    if (!have(recipe.ingredients)) { changeView('kitchen'); announce('Te faltan ingredientes.'); return; }
    for (const [id,n] of Object.entries(recipe.ingredients)) state.inventory[id]-=n;
    if (recipe.id) state.inventory[recipe.id]=count(recipe.id)+1;
    else state.ownMeals.push({name:recipe.name,value:10+Object.keys(recipe.ingredients).length*7});
    save();
    playSound(840,.2);
  } else playSound(570);
  renderCooking();
}

function renderCooking() {
  const {recipe,step}=run;
  const name=recipe.id?itemName(recipe.id):recipe.name;
  const image=recipe.id?items[recipe.id].icon:'cake';
  const activity=recipe.games[step];
  const heading='<div class="cooking-summary">'+icon(image)+'<div><h3>'+escapeHtml(name)+'</h3><p>'+(activity?'Paso '+(step+1)+' de '+recipe.games.length:'¡Receta terminada!')+'</p></div></div>';
  if (!activity) {
    body.innerHTML=heading+'<div class="subpanel"><h3>Guardado en tu inventario</h3><p>Puedes venderlo en el mercado o usarlo para un encargo.</p></div><div class="action-row">'+button('Volver al recetario','open-kitchen','primary')+button('Ver inventario','open-bag')+'</div>';
    return;
  }
  if (activity==='chop') {
    const produce=['strawberry','peach','lemon','tomato','berry'].find(id=>recipe.ingredients[id]) ?? 'strawberry';
    const buttons=Array.from({length:6},(_,i)=>'<button data-action="chop:'+i+'" class="'+(run.done.has(i)?'done':'')+'" aria-label="'+(run.done.has(i)?'Trozo cortado':'Cortar trozo '+(i+1))+'" '+(run.done.has(i)?'disabled':'')+'>'+icon(items[produce].icon)+'</button>');
    body.innerHTML=heading+'<div class="cooking-game"><h3>Corta los trozos de '+itemName(produce).toLowerCase()+'</h3><p>Pulsa cada uno de los trozos en la tabla.</p><div class="chop-grid">'+buttons.join('')+'</div><p role="status">'+run.done.size+' / 6 cortes</p></div>';
  } else if (activity==='mix') {
    body.innerHTML=heading+'<div class="cooking-game"><h3>Mezcla los ingredientes</h3><div class="meter" role="progressbar" aria-label="Mezcla" aria-valuemin="0" aria-valuemax="8" aria-valuenow="'+run.mixes+'"><span style="width:'+run.mixes/8*100+'%"></span></div>'+button('Dar una vuelta · '+run.mixes+' / 8','mix','primary')+'</div>';
  } else if (activity==='brew') {
    const instructions=['Vierte un poco de agua','Añade los ingredientes','Sirve con cuidado'];
    const labels=['Verter agua','Añadir ingredientes','Servir'];
    body.innerHTML=heading+'<div class="cooking-game brew-step"><div class="brew-visual">'+icon('tea')+'</div><h3>'+instructions[run.brew]+'</h3><p>Preparación '+(run.brew+1)+' de 3</p>'+button(labels[run.brew],'brew','primary')+'</div>';
  } else if (activity==='plate') {
    const options=[['heart','Corazón'],['mintleaf','Hojita'],['strawberry','Fresa'],['sparkle','Estrellita'],['daisy','Flor'],['berry','Arándano']];
    body.innerHTML=heading+'<div class="cooking-game"><div class="plate-preview">'+icon(image)+'<div>'+[...run.decorations].map(icon).join('')+'</div></div><h3>Decora el plato</h3><p>Elige lo que te apetezca ponerle encima.</p><div class="chips">'+options.map(([id,label])=>button(icon(id)+label,'plate:'+id,'secondary',run.decorations.has(id))).join('')+'</div>'+button('Servir el plato','plate-done','primary')+'</div>';
  } else {
    body.innerHTML=heading+'<div class="cooking-game"><h3>Hornea a punto</h3><p>Cuando el horno llegue a la zona verde, puedes sacar el plato con calma.</p><div class="meter" aria-hidden="true"><i style="left:57%;width:25%"></i><em id="heat"></em></div>'+button('Sacar del horno','bake','primary',true)+'<p id="oven-status" class="form-note" role="status">Calentando el horno…</p></div>';
    const indicator=$('#heat'), serial=run.serial;
    const control=$('[data-action="bake"]',body);
    const heatFrame=time=>{
      if (!indicator.isConnected || view!=='cooking' || run?.serial!==serial) return;
      const heat=bakeHeat(time);
      indicator.style.left=heat*100+'%';
      if (heat>=.70) {
        control.disabled=false;
        $('#oven-status').textContent='Listo. Sácalo cuando quieras.';
        return;
      }
      requestAnimationFrame(heatFrame);
    };
    requestAnimationFrame(heatFrame);
  }
}
const bakeHeat=time=>Math.max(0,Math.min(.70,(time-run.start)*.00032));

function renderHome() {
  const house=houses[state.house];
  const types=Object.entries(houses).map(([id,model])=>{
    const owned=state.ownedHouses.includes(id);
    const label=state.house===id?'Tu casa':owned?'Elegir':model.price+' coras';
    return '<article class="list-card"><div class="item-title">'+icon('house')+'<h3>'+model.name+'</h3></div>'+button(label,'house-type:'+id,'secondary',state.house===id || (!owned && !affordable(model.price)))+'</article>';
  }).join('');
  body.innerHTML='<div class="home-board" id="home-board" style="background:linear-gradient(0deg,'+(state.floor ?? house.floor)+' 0 66%,'+(state.wallpaper ?? house.wall)+' 66%)"><div class="room-window"></div><div class="room-rug" style="background:'+house.rug+'"></div>'+state.decor.map((item,i)=>
    '<button type="button" class="room-item'+(roomItem===i?' selected':'')+'" aria-label="'+furniture[item.id].name+'" data-action="select-room:'+i+'" style="left:'+item.x+'%;top:'+item.y+'%;transform:rotate('+item.angle+'deg)">'+icon(furniture[item.id].icon)+'</button>').join('')+
    '<span class="room-board-hint">'+(roomItem>=0?'Toca dónde quieres colocarlo':'Toca un mueble para moverlo')+'</span></div>'+
    '<div class="action-row">'+button('Cocinar','open-kitchen','primary')+button('Descansar · siguiente día','rest')+(roomItem>=0?button('Girar mueble','rotate')+button('Guardar mueble','put-away'):'')+'</div>'+
    '<h3 class="section-heading">Tipo de casa</h3><div class="panel-grid">'+types+'</div><div class="decor-colors"><label class="field">Color de pared <input type="color" id="wallpaper" value="'+(state.wallpaper ?? house.wall)+'"></label><label class="field">Color del piso <input type="color" id="floor" value="'+(state.floor ?? house.floor)+'"></label>'+button('Restaurar colores','reset-house-colors')+'</div>'+
    '<h3 class="section-heading">Muebles</h3><div class="panel-grid">'+Object.entries(furniture).map(([id,value])=>'<article class="list-card"><div class="item-title">'+icon(value.icon)+'<h3>'+value.name+'</h3></div>'+button('Comprar · '+value.price+' coras','furniture:'+id,'secondary',!affordable(value.price))+(state.stored[id]?button('Colocar · '+state.stored[id]+' guardado(s)','place-stored:'+id):'')+'</article>').join('')+'</div>';
  const board=$('#home-board');
  board.addEventListener('click',event=>{
    if (event.target.closest('.room-item') || roomItem<0) return;
    const rect=board.getBoundingClientRect(), item=state.decor[roomItem];
    item.x=Math.max(10,Math.min(90,(event.clientX-rect.left)/rect.width*100));
    item.y=Math.max(44,Math.min(83,(event.clientY-rect.top)/rect.height*100));
    roomItem=-1;
    save();
    renderHome();
  });
  for (const field of ['wallpaper','floor']) {
    $('#'+field).addEventListener('input',event=>{
      state[field]=event.target.value;
      board.style.background='linear-gradient(0deg,'+(state.floor ?? house.floor)+' 0 66%,'+(state.wallpaper ?? house.wall)+' 66%)';
      writeSave();
    });
  }
}

function newLayer() {
  const layer=document.createElement('canvas');
  layer.width=128;
  layer.height=128;
  layer.getContext('2d').imageSmoothingEnabled=false;
  return layer;
}

function loadImage(reference) {
  if (!reference) return Promise.resolve(null);
  const preset=!reference.startsWith('data:');
  const image=preset?asset(reference):new Image();
  if (!preset) image.src=reference;
  return image.decode().then(()=>image,()=>null);
}

async function prepareLayers() {
  const session=++editorSession;
  const loaded=await Promise.all(Object.keys(layerNames).map(async id=>{
    const canvas=newLayer(), image=await loadImage(state.art[id]);
    if (image) canvas.getContext('2d').drawImage(image,0,0,128,128);
    return [id,canvas];
  }));
  if (session!==editorSession) return;
  layerCanvases=Object.fromEntries(loaded);
  editorReady=true;
  updateAvatar();
  if (view==='editor' && dialog.open) renderEditor();
}

function updateAvatar() {
  const canvas=newLayer(), context=canvas.getContext('2d');
  for (const layer of Object.values(layerCanvases)) context.drawImage(layer,0,0);
  world.setAvatar(canvas);
}

function leaveEditor() {
  cancelEditorGesture?.();
  cancelEditorGesture=undefined;
  editorSelection=pasteAt=undefined;
  if (editorTool==='paste') editorTool=toolBeforePaste;
  if (editorReady) editorSession++;
}

function drawEditor() {
  const canvas=$('#pixel-editor');
  const preview=$('#studio-avatar');
  if (!canvas || !preview) return;
  const context=canvas.getContext('2d'), avatar=preview.getContext('2d');
  context.clearRect(0,0,128,128);
  avatar.clearRect(0,0,128,128);
  for (const [id,layer] of Object.entries(layerCanvases)) {
    if (!solo || id===editorLayer) context.drawImage(layer,0,0);
    avatar.drawImage(layer,0,0);
  }
}

function captureArt(ids) {
  return ids.map(id=>({
    id,
    pixels:layerCanvases[id].getContext('2d').getImageData(0,0,128,128),
  }));
}

function restoreArt(snapshots) {
  for (const {id,pixels} of snapshots) {
    layerCanvases[id].getContext('2d').putImageData(pixels,0,0);
  }
}

function saveArt(snapshots) {
  for (const {id} of snapshots) state.art[id]=layerCanvases[id].toDataURL();
  writeSave();
  updateAvatar();
  drawEditor();
  $('[data-action="undo"]',body).disabled=editorUndo.length===0;
}

function rememberArt(snapshots) {
  editorUndo.push(snapshots);
  if (editorUndo.length>20) editorUndo.shift();
  saveArt(snapshots);
}

function studioNotice(message) {
  $('#studio-notice').textContent=message;
}

function updateStudioTools() {
  $('#pixel-viewport').dataset.tool=editorTool;
  for (const control of $$('[data-action^="tool:"]',body)) {
    control.setAttribute('aria-pressed',String(control.dataset.action==='tool:'+editorTool));
  }
  $('[data-action="copy-art"]',body).disabled=!editorSelection;
  const paste=$('[data-action="paste-art"]',body);
  paste.disabled=!editorClipboard;
  paste.setAttribute('aria-pressed',String(editorTool==='paste'));
  $('.studio-paste-label',paste).textContent=editorTool==='paste'?'Cancelar':'Pegar';
}

function drawStudioSelection(path=editorSelection?.path) {
  const overlay=$('#studio-selection');
  if (!overlay) return;
  const context=overlay.getContext('2d');
  context.clearRect(0,0,128,128);
  if (editorTool==='paste' && pasteAt) {
    context.globalAlpha=.65;
    context.drawImage(editorClipboard,pasteAt.x,pasteAt.y);
    context.globalAlpha=1;
    path=new Path2D();
    path.rect(pasteAt.x,pasteAt.y,editorClipboard.width,editorClipboard.height);
  }
  if (!path) return;
  context.strokeStyle='#fff6fc';
  context.lineWidth=1.3;
  context.stroke(path);
  context.strokeStyle='#8a265f';
  context.lineWidth=.7;
  context.setLineDash([2,1.5]);
  context.stroke(path);
  context.setLineDash([]);
}

function setEditorTool(tool) {
  editorTool=tool;
  if (tool!=='paste') pasteAt=undefined;
  updateStudioTools();
  drawStudioSelection();
}

function copyEditorRegion() {
  cancelEditorGesture?.();
  if (!editorSelection) return;
  const {x,y,width,height,path}=editorSelection;
  const source=layerCanvases[editorLayer].getContext('2d');
  const pixels=source.getImageData(x,y,width,height);
  let hasColor=false;
  for (let row=0;row<height;row++) {
    for (let column=0;column<width;column++) {
      const alpha=(row*width+column)*4+3;
      if (!source.isPointInPath(path,x+column+.5,y+row+.5,'evenodd')) pixels.data[alpha]=0;
      if (pixels.data[alpha]) hasColor=true;
    }
  }
  if (!hasColor) { studioNotice('La selección no contiene píxeles en esta capa.'); return; }
  const clipboard=document.createElement('canvas');
  clipboard.width=width;
  clipboard.height=height;
  clipboard.getContext('2d').putImageData(pixels,0,0);
  editorClipboard=clipboard;
  updateStudioTools();
  studioNotice('Copiaste la selección. Puedes pegarla en otra capa.');
}

function positionEditorPaste(point) {
  pasteAt={
    x:Math.max(0,Math.min(128-editorClipboard.width,Math.floor(point.x*128)-Math.floor(editorClipboard.width/2))),
    y:Math.max(0,Math.min(128-editorClipboard.height,Math.floor(point.y*128)-Math.floor(editorClipboard.height/2))),
  };
  drawStudioSelection();
}

function beginEditorPaste() {
  if (!editorClipboard || editorTool==='paste') return;
  cancelEditorGesture?.();
  toolBeforePaste=editorTool;
  editorSelection=undefined;
  setEditorTool('paste');
  positionEditorPaste(editorCamera);
  $('#pixel-viewport').focus({ preventScroll:true });
  studioNotice('Toca el lienzo donde quieras pegar la selección.');
}

function finishEditorPaste() {
  if (!pasteAt) return;
  presetChange++;
  const previous=captureArt([editorLayer]);
  layerCanvases[editorLayer].getContext('2d').drawImage(editorClipboard,pasteAt.x,pasteAt.y);
  setEditorTool(toolBeforePaste);
  rememberArt(previous);
  studioNotice('Pegaste la selección en '+layerNames[editorLayer].toLowerCase()+'.');
}

function cancelEditorPaste() {
  cancelEditorGesture?.();
  setEditorTool(toolBeforePaste);
  studioNotice('');
}

function toggleEditorMirror(axis, control) {
  cancelEditorGesture?.();
  editorMirror[axis]=!editorMirror[axis];
  control.setAttribute('aria-pressed',String(editorMirror[axis]));
  $('#pixel-viewport').classList.toggle('mirror-'+axis,editorMirror[axis]);
}

function setEditorColor(color) {
  editorColor=color;
  $('#custom-color').value=color;
  for (const control of $$('.studio-palette button',body)) {
    control.setAttribute('aria-pressed',String(control.dataset.action==='color:'+color));
  }
  if (editorTool!=='brush') {
    cancelEditorGesture?.();
    setEditorTool('brush');
  }
}

function renderEditor() {
  cancelEditorGesture?.();
  if (!editorReady) { body.innerHTML='<p>Preparando tu personaje…</p>'; return; }
  const layerLabel=layerNames[editorLayer];
  const layers=Object.entries(layerNames).map(([id,label])=>'<button type="button" data-action="layer:'+id+'" aria-pressed="'+(id===editorLayer)+'">'+label+'</button>').join('');
  const tools=[['brush','Lápiz','editor-pencil'],['erase','Borrador','editor-eraser'],['pan','Mover','editor-move'],['lasso','Lazo','editor-lasso']]
    .map(([id,label,image])=>'<button type="button" data-action="tool:'+id+'" aria-pressed="'+(id===editorTool)+'">'+icon(image)+label+'</button>').join('');
  const swatches=colors.map(color=>'<button type="button" aria-label="Color '+color+'" data-action="color:'+color+'" style="--swatch:'+color+'" aria-pressed="'+(editorColor===color)+'"></button>').join('');
  const templates=Object.entries(presets[editorLayer]).map(([id,label])=>button(label,'preset:'+id)).join('');
  body.innerHTML=`
    <div class="studio-layers" role="group" aria-label="Capas">
      <span class="studio-layers-label">${icon('editor-layers')} <span>Capas</span></span>
      <div class="studio-layer-buttons">${layers}</div>
    </div>
    <div class="studio-layout">
      <section class="studio-workbench" aria-label="Área de dibujo">
        <div class="studio-board-head">
          <div><h3>${layerLabel}</h3><small>128 × 128 px</small></div>
          <div class="studio-view-buttons">
            <button type="button" data-action="grid" aria-pressed="${grid}">${icon('editor-grid')} Cuadrícula</button>
            <button type="button" data-action="solo" aria-pressed="${solo}">Solo capa</button>
          </div>
        </div>
        <div class="studio-toolbar">
          <div class="studio-tools" role="group" aria-label="Herramientas de dibujo">${tools}</div>
          <button type="button" class="studio-undo" data-action="undo" aria-label="Deshacer"${editorUndo.length===0?' disabled':''}>${icon('editor-undo')} <span>Deshacer</span></button>
        </div>
        <div class="studio-edit-strip">
          <div class="studio-selection-tools" role="group" aria-label="Copiar y pegar">
            <button type="button" data-action="copy-art">${icon('editor-copy')} Copiar</button>
            <button type="button" data-action="paste-art" aria-pressed="false">${icon('editor-paste')} <span class="studio-paste-label">Pegar</span></button>
          </div>
          <div class="studio-mirrors" role="group" aria-label="Espejo del trazo">
            <span>Espejo</span>
            <button type="button" data-action="mirror:vertical" aria-pressed="${editorMirror.vertical}" aria-label="Espejo vertical" title="Espejo vertical · izquierda y derecha">↔</button>
            <button type="button" data-action="mirror:horizontal" aria-pressed="${editorMirror.horizontal}" aria-label="Espejo horizontal" title="Espejo horizontal · arriba y abajo">↕</button>
          </div>
        </div>
        <div class="studio-palette studio-quick-colors" role="group" aria-label="Paleta de colores">${swatches}</div>
        <div class="studio-board">
          <div class="pixel-wrap${editorMirror.vertical?' mirror-vertical':''}${editorMirror.horizontal?' mirror-horizontal':''}" id="pixel-viewport" tabindex="0" role="group" data-tool="${editorTool}"
            aria-label="Lienzo del personaje" aria-describedby="studio-zoom-help">
            <div class="pixel-stage${grid?' grid-on':''}">
              <canvas id="pixel-editor" width="128" height="128" aria-label="Dibujo de 128 por 128 píxeles"></canvas>
              <span class="studio-axis axis-vertical" aria-hidden="true"></span>
              <span class="studio-axis axis-horizontal" aria-hidden="true"></span>
              <canvas id="studio-selection" width="128" height="128" aria-hidden="true"></canvas>
            </div>
          </div>
        </div>
        <div class="studio-bottom-bar">
          <div class="studio-zoom" role="group" aria-label="Zoom del lienzo">
            <button type="button" data-zoom="out" aria-label="Alejar">−</button>
            <output aria-label="Nivel de zoom">1×</output>
            <button type="button" data-zoom="in" aria-label="Acercar">+</button>
            <button type="button" data-zoom="reset">Ajustar</button>
          </div>
          <button type="button" class="studio-clear" data-action="clear-art" title="Borra todas las capas. Puedes deshacerlo.">
            ${icon('editor-bin')} Borrar todo
          </button>
        </div>
        <div class="studio-message">
          <p id="studio-zoom-help" class="studio-hint">Usa la rueda o pellizca para ampliar. Con Mover puedes desplazar el lienzo.</p>
          <p id="studio-notice" class="studio-notice" role="status"></p>
        </div>
      </section>
      <div class="studio-sidebar">
        <section class="studio-panel studio-preview">
          <div class="studio-avatar-frame">
            <canvas id="studio-avatar" width="128" height="128" aria-label="Vista previa del personaje completo"></canvas>
          </div>
          <div>
            <h3>Vista previa</h3>
            <label class="field">Nombre <input id="avatar-name" maxlength="20" value="${escapeHtml(state.name)}"></label>
          </div>
        </section>
        <section class="studio-panel">
          <div class="studio-colors-heading"><h3>Colores</h3>
            <input id="custom-color" type="color" aria-label="Elegir un color personalizado" title="Color personalizado" value="${editorColor}">
          </div>
          <div class="studio-palette" role="group" aria-label="Paleta de colores">${swatches}</div>
          <label class="field">Tamaño del trazo
            <select id="editor-size">${[1,2,4,8].map(n=>'<option value="'+n+'"'+(editorSize===n?' selected':'')+'>'+n+' px</option>').join('')}</select>
          </label>
        </section>
        <section class="studio-panel">
          <h3>Plantillas de ${layerLabel.toLowerCase()}</h3>
          <div class="studio-template-list">${templates}${button('Vaciar capa','clear-layer')}</div>
        </section>
      </div>
    </div>`;
  $('#avatar-name').addEventListener('change',event=>{
    state.name=event.target.value.trim() || 'Tú';
    event.target.value=state.name;
    writeSave();
  });
  $('#editor-size').addEventListener('change',event=>{editorSize=Number(event.target.value);});
  $('#custom-color').addEventListener('input',event=>setEditorColor(event.target.value));
  drawEditor();
  updateStudioTools();
  drawStudioSelection();
  setupEditorDrawing();
}

function setupEditorDrawing() {
  const id=editorLayer;
  const context=layerCanvases[id].getContext('2d');
  const within=value=>Math.max(0,Math.min(127,Math.floor(value*128)));
  const canvasPoint=point=>({x:point.x*128,y:point.y*128});
  let last, previous, mode, draft;

  function paint(point) {
    const next={x:within(point.x),y:within(point.y)};
    const start=last ?? next;
    const size=editorSize, half=Math.floor(size/2);
    const total=Math.max(1,Math.abs(next.x-start.x),Math.abs(next.y-start.y));
    const stamp=(x,y)=> {
      if (mode==='erase') context.clearRect(x,y,size,size);
      else context.fillRect(x,y,size,size);
    };
    context.fillStyle=editorColor;
    for (let i=0;i<=total;i++) {
      const x=Math.round(start.x+(next.x-start.x)*i/total)-half;
      const y=Math.round(start.y+(next.y-start.y)*i/total)-half;
      const mirrorX=128-x-size, mirrorY=128-y-size;
      stamp(x,y);
      if (editorMirror.vertical) stamp(mirrorX,y);
      if (editorMirror.horizontal) stamp(x,mirrorY);
      if (editorMirror.vertical && editorMirror.horizontal) stamp(mirrorX,mirrorY);
    }
    last=next;
    drawEditor();
  }

  function move(point) {
    if (mode==='lasso') {
      const next=canvasPoint(point), previousPoint=draft.at(-1);
      if (Math.hypot(next.x-previousPoint.x,next.y-previousPoint.y)<.5) return;
      draft.push(next);
      drawStudioSelection(lassoPath(draft,false));
    } else if (mode==='paste') positionEditorPaste(point);
    else paint(point);
  }

  cancelEditorGesture=mountEditorViewport({
    viewport:$('#pixel-viewport'),stage:$('.pixel-stage',body),controls:$('.studio-zoom',body),
    camera:editorCamera,tool:()=>editorTool,
    beginStroke(point) {
      mode=editorTool;
      if (mode==='lasso') {
        draft=[canvasPoint(point)];
        studioNotice('');
        drawStudioSelection(lassoPath(draft,false));
      } else if (mode==='paste') positionEditorPaste(point);
      else {
        presetChange++;
        previous=captureArt([id]);
        last=null;
        studioNotice('');
        paint(point);
      }
    },
    moveStroke:move,
    hover(point) {
      if (editorTool==='paste') positionEditorPaste(point);
    },
    endStroke(commit) {
      if (mode==='lasso') {
        if (commit) {
          editorSelection=lassoRegion(draft,128);
          updateStudioTools();
          studioNotice('Selección lista. Pulsa Copiar para guardarla.');
        }
        drawStudioSelection();
      } else if (mode==='paste') {
        if (commit) finishEditorPaste();
      } else if (commit) rememberArt(previous);
      else { restoreArt(previous); drawEditor(); }
      previous=last=draft=mode=null;
    },
  });
}

async function applyLayer(reference) {
  const layerId=editorLayer;
  const session=editorSession, change=++presetChange;
  const image=await loadImage(reference);
  if (view!=='editor' || !dialog.open || session!==editorSession || change!==presetChange || layerId!==editorLayer) return;
  cancelEditorGesture?.();
  const previous=captureArt([layerId]);
  const context=layerCanvases[layerId].getContext('2d');
  context.clearRect(0,0,128,128);
  if (image) context.drawImage(image,0,0,128,128);
  rememberArt(previous);
  studioNotice(reference?'Plantilla aplicada.':'Vaciaste la capa '+layerNames[layerId].toLowerCase()+'.');
}

function clearEditorArt() {
  if (editorTool==='paste') cancelEditorPaste();
  else cancelEditorGesture?.();
  editorSelection=undefined;
  updateStudioTools();
  drawStudioSelection();
  presetChange++;
  const previous=captureArt(Object.keys(layerNames));
  for (const layer of Object.values(layerCanvases)) layer.getContext('2d').clearRect(0,0,128,128);
  rememberArt(previous);
  studioNotice('Vaciaste todas las capas.');
}

function undoEditorArt() {
  cancelEditorGesture?.();
  presetChange++;
  const previous=editorUndo.pop();
  if (!previous) return;
  restoreArt(previous);
  saveArt(previous);
  studioNotice(previous.length>1?'Recuperaste todas las capas.':'Deshiciste el último cambio.');
}

function renderFriends() {
  if (room) {
    body.innerHTML='<div class="subpanel"><h3>Código de la sala</h3><div class="room-code">'+room.code+'</div><p>Comparte el código con quien tenga acceso a esta misma dirección del juego.</p><div class="action-row">'+button('Copiar código','copy-room','primary')+button('Salir de la sala','leave-room')+'</div></div><h3 class="section-heading">En el barrio</h3><div class="chips" id="room-people"></div>';
    updateRoomPeople();
  } else {
    body.innerHTML='<div class="room-codes"><div class="subpanel"><h3>Crear una sala</h3><p>Invita a tus amigos con un código.</p><div class="action-row">'+button('Crear sala','create-room','primary')+'</div></div><form id="join-form" class="subpanel"><label class="field">Código de la sala <input name="code" required maxlength="5" placeholder="ABCDE" autocomplete="off" autocapitalize="characters"></label><div class="action-row"><button type="submit" class="primary">Unirme</button></div></form></div>'+
      '<details id="local-setup"><summary>Jugar en la misma red Wi-Fi</summary><p>Descarga el juego en una computadora de tu red. Descomprime el archivo y ejecuta <code>node server.mjs</code> en esa carpeta. Abre la dirección de red que aparece en la terminal en los dispositivos conectados a la misma Wi-Fi y usa el mismo código de sala.</p><a class="secondary" href="heartcity.zip" download>Descargar juego para red local</a></details>';
  }
}

function updateRoomPeople() {
  const node=$('#room-people');
  if (!node || !room) return;
  node.replaceChildren(...['Tú',...room.peers.map(peer=>peer.name)].map(name=>{
    const chip=document.createElement('span');
    chip.className='chip';
    chip.textContent=name;
    return chip;
  }));
}

async function roomRequest(path,payload) {
  const response=await fetch('api/rooms'+path,{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(payload)});
  const data=await response.json().catch(()=>({}));
  if (!response.ok) {
    const error=new Error(data.error ?? 'No se pudo conectar con la sala.');
    error.status=response.status;
    throw error;
  }
  return data;
}

function presence() {
  return {name:state.name==='Tú'?'Visitante':state.name,x:state.position.x,y:state.position.y,district:state.district};
}

async function enterRoom(code='') {
  if (room || joining) return;
  joining=true;
  const submit=code?$('#join-form button'):$('[data-action="create-room"]');
  if (submit) submit.disabled=true;
  try {
    const data=await roomRequest(code?'/'+encodeURIComponent(code)+'/join':'',presence());
    room={...data,peers:[],pending:false};
    clearInterval(onlineTimer);
    onlineTimer=setInterval(updatePresence,350);
    if (view==='friends' && dialog.open) renderFriends();
    updatePresence();
  } catch (error) {
    if (view==='friends' && dialog.open) announce(error.message);
    else toast(error.message);
  } finally { joining=false; if (submit) submit.disabled=false; }
}

async function updatePresence() {
  const activeRoom=room;
  if (!activeRoom || activeRoom.pending) return;
  activeRoom.pending=true;
  try {
    const data=await roomRequest('/'+activeRoom.code+'/presence',{token:activeRoom.token,...presence()});
    if (room!==activeRoom) return;
    activeRoom.peers=data.players;
    world.setPeers(activeRoom.peers.filter(peer=>peer.district===state.district));
    updateRoomPeople();
  } catch (error) {
    if (room===activeRoom && error.status===404) {
      leaveRoom();
      announce('La sala caducó. Puedes crear otra.');
    }
  } finally { activeRoom.pending=false; }
}

function leaveRoom() {
  const activeRoom=room;
  room=null;
  clearInterval(onlineTimer);
  world.setPeers([]);
  if (view==='friends' && dialog.open) renderFriends();
  if (activeRoom) roomRequest('/'+activeRoom.code+'/leave',{token:activeRoom.token}).catch(()=>{});
}

body.addEventListener('submit',event=>{
  if (event.target.id!=='join-form') return;
  event.preventDefault();
  const code=String(new FormData(event.target).get('code')).trim().toUpperCase();
  if (/^[A-Z2-9]{5}$/.test(code)) enterRoom(code);
  else announce('Introduce un código de cinco letras o números.');
});

function handleNpc(action,id) {
  const n=neighbors[currentNpc];
  if (action==='accept' && state.tasks[currentNpc]===0) {
    state.tasks[currentNpc]=1;
    save();
    renderNpc();
    announce('Encargo aceptado.');
  }
  if (action==='deliver' && state.tasks[currentNpc]===1 && count(n.task.item)>0) {
    state.inventory[n.task.item]--;
    state.tasks[currentNpc]=2;
    state.money+=n.task.reward;
    addFriend(currentNpc,2);
    save();
    renderNpc();
    announce('Encargo completado · +'+n.task.reward+' coras y +2 corazones');
    playSound(820,.18);
  }
  if (action==='chat') {
    state.chatted ??= {};
    const recent=state.chatted[currentNpc];
    if (recent?.day!==state.day) { addFriend(currentNpc); save(); }
    const line=recent?.day===state.day ? (recent.line+1)%n.lines.length : 0;
    state.chatted[currentNpc]={day:state.day,line};
    writeSave();
    renderNpc(n.lines[line]);
  }
  if (action==='gift' && count(id)>0) {
    state.inventory[id]--;
    const amount=id===n.favorite?2:1;
    addFriend(currentNpc,amount);
    save();
    renderNpc('¡Gracias por el regalo! Me acordaré de ti cuando lo vea.');
    announce('+'+amount+(amount===1?' corazón':' corazones'));
    playSound(660);
  }
}

function handleShop(action,id) {
  if (action==='shop-tab') { shopTab=id; renderView(); return; }
  if (action==='sell-own' && state.ownMeals[Number(id)]) {
    const [meal]=state.ownMeals.splice(Number(id),1);
    state.money+=meal.value;
    save();
    renderView();
    announce('Venta realizada · +'+meal.value+' coras');
    return;
  }
  const price=items[id]?.[action==='buy'?'price':'sell'];
  if (!price) return;
  if (action==='buy' && affordable(price)) {
    state.money-=price;
    state.inventory[id]=count(id)+1;
  } else if (action==='sell' && count(id)>0) {
    state.money+=price;
    state.inventory[id]--;
  } else return;
  save();
  renderView();
  announce(action==='buy'?'Compraste '+itemName(id).toLowerCase()+'.':'Venta realizada · +'+price+' coras');
  playSound(action==='buy'?570:730);
}

function handleHome(action,id) {
  if (action==='rest') {
    state.day++;
    roomItem=-1;
    save();
    renderHome();
    announce('Comienza el día '+state.day+'.');
    return;
  }
  if (action==='select-room') roomItem=roomItem===Number(id)?-1:Number(id);
  if (action==='rotate' && roomItem>=0) state.decor[roomItem].angle=(state.decor[roomItem].angle+90)%360;
  if (action==='put-away' && roomItem>=0) {
    const [removed]=state.decor.splice(roomItem,1);
    state.stored[removed.id]=(state.stored[removed.id] ?? 0)+1;
    roomItem=-1;
  }
  if (action==='place-stored' && state.stored[id]>0) {
    if (state.decor.length>=24) { announce('La habitación ya tiene 24 muebles.'); return; }
    state.stored[id]--;
    state.decor.push({id,x:50,y:70,angle:0});
    roomItem=state.decor.length-1;
  }
  if (action==='furniture' && affordable(furniture[id].price)) {
    if (state.decor.length>=24) { announce('La habitación ya tiene 24 muebles.'); return; }
    state.money-=furniture[id].price;
    state.decor.push({id,x:50,y:70,angle:0});
    roomItem=state.decor.length-1;
  }
  if (action==='house-type') {
    if (!state.ownedHouses.includes(id)) {
      const price=houses[id].price;
      if (!affordable(price)) return;
      state.money-=price;
      state.ownedHouses.push(id);
    }
    state.house=id;
    state.wallpaper=null;
    state.floor=null;
  }
  if (action==='reset-house-colors') { state.wallpaper=null; state.floor=null; }
  save();
  renderHome();
}

body.addEventListener('click',async event=>{
  const control=event.target.closest('button[data-action]');
  if (!control) return;
  const [action,id]=control.dataset.action.split(':');
  if (action==='activity') { activities.handle(control.dataset.action.slice(9)); return; }
  if (action==='guide-task') { guideTask(id); return; }
  if (action==='guide-market') { goTo('market','city'); return; }
  if (action==='guide-local') { const shops={city:'market',garden:'teahouse',coast:'coastshop'}; goTo(shops[state.district]); return; }
  if (action==='open-kitchen') { changeView('kitchen'); return; }
  if (action==='open-bag') { changeView('bag'); return; }

  if (view==='npc') handleNpc(action,id);
  if (markets[view]) handleShop(action,id);
  if (view==='home') handleHome(action,id);
  if (view==='kitchen') {
    if (action==='kitchen-tab') { kitchenTab=id; renderKitchen(); }
    if (action==='recipe-category') { recipeCategory=id; renderKitchen(); }
    if (action==='recipe') startCooking(recipes.find(recipe=>recipe.id===id));
    if (action==='own-recipe') startCooking(state.ownRecipes[Number(id)]);
  }
  if (view==='cooking' && run) {
    if (action==='chop') {
      run.done.add(Number(id));
      if (run.done.size===6) nextCookingStep();
      else {
        control.classList.add('done');
        control.disabled=true;
        control.setAttribute('aria-label','Fresa cortada');
        $('.cooking-game [role="status"]').textContent=run.done.size+' / 6 cortes';
        playSound(340);
      }
    }
    if (action==='mix') {
      run.mixes++;
      if (run.mixes===8) nextCookingStep();
      else {
        const meter=$('.meter',body);
        meter.firstElementChild.style.width=run.mixes/8*100+'%';
        meter.setAttribute('aria-valuenow',run.mixes);
        control.textContent='Dar una vuelta · '+run.mixes+' / 8';
        playSound(340+run.mixes*24,.052);
      }
    }
    if (action==='bake' && bakeHeat(performance.now())>=.70) nextCookingStep();
    if (action==='brew') {
      run.brew++;
      if (run.brew===3) nextCookingStep();
      else { playSound(380+run.brew*50); renderCooking(); }
    }
    if (action==='plate') { run.decorations.add(id); renderCooking(); }
    if (action==='plate-done') nextCookingStep();
  }
  if (view==='editor') {
    if (action==='layer' && editorLayer!==id) {
      editorSelection=undefined;
      editorLayer=id;
      renderEditor();
      $('[data-action="layer:'+id+'"]',body).focus({ preventScroll:true });
    }
    if (action==='tool') {
      cancelEditorGesture?.();
      setEditorTool(id);
      studioNotice(id==='lasso'?'Rodea la parte de esta capa que quieras copiar.':'');
    }
    if (action==='mirror') toggleEditorMirror(id,control);
    if (action==='copy-art') copyEditorRegion();
    if (action==='paste-art') {
      if (editorTool==='paste') cancelEditorPaste();
      else beginEditorPaste();
    }
    if (action==='color') { cancelEditorGesture?.(); setEditorColor(id); }
    if (action==='solo') {
      solo=!solo;
      control.setAttribute('aria-pressed',String(solo));
      drawEditor();
    }
    if (action==='grid') {
      grid=!grid;
      control.setAttribute('aria-pressed',String(grid));
      $('.pixel-stage',body).classList.toggle('grid-on',grid);
    }
    if (action==='preset' || action==='clear-layer') applyLayer(id ?? null);
    if (action==='clear-art') clearEditorArt();
    if (action==='undo') undoEditorArt();
  }
  if (view==='friends') {
    if (action==='create-room') enterRoom();
    if (action==='leave-room') leaveRoom();
    if (action==='copy-room' && room) {
      try { await navigator.clipboard.writeText(room.code); announce('Código copiado.'); }
      catch { announce('Código de la sala: '+room.code); }
    }
  }
});

dialog.addEventListener('keydown',event=>{
  if (view!=='editor' || !editorReady || event.target.closest('input, textarea, select, [contenteditable]')) return;
  const key=event.key.toLowerCase();
  if (event.ctrlKey || event.metaKey) {
    if (key==='c' && editorSelection) copyEditorRegion();
    else if (key==='v' && editorClipboard) beginEditorPaste();
    else return;
  } else if (key==='escape' && editorTool==='paste') cancelEditorPaste();
  else if (key==='escape' && editorSelection) {
    cancelEditorGesture?.();
    editorSelection=undefined;
    updateStudioTools();
    drawStudioSelection();
    studioNotice('');
  } else if (key==='enter' && editorTool==='paste' && event.target.id==='pixel-viewport') finishEditorPaste();
  else return;
  event.preventDefault();
});

renderDistricts();
renderDiary();
renderHud();
applyMood();
onMove(state.position);
prepareLayers();
