const express=require('express'),http=require('http'),fs=require('fs'),crypto=require('crypto'),{Server}=require('socket.io');
const app=express(),srv=http.createServer(app),io=new Server(srv,{maxHttpBufferSize:2e6});
const files=['index.html','app.js','manifest.json','sw.js','icon-192.png','icon-512.png'];
app.get(['/',...files.map(f=>'/'+f)],(q,r)=>r.sendFile(q.path.slice(1)||'index.html',{root:__dirname}));
let db={users:{},items:[]};try{db=JSON.parse(fs.readFileSync('data.json'))}catch{}
const save=()=>fs.writeFileSync('data.json',JSON.stringify(db));
const str=(v,n=300)=>String(v??'').trim().slice(0,n);
const hash=(p,s)=>crypto.scryptSync(p,s,32).toString('hex');
const user=id=>Object.hasOwn(db.users,id)?db.users[id]:null;
const live={};
const view=id=>({friends:user(id).friends,requests:user(id).requests,items:db.items.filter(x=>x.to.includes(id))});
const push=ids=>{save();ids.forEach(i=>io.to('u:'+i).emit('state',view(i)))};
const sendLive=ids=>ids.forEach(i=>io.to('u:'+i).emit('live',Object.fromEntries([i,...user(i).friends].filter(f=>live[f]).map(f=>[f,live[f]]))));
io.on('connection',s=>{
  let me,tries=0;
  const on=(ev,fn)=>s.on(ev,(d,cb)=>{if(me)fn(d||{},typeof cb==='function'?cb:()=>{})});
  const circle=()=>[me,...user(me).friends];
  s.on('auth',(d,cb)=>{
    if(typeof cb!=='function'||!d||me||++tries>10)return;
    const id=str(d.id,20).toLowerCase(),pw=str(d.pw,100);
    if(!/^[a-z0-9_.]{3,20}$/.test(id)||pw.length<6)return cb('Use a user ID of 3+ letters or numbers and a 6+ character password.');
    let u=user(id);const fresh=!u;
    if(u&&hash(pw,u.salt)!==u.hash)return cb('Wrong password for this user ID.');
    if(!u){const salt=crypto.randomBytes(16).toString('hex');db.users[id]={salt,hash:hash(pw,salt),friends:[],requests:[]}}
    me=s.data.id=id;s.join('u:'+id);cb('',fresh);push([id]);sendLive([id]);
  });
  const befriend=id=>{const a=user(me),b=user(id);a.requests=a.requests.filter(x=>x!==id);b.requests=b.requests.filter(x=>x!==me);if(!a.friends.includes(id)){a.friends.push(id);b.friends.push(me)}push([me,id])};
  on('search',(d,cb)=>{const q=str(d.q,20).toLowerCase().replace('@','');cb(q?Object.keys(db.users).filter(i=>i!==me&&i.includes(q)).slice(0,10):[])});
  on('request',d=>{const t=user(d.id);if(!t||d.id===me||t.friends.includes(me))return;if(user(me).requests.includes(d.id))return befriend(d.id);if(!t.requests.includes(me))t.requests.push(me);push([d.id])});
  on('accept',d=>{if(user(me).requests.includes(d.id))befriend(d.id)});
  on('item',d=>{
    const x={id:crypto.randomUUID(),by:me,type:d.type,to:circle()};
    if(d.type==='msg'&&str(d.text))x.text=str(d.text);
    else if(d.type==='plan'&&str(d.text))Object.assign(x,{text:str(d.text,100),when:str(d.when,30),going:[me]});
    else if(d.type==='poll'){x.text=str(d.text,150);x.options=str(d.options).split(',').map(o=>o.trim()).filter(Boolean).slice(0,5);x.votes={};if(!x.text||x.options.length<2)return}
    else if((d.type==='meme'&&/^data:image\/(png|jpeg|gif|webp);base64,/.test(d.data)||d.type==='voice'&&/^data:audio\/(webm|mp4|ogg)[;,]/.test(d.data))&&d.data.length<15e5)x.data=d.data;
    else return;
    db.items.push(x);
    const media=db.items.filter(i=>i.data);if(media.length>40)db.items.splice(db.items.indexOf(media[0]),1);
    db.items=db.items.slice(-300);push(x.to);
  });
  const mine=id=>db.items.find(x=>x.id===id&&x.to.includes(me));
  on('vote',d=>{const x=mine(d.id);if(x?.type==='poll'&&x.options[d.n]!==undefined){x.votes[me]=d.n;push(x.to)}});
  on('rsvp',d=>{const x=mine(d.id);if(x?.type!=='plan')return;x.going=x.going.includes(me)?x.going.filter(i=>i!==me):[...x.going,me];push(x.to)});
  on('loc',d=>{if(Number.isFinite(d.lat)&&Number.isFinite(d.lng)){live[me]={lat:d.lat,lng:d.lng};sendLive(circle())}});
  on('locstop',()=>{delete live[me];sendLive(circle())});
  const leave=()=>{if(s.data.call){s.data.call=false;s.broadcast.emit('left',s.id)}};
  on('call',async()=>{const all=await io.fetchSockets();s.data.call=true;s.emit('peers',all.filter(o=>o.id!==s.id&&o.data.call&&user(me).friends.includes(o.data.id)).map(o=>o.id))});
  on('hang',leave);
  on('signal',d=>{const o=io.sockets.sockets.get(d.to);if(o&&user(me).friends.includes(o.data.id))o.emit('signal',{from:s.id,data:d.data})});
  s.on('disconnect',()=>{if(!me)return;leave();delete live[me];sendLive(circle())});
});
srv.listen(process.env.PORT||3000,()=>console.log('Sneak Out on http://localhost:'+(process.env.PORT||3000)));
