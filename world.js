import { neighbors, places } from './data.js';
import { districts, districtPlaces } from './expansion.js';

export const WIDTH = 960;
export const HEIGHT = 550;
const CELL = 12;
const directions = [[1,0],[-1,0],[0,1],[0,-1],[1,1],[-1,1],[1,-1],[-1,-1]];
const icons = {};
export function asset(name) {
  if (!icons[name]) {
    const image = new Image();
    image.src = 'assets/' + name + (['barrio','jardin','costa'].includes(name) ? '.webp' : '.png');
    icons[name] = image;
  }
  return icons[name];
}
const drawable = image => image instanceof HTMLCanvasElement || (image?.complete && image.naturalWidth > 0);
const distance = (a,b) => Math.hypot(a.x-b.x,a.y-b.y);

function canWalk(x,y,district) {
  if (district==='garden') {
    if (x<22 || x>938 || y<222 || y>534) return false;
    if (y>483) return x>391 && x<523;
    if (y>288 && y<471 && x<335) return false;
    if (y>304 && x>704) return false;
    return true;
  }
  if (district==='coast') {
    if (x<24 || x>936 || y<260 || y>522) return false;
    if (y>418) return x>480 && x<560;
    if (y>323 && y<387 && (x<95 || x>900)) return false;
    return true;
  }
  if (x < 16 || x > 944 || y < 221 || y > 539) return false;
  if (y > 454) return x > 452 && x < 528;
  if (y < 285) return true;
  if (x < 302 && y > 318 && !(x > 163 && x < 195)) return false;
  if (x > 591 && x < 870 && y > 322 && y < 406) return false;
  return true;
}

function route(start, goal, district) {
  const walkable=(x,y)=>canWalk(x,y,district);
  const at = (x,y) => x + y * 100;
  const point = (x,y) => ({x:x*CELL,y:y*CELL});
  const s = { x:Math.round(start.x/CELL), y:Math.round(start.y/CELL) };
  const g = { x:Math.round(goal.x/CELL), y:Math.round(goal.y/CELL) };
  let destination = g;
  if (!walkable(g.x*CELL,g.y*CELL)) {
    let best = Infinity;
    for (let y = g.y-5; y <= g.y+5; y++) {
      for (let x = g.x-5; x <= g.x+5; x++) {
        const score = Math.hypot(x-g.x,y-g.y);
        if (score < best && walkable(x*CELL,y*CELL)) { destination = {x,y}; best = score; }
      }
    }
    if (best === Infinity) return [];
  }
  const target = at(destination.x,destination.y);
  const startKey = at(s.x,s.y);
  const todo = [{...s,cost:0,value:0,key:startKey}];
  const scores = new Map([[startKey,0]]);
  const parents = new Map();
  while (todo.length) {
    todo.sort((a,b) => b.value-a.value);
    const current = todo.pop();
    if (current.key === target) {
      const steps = [];
      let step = current;
      while (step.key !== startKey) {
        steps.unshift(point(step.x,step.y));
        step = parents.get(step.key);
      }
      if (walkable(goal.x,goal.y) && distance(steps.at(-1) ?? start,goal) < CELL*1.5) steps.push(goal);
      return steps;
    }
    if (current.cost > scores.get(current.key)) continue;
    for (const [dx,dy] of directions) {
      const x=current.x+dx, y=current.y+dy;
      if (!walkable(x*CELL,y*CELL)) continue;
      if (dx && dy && (!walkable(x*CELL,current.y*CELL) || !walkable(current.x*CELL,y*CELL))) continue;
      const key = at(x,y);
      const cost = current.cost + Math.hypot(dx,dy);
      if (cost >= (scores.get(key) ?? Infinity)) continue;
      scores.set(key,cost);
      parents.set(key,current);
      todo.push({x,y,key,cost,value:cost+Math.hypot(x-destination.x,y-destination.y)});
    }
  }
  return [];
}

