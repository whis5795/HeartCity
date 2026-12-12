import { createServer } from 'node:http';
import { createReadStream } from 'node:fs';
import { stat } from 'node:fs/promises';
import { randomInt, randomUUID } from 'node:crypto';
import { networkInterfaces } from 'node:os';

const PORT = Number(process.env.HEARTCITY_PORT ?? 3000);
const ROOT = new URL('./',import.meta.url);
const modes = {
  html:'text/html; charset=utf-8', css:'text/css; charset=utf-8',
  js:'text/javascript; charset=utf-8', woff2:'font/woff2', webp:'image/webp',
  png:'image/png', zip:'application/zip',
};
const rooms = new Map();
const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const timeout = 90000;
const maxPlayers = 10;

const json = (res,status,value) => {
  res.writeHead(status,{'content-type':'application/json; charset=utf-8','cache-control':'no-store'});
  res.end(JSON.stringify(value));
};

function cleanRooms(now) {
  for (const [code,room] of rooms) {
    for (const [token,player] of room) if (now-player.lastSeen>timeout) room.delete(token);
    if (room.size===0) rooms.delete(code);
  }
}

const release = setInterval(()=>cleanRooms(Date.now()),30000);
release.unref();

async function readJson(request) {
  let raw = '';
  for await (const part of request) {
    raw+=part;
    if (raw.length>2048) return null;
  }
  try {
    const data=JSON.parse(raw);
    return data && typeof data==='object' ? data : null;
  } catch { return null; }
}

function playerInfo(data, previous) {
  const coordinate=(value,max,defaultValue) => typeof value==='number' && Number.isFinite(value) ? Math.min(max,Math.max(0,value)) : defaultValue;
  const name=typeof data.name==='string' ? data.name.trim().replace(/[\p{Cc}\p{Cf}]/gu,'').slice(0,20) : '';
  return {
    id:previous?.id ?? randomUUID(),
    name:name || 'Visitante',
    x:coordinate(data.x,960,378), y:coordinate(data.y,550,289),
    district:['city','garden','coast'].includes(data.district)?data.district:'city',
    lastSeen:Date.now(),
  };
}

function addPlayer(room,code,data,response) {
  if (room.size>=maxPlayers) { json(response,409,{error:'La sala está llena.'}); return; }
  const token=randomUUID();
  room.set(token,playerInfo(data));
  json(response,201,{code,token});
}

async function handleRoom(path,request,response) {
  if (request.method!=='POST') { json(response,405,{error:'Método no permitido.'}); return; }
  const data=await readJson(request);
  if (data===null) { json(response,400,{error:'Solicitud inválida.'}); return; }
  cleanRooms(Date.now());
  if (path==='/api/rooms') {
    if (rooms.size>=350) { json(response,503,{error:'Hay demasiadas salas activas. Inténtalo más tarde.'}); return; }
    let code;
    do { code=Array.from({length:5},()=>alphabet[randomInt(alphabet.length)]).join(''); } while (rooms.has(code));
    const room=new Map();
    rooms.set(code,room);
    addPlayer(room,code,data,response);
    return;
  }
  const match=path.match(/^\/api\/rooms\/([A-Z2-9]{5})\/(join|presence|leave)$/);
  const code=match?.[1], action=match?.[2];
  const room=rooms.get(code);
  if (!room) { json(response,404,{error:'No encontramos esa sala.'}); return; }
  if (action==='join') { addPlayer(room,code,data,response); return; }
  const player=room.get(data.token);
  if (!player) { json(response,404,{error:'Tu sesión de sala caducó.'}); return; }
  if (action==='leave') {
    room.delete(data.token);
    if (!room.size) rooms.delete(code);
    json(response,200,{ok:true});
    return;
  }
  room.set(data.token,playerInfo(data,player));
  const players=[...room.values()].filter(peer=>peer.id!==player.id).map(({id,name,x,y,district})=>({id,name,x,y,district}));
  json(response,200,{players});
}

async function staticFile(path,request,response) {
  if (!['GET','HEAD'].includes(request.method)) { response.writeHead(405).end(); return; }
  const filename=path==='/'?'index.html':path.slice(1);
  const allowed=/^(index\.html|HeartCity\.html|styles\.css|(?:data|game|world|expansion|activities|sound|editor-viewport)\.js|heartcity\.zip|assets\/[a-z0-9-]+\.(png|webp|woff2))$/;
  if (!allowed.test(filename)) { response.writeHead(404).end('Página no encontrada'); return; }
  const location=new URL(filename,ROOT);
  let file;
  try { file=await stat(location); } catch { response.writeHead(404).end('Archivo no encontrado'); return; }
  const ext=filename.split('.').at(-1);
  const headers={'content-type':modes[ext], 'content-length':file.size,
    'cache-control':filename.startsWith('assets/')?'public, max-age=3600':'no-cache'};
  if (ext==='zip' || filename==='HeartCity.html') {
    headers['content-disposition']='attachment; filename="'+filename+'"';
  }
  response.writeHead(200,headers);
  if (request.method==='HEAD') response.end();
  else createReadStream(location).on('error',()=>response.destroy()).pipe(response);
}

createServer(async (request,response)=>{
  try {
    const path=new URL(request.url,'http://local').pathname;
    if (path==='/api/rooms' || path.startsWith('/api/rooms/')) await handleRoom(path,request,response);
    else await staticFile(path,request,response);
  } catch {
    if (response.headersSent) response.destroy();
    else json(response,500,{error:'El servidor no pudo completar la solicitud.'});
  }
}).listen(PORT,'0.0.0.0',()=>{
  console.log('HeartCity · http://localhost:'+PORT);
  for (const group of Object.values(networkInterfaces())) {
    for (const address of group ?? []) if (address.family==='IPv4' && !address.internal) console.log('Misma Wi-Fi · http://'+address.address+':'+PORT);
  }
});
