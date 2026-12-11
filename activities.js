import { items, neighbors } from './data.js';
import { collections, crops, districts, fishing, moods } from './expansion.js';

export function createActivities({state,body,save,announce,icon,button,itemName,navigate,openView,playSound,applyMood}) {
  let screen='';
  let seed='strawberry';
  let journalTab='quests';
  let districtFilter='all';
  let fishSpot='pond';
  let cast=null;
  let fishTimer;
  const itemsInCollection=Object.values(collections).flat();

  function enter(next, option) {
    if (screen==='fishing' && next!=='fishing') {
      clearTimeout(fishTimer);
      cast=null;
    }
    if (next==='fishing' && option && option!==fishSpot) {
      clearTimeout(fishTimer);
      cast=null;
      fishSpot=option;
    }
    if (next==='journal' && option) journalTab=option;
    screen=next;
  }

  function render() {
    const screens={gardenbeds:renderGarden, fishing:renderFishing, journal:renderJournal, mood:renderMood, lighthouse:renderLighthouse};
    screens[screen]?.();
  }

  function gardenPlot(plant,i) {
    if (!plant) return '<button type="button" class="plot empty-plot" data-action="activity:plot:'+i+'"'+(!state.seeds[seed]?' disabled':'')+'><span class="plot-soil">'+icon('plant')+'</span><strong>Plantar</strong><small>Parcela '+(i+1)+'</small></button>';
    const ready=plant.ready && state.day>=plant.ready;
    const message=ready?'Recoger':plant.ready?plant.ready-state.day+' día(s)':'Regar';
    return '<button type="button" class="plot '+(ready?'plot-ready':'')+'" data-action="activity:plot:'+i+'" '+(plant.ready && !ready?'disabled':'')+'><span class="plot-soil">'+icon(ready?items[plant.id].icon:plant.ready?'plant':'drop')+'</span><strong>'+itemName(plant.id)+'</strong><small>'+message+'</small></button>';
  }

  function renderGarden() {
    body.innerHTML='<p>Elige una semilla, plántala y riégala. Las plantas crecen al pasar los días.</p>'+
      '<label class="field seed-select">Semilla <select id="seed-select">'+Object.keys(crops).map(id=>'<option value="'+id+'" '+(id===seed?'selected':'')+'>'+itemName(id)+' · '+(state.seeds[id] ?? 0)+'</option>').join('')+'</select></label>'+
      '<div class="garden-grid">'+state.plants.map(gardenPlot).join('')+'</div>'+
      '<div class="action-row">'+button('Comprar semillas · '+crops[seed].price+' coras','activity:buy-seed','secondary',state.money<crops[seed].price)+button('Ir a descansar','activity:open-home')+'</div>';
    body.querySelector('#seed-select').addEventListener('change',event=>{
      seed=event.target.value;
      renderGarden();
    });
  }

  function tendPlot(index) {
    const plot=state.plants[index];
    let message;
    if (!plot) {
      if (!state.seeds[seed]) return;
      state.seeds[seed]--;
      state.plants[index]={id:seed,ready:null};
      message='Plantaste '+itemName(seed).toLowerCase()+'.';
    } else if (!plot.ready) {
      plot.ready=state.day+crops[plot.id].days;
      message='Parcela regada. Puedes volver el día '+plot.ready+'.';
    } else if (state.day>=plot.ready) {
      const amount=crops[plot.id].yield;
      state.inventory[plot.id]=(state.inventory[plot.id] ?? 0)+amount;
      state.plants[index]=null;
      message='Cosechaste '+amount+' × '+itemName(plot.id).toLowerCase()+'.';
    } else return;
    playSound(480,.14);
    save();
    renderGarden();
    announce(message);
  }

  function renderFishing() {
    const spot=fishing[fishSpot];
    const sprite=cast?.phase==='caught'?icon(items[cast.id].icon):icon(cast?.phase==='ready'?'sparkle':'drop');
    const controls={
      idle:button('Lanzar la caña','activity:cast','primary'),
      waiting:'<p class="form-note">El flotador se mueve con el agua…</p>',
      ready:button('Recoger el sedal','activity:reel','primary'),
      caught:button('Guardar','activity:keep-fish','primary')+button('Soltar al agua','activity:release-fish'),
    };
    const title=cast?.phase==='caught'?itemName(cast.id):spot.name;
    const summary=cast?.phase==='ready'?'¡Hay un pez! Puedes recoger cuando quieras.':
      cast?.phase==='caught'?'Se añadirá al cuaderno, guardes el pez o lo sueltes.':
      'Lanza la caña y espera a que se mueva el flotador.';
    body.innerHTML='<div class="fishing-scene '+fishSpot+'"><div class="pond-rings"><i></i><i></i><span>'+sprite+'</span></div></div>'+
      '<h3 class="section-heading">'+title+'</h3><p>'+summary+'</p><div class="action-row">'+controls[cast?.phase ?? 'idle']+'</div><div class="chips">'+spot.items.map(id=>'<span class="chip">'+(state.discovered[id]?icon(items[id].icon)+itemName(id):'◌ Por descubrir')+'</span>').join('')+'</div>';
  }

  function castLine() {
    if (cast) return;
    cast={phase:'waiting'};
    renderFishing();
    fishTimer=setTimeout(()=>{
      if (screen!=='fishing' || cast?.phase!=='waiting') return;
      cast.phase='ready';
      playSound(420,.2);
      renderFishing();
    },2300);
  }

  function reelIn() {
    if (cast?.phase!=='ready') return;
    const spot=fishing[fishSpot];
    const n=state.fishingCasts[fishSpot] ?? 0;
    const order=[0,1,0,2,1,0,2];
    const id=spot.items[order[n%order.length]];
    state.fishingCasts[fishSpot]=n+1;
    state.discovered[id] ??= state.day;
    cast={phase:'caught',id};
    save();
    playSound(690,.22);
    renderFishing();
  }

  function showFish(keep) {
    if (cast?.phase!=='caught') return;
    const id=cast.id;
    if (keep) state.inventory[id]=(state.inventory[id] ?? 0)+1;
    cast=null;
    save();
    renderFishing();
    announce(keep?'Guardaste '+itemName(id).toLowerCase()+'.':'Lo soltaste en el agua.');
  }

  function renderJournal() {
    const tablist='<div class="tabs">'+[['quests','Encargos'],['collection','Colección'],['friends','Vecinos']].map(([id,label])=>'<button type="button" data-action="activity:journal:'+id+'" aria-pressed="'+(journalTab===id)+'">'+label+'</button>').join('')+'</div>';
    if (journalTab==='collection') {
      const found=itemsInCollection.filter(id=>state.discovered[id]).length;
      body.innerHTML=tablist+'<div class="journal-count"><span>'+icon('book')+' Descubrimientos</span><strong>'+found+' / '+itemsInCollection.length+'</strong></div>'+
        Object.entries(collections).map(([label,ids])=>'<h3 class="section-heading">'+label+'</h3><div class="collection-grid">'+ids.map(id=>{
          const discovered=state.discovered[id];
          return '<div class="collection-item '+(discovered?'':'undiscovered')+'">'+icon(items[id].icon)+'<strong>'+(discovered?itemName(id):'Sin descubrir')+'</strong>'+(discovered?'<small>Día '+state.discovered[id]+'</small>':'')+'</div>';
        }).join('')+'</div>').join('');
      return;
    }
    const people=Object.entries(neighbors).filter(([,n])=>districtFilter==='all' || n.district===districtFilter);
    const selector='<label class="field journal-filter">Barrio <select id="journal-district"><option value="all">Todos</option>'+Object.entries(districts).map(([id,d])=>'<option value="'+id+'" '+(id===districtFilter?'selected':'')+'>'+d.name+'</option>').join('')+'</select></label>';
    const records=people.map(([id,n])=>{
      const stage=state.tasks[id];
      const known=state.met[id];
      const image=journalTab==='quests' ? items[n.task.item].icon : id;
      const name=journalTab==='quests' ? n.task.title : n.name;
      const subtitle=journalTab==='quests' ? n.name+' · '+(stage===2?'Completado':stage===1?'En curso':'Disponible')+' · '+n.task.reward+' coras'
        : n.description+' · '+(known ? state.friendships[id]+' de 5 corazones' : 'Por conocer');
      return '<article class="journal-record"><span class="quest-icon">'+icon(image)+'</span><div><h3>'+name+'</h3><p>'+subtitle+'</p></div>'+
        button('Buscar','activity:find:'+id,'secondary')+'</article>';
    });
    body.innerHTML=tablist+selector+'<div class="journal-entries">'+records.join('')+'</div>';
    body.querySelector('#journal-district').addEventListener('change',event=>{
      districtFilter=event.target.value;
      renderJournal();
    });
  }

  function renderMood() {
    body.innerHTML='<p>Puedes cambiar la luz del barrio cuando quieras.</p><div class="panel-grid">'+Object.entries(moods).map(([id,m])=>'<article class="list-card"><div class="item-title">'+icon(m.icon)+'<h3>'+m.name+'</h3></div><p>'+m.description+'</p>'+button(state.mood===id?'Elegido':'Elegir','activity:mood:'+id,'secondary',state.mood===id)+'</article>').join('')+'</div>'+
      '<div class="subpanel mood-music"><div class="item-title">'+icon('record')+'<h3>Música del barrio</h3></div><p>Una melodía instrumental suave mientras juegas.</p><div class="action-row">'+button(state.music?'Pausar música':'Reproducir música','activity:music','primary')+'</div></div>';
  }

  function renderLighthouse() {
    body.innerHTML='<div class="lighthouse-card"><img src="assets/costa.webp" alt="Costa Brisa vista desde la playa"></div><h3 class="section-heading">La luz de Costa Brisa</h3><p>El faro se ve desde la orilla. Bruma suele quedarse cerca de la puerta cuando baja el sol.</p><div class="action-row">'+button('Ver el atardecer','activity:mood:sunset','primary')+button('Cambiar luz y música','activity:open-mood')+'</div>';
  }

  function handle(value) {
    const [kind,id]=value.split(':');
    if (kind==='plot') tendPlot(Number(id));
    if (kind==='buy-seed' && state.money>=crops[seed].price) {
      state.money-=crops[seed].price;
      state.seeds[seed]=(state.seeds[seed] ?? 0)+1;
      save();
      renderGarden();
      announce('Guardaste una semilla de '+itemName(seed).toLowerCase()+'.');
    }
    if (kind==='open-home') openView('home');
    if (kind==='cast') castLine();
    if (kind==='reel') reelIn();
    if (kind==='keep-fish') showFish(true);
    if (kind==='release-fish') showFish(false);
    if (kind==='journal') { journalTab=id; renderJournal(); }
    if (kind==='find') navigate(id,neighbors[id].district);
    if (kind==='mood') { state.mood=id; applyMood(); save(); render(); }
    if (kind==='music') { state.music=!state.music; applyMood(true); save(); renderMood(); }
    if (kind==='open-mood') openView('mood');
  }

  return {enter,render,handle,
    discovered:()=>itemsInCollection.filter(id=>state.discovered[id]).length,
    total:itemsInCollection.length,
  };
}