export function createWorld({canvas, viewport, overlay, player, district:initialDistrict='city', onInteract, onNear, onMove, onPrank}) {
  const ctx = canvas.getContext('2d');
  const peerSprite = asset('peer');
  let district = initialDistrict;
  let map;
  let actors = [];
  let markers = [];
  let labels = [];

  function placeMarkers() {
    map=asset(districts[district].image);
    actors=Object.entries(neighbors).filter(([,n])=>n.district===district).map(([id,n])=>({id,...n,image:asset(id)}));
    const buildings=district==='city'?places:districtPlaces[district];
    markers=[...buildings.map(p=>({...p,npc:false})),...actors.map(n=>({...n,lx:n.x,ly:n.y-37,npc:true}))];
    labels=markers.map(mark=>{
      const label=document.createElement('button');
      label.className=mark.npc?'npc-label':'poi-label';
      label.type='button';
      if (mark.icon) {
        const image=asset(mark.icon).cloneNode();
        image.className='pixel-icon';
        image.alt='';
        label.append(image);
      }
      label.append(document.createTextNode(mark.name));
      label.addEventListener('click',()=>approach(mark.id));
      return label;
    });
    overlay.replaceChildren(...labels);
  }
  placeMarkers();
  const input = new Set();
  const particles = [];
  const breeze=[{x:51,y:121},{x:285,y:133},{x:374,y:57},{x:620,y:90},{x:866,y:148},{x:728,y:49},{x:97,y:316}];
  const reduceMotion=window.matchMedia('(prefers-reduced-motion: reduce)');
  let reaction=null;
  let walk = [];
  let arrival = null;
  let waypoint = null;
  let near;
  let avatar;
  let previous = 0;
  let lastMove = 0;
  let previousPrank = -Infinity;
  let cameraX = 0;
  let viewWidth = WIDTH;
  let currentPeers = [];
  let paused = false;
  let isMoving = false;
  let active = true;

  function layout() {
    const { width, height } = viewport.getBoundingClientRect();
    if (!width || !height) return;
    viewWidth = width < 640 ? Math.round(Math.min(WIDTH, Math.max(590,HEIGHT*width/height))) : WIDTH;
    canvas.width = viewWidth;
    canvas.height = HEIGHT;
    ctx.imageSmoothingEnabled = false;
  }
  new ResizeObserver(layout).observe(viewport);
  layout();

  function approach(id) {
    const obj = markers.find(marker => marker.id === id);
    if (!obj || paused) return;
    if (distance(player,obj) <= 63) { onInteract(id); return; }
    const destination = {x:obj.x,y:obj.y+(obj.npc ? 13 : 7)};
    walk = route(player,destination,district);
    waypoint = walk.length ? walk.at(-1) : null;
    arrival = walk.length ? id : null;
  }

  function update(delta,time) {
    if (paused) return;
    const dx = Number(input.has('right'))-Number(input.has('left'));
    const dy = Number(input.has('down'))-Number(input.has('up'));
    if (dx || dy) { walk=[]; arrival=null; waypoint=null; }
    const target = walk[0];
    let x = dx, y = dy;
    const speed = 177*delta;
    if (target) { x=target.x-player.x; y=target.y-player.y; }
    const length = Math.hypot(x,y);
    let changed = false;
    if (length > 0) {
      const step = target ? Math.min(length,speed) : speed;
      const nextX = player.x + x/length*step;
      const nextY = player.y + y/length*step;
      if (canWalk(nextX,player.y,district)) { changed ||= nextX !== player.x; player.x=nextX; }
      if (canWalk(player.x,nextY,district)) { changed ||= nextY !== player.y; player.y=nextY; }
    }
    if (target && (length < speed+0.5 || !changed)) {
      walk.shift();
      if (!walk.length) {
        waypoint=null;
        const obj = markers.find(marker => marker.id === arrival);
        arrival=null;
        if (obj && distance(obj,player) < 69) onInteract(obj.id);
      }
    }
    isMoving = changed;
    if (changed) lastMove=time;
    if (changed || time-lastMove < 400) onMove(player,time);
    const match = markers.filter(obj => distance(obj,player) < (obj.npc ? 57 : 53)).sort((a,b) => distance(a,player)-distance(b,player))[0];
    if (match?.id !== near?.id) { near=match; onNear(match); }
    const nextCam = Math.min(WIDTH-viewWidth,Math.max(0,player.x-viewWidth/2));
    cameraX += (nextCam-cameraX)*Math.min(1,12*delta);
    for (const peer of currentPeers) {
      peer.drawX += (peer.x-peer.drawX)*Math.min(1,12*delta);
      peer.drawY += (peer.y-peer.drawY)*Math.min(1,12*delta);
    }
  }

  function actor(image,x,y,size,step,isPlayer=false) {
    const px = Math.round(x-cameraX), py = Math.round(y);
    ctx.fillStyle = '#57334a38';
    ctx.beginPath();
    ctx.ellipse(px,py+1,size*.32,size*.105,0,0,Math.PI*2);
    ctx.fill();
    if (drawable(image)) ctx.drawImage(image,Math.round(px-size/2),Math.round(py-size-step),size,size);
    else if (isPlayer) {
      ctx.fillStyle='#a53472';
      ctx.fillRect(px-6,py-21,12,19);
    }
    if (isPlayer) {
      const tip=py-size-7-step;
      ctx.fillStyle='#7b3b60';
      ctx.fillRect(px-6,tip-7,12,8);
      ctx.fillStyle='#ffd5eb';
      ctx.fillRect(px-4,tip-6,8,4);
      ctx.fillRect(px-2,tip-2,4,2);
      ctx.fillRect(px-1,tip,2,2);
    }
  }

  function render(time) {
    ctx.fillStyle='#dce8a6';
    ctx.fillRect(0,0,viewWidth,HEIGHT);
    if (drawable(map)) {
      ctx.drawImage(map,Math.round(-cameraX),0,WIDTH,HEIGHT);
    }
    if (!reduceMotion.matches) {
      for (const [i, petal] of breeze.entries()) {
        const phase=(time/(5100+i*173)+i*.13)%1;
        const x=petal.x+phase*70+Math.sin(phase*9)*10-cameraX;
        const y=petal.y+phase*72;
        ctx.globalAlpha=Math.sin(phase*Math.PI)*.8;
        ctx.fillStyle='#fff0e1';
        ctx.fillRect(Math.round(x),Math.round(y),3,2);
        ctx.fillStyle='#e8829d';
        ctx.fillRect(Math.round(x+2),Math.round(y+1),2,2);
      }
      ctx.globalAlpha=1;
    }
    if (waypoint) {
      ctx.strokeStyle='#fff9ed';
      ctx.lineWidth=2;
      ctx.beginPath();
      ctx.ellipse(waypoint.x-cameraX,waypoint.y,8,4,0,0,Math.PI*2);
      ctx.stroke();
    }
    const visitor = currentPeers.map(peer => ({...peer,x:peer.drawX,y:peer.drawY,peer:true,image:peerSprite}));
    const local = {...player,image:avatar,local:true};
    const queue = [...actors,...visitor,local].sort((a,b) => a.y-b.y);
    for (const object of queue) {
      let step = object.local && isMoving ? 2+2*Math.sin(time/57) : 0;
      if (reaction && !reduceMotion.matches && reaction.id===object.id && time-reaction.time<640) step=7*Math.abs(Math.sin((time-reaction.time)/105));
      actor(object.image,object.x,object.y,object.local ? 44 : 40,step,object.local);
      if (object.peer) {
        const x = object.x-cameraX, y=object.y-46;
        ctx.font='bold 12px system-ui';
        ctx.textAlign='center';
        const width=ctx.measureText(object.name).width+12;
        ctx.fillStyle='#492e53';
        ctx.fillRect(x-width/2,y-12,width,16);
        ctx.fillStyle='#fff9ff';
        ctx.fillText(object.name,x,y);
      }
    }
    markers.forEach((mark,index) => {
      const label = labels[index];
      const relX = mark.lx-cameraX;
      label.hidden=relX<12 || relX>viewWidth-12;
      label.style.left=(relX/viewWidth*100)+'%';
      label.style.top=(mark.ly/HEIGHT*100)+'%';
      label.classList.toggle('near',mark.npc && near?.id===mark.id);
    });
    for (let i=particles.length-1;i>=0;i--) {
      const p=particles[i];
      const age=(time-p.started)/1000;
      if (age > p.life) { particles.splice(i,1); continue; }
      ctx.globalAlpha = Math.max(0,Math.min(1,(p.life-age)*2.4));
      ctx.fillStyle=p.color;
      ctx.fillRect(Math.round(p.x+p.dx*age-cameraX),Math.round(p.y+p.dy*age+100*age*age),p.size,p.size);
    }
    ctx.globalAlpha=1;
  }

  function frame(time) {
    const delta = previous ? Math.min((time-previous)/1000,0.05) : 0;
    previous=time;
    if (active) { update(delta,time); render(time); }
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);

  canvas.addEventListener('pointerdown',event => {
    if (paused || event.button !== 0) return;
    const rect=canvas.getBoundingClientRect();
    const target={x:cameraX+(event.clientX-rect.left)/rect.width*viewWidth,y:(event.clientY-rect.top)/rect.height*HEIGHT};
    walk=route(player,target,district);
    arrival=null;
    waypoint=walk.at(-1) ?? null;
  });

  function prank() {
    const time=performance.now();
    if (paused || time-previousPrank < 1100) return;
    previousPrank=time;
    const colors=['#fff8ab','#fff3ee','#f871ac','#d25fa6','#99e3d7','#ab8ce7'];
    for (let i=0;i<54;i++) {
      particles.push({
        started:time,life:.65+Math.random()*.66,x:player.x,y:player.y-22,
        dx:(Math.random()-.5)*270,dy:-45-Math.random()*136,
        size:2+Math.floor(Math.random()*4),color:colors[i%colors.length],
      });
    }
    const friend = actors.filter(n => distance(n,player)<112).sort((a,b)=>distance(a,player)-distance(b,player))[0];
    if (friend) reaction={id:friend.id,time};
    onPrank(friend?.id);
  }

  document.addEventListener('visibilitychange',() => { active = !document.hidden; input.clear(); });

  return {
    approach, prank,
    interact:() => { if (!paused && near) onInteract(near.id); },
    keys:(dir,enabled) => enabled ? input.add(dir) : input.delete(dir),
    clearKeys:() => input.clear(),
    setDistrict:(id,position) => {
      district=id;
      Object.assign(player,position);
      input.clear();
      walk=[]; arrival=null; waypoint=null; near=null; reaction=null; particles.length=0;
      currentPeers=[];
      cameraX=Math.min(WIDTH-viewWidth,Math.max(0,player.x-viewWidth/2));
      placeMarkers();
      onNear(null);
      onMove(player);
    },
    setPaused:value => { paused=value; input.clear(); walk=[]; arrival=null; waypoint=null; },
    setAvatar:image => { avatar=image; },
    setPeers:peers => {
      currentPeers = peers.map(peer => {
        const old = currentPeers.find(other=>other.id===peer.id);
        return {...peer,drawX:old?.drawX ?? peer.x,drawY:old?.drawY ?? peer.y};
      });
    },
  };
}
