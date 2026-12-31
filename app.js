const s=io(),$=i=>document.getElementById(i);
let creds,me,tab='Home',state={friends:[],requests:[],items:[]},live={},watch=null,mic,rec,peers={};
const P={Home:'M3 11l9-8 9 8M5 10v10h14V10',Chat:'M21 12a8 8 0 0 1-12 7l-6 2 2-5a8 8 0 1 1 16-4',Plans:'M4 5h16v16H4zM4 10h16M8 3v4M16 3v4',Map:'M12 21s7-6 7-12a7 7 0 0 0-14 0c0 6 7 12 7 12zM12 11a2 2 0 1 0 0-4 2 2 0 0 0 0 4',skip:'M5 5l8 7-8 7zM18 5v14',call:'M5 4h4l2 5-3 2a12 12 0 0 0 5 5l2-3 5 2v4C10 21 3 12 5 4',pollB:'M6 20v-8M12 20V4M18 20v-5',memeB:'M4 4h16v16H4zM4 17l5-5 4 4 3-3 4 4',mic:'M9 6a3 3 0 0 1 6 0v5a3 3 0 0 1-6 0zM5 11a7 7 0 0 0 14 0M12 18v3',send:'M4 4l17 8-17 8 3-8z'};
const icon=n=>`<svg class="i" viewBox="0 0 24 24"><path d="${P[n]}"/></svg>`;
['skip','call','pollB','memeB','mic'].forEach(i=>$(i).innerHTML=icon(i));$('chat').lastElementChild.innerHTML=icon('send');
function h(tag,props,...kids){const e=Object.assign(document.createElement(tag),props);e.append(...kids);return e}
const card=(...k)=>h('div',{className:'c'},...k),btn=(t,f)=>h('button',{type:'button',onclick:f},t);
const show=i=>['login','find','app'].forEach(x=>$(x).hidden=x!==i);
const auth=first=>s.emit('auth',creds,(err,fresh)=>{$('err').textContent=err;if(err)return;me=creds.id.trim().toLowerCase();if(first){fresh?show('find'):(show('app'),render())}});
$('login').onsubmit=e=>{e.preventDefault();creds={id:$('uid').value,pw:$('pw').value};auth(true)};
s.on('connect',()=>me&&auth(false));
$('pw').onfocus=()=>$('logo').classList.add('shy');$('pw').onblur=()=>$('logo').classList.remove('shy');
$('skip').onclick=()=>{show('app');render()};
$('q').oninput=()=>s.emit('search',{q:$('q').value},ids=>$('results').replaceChildren(...ids.map(id=>{const b=btn(state.friends.includes(id)?'Friends':'Add',()=>{s.emit('request',{id});b.textContent='Requested'});return card(h('div',{className:'row'},h('span',{},'@'+id),b))})));
function draw(x){const c=card(h('b',{},x.by));if(x.by===me)c.className='c me';
 if(x.type==='meme')c.append(h('br'),h('img',{src:x.data,alt:'Meme'}));
 else if(x.type==='voice')c.append(h('br'),h('audio',{src:x.data,controls:true}));
 else c.append(h('div',{},x.text));
 if(x.type==='poll')x.options.forEach((o,n)=>c.append(btn(`${o} (${Object.values(x.votes).filter(v=>v===n).length})`,()=>s.emit('vote',{id:x.id,n})),' '));
 if(x.type==='plan')c.append(h('p',{},x.when.replace('T',' ')),h('p',{},'Going: '+x.going.join(', ')),btn(x.going.includes(me)?'Leave':'I’m in',()=>s.emit('rsvp',{id:x.id})));
 return c}
const action=(n,t,f)=>h('div',{className:'c row'},h('span',{},t),Object.assign(btn('',f),{innerHTML:icon(n),ariaLabel:t}));
let planForm;
function render(){const v=$('view');$('title').textContent=tab==='Home'?'Sneak Out':tab;$('bar').hidden=tab!=='Chat';
 [...$('nav').children].forEach(b=>b.className=b.ariaLabel===tab?'on':'');
 if(tab==='Home')v.replaceChildren(...state.requests.map(id=>card(h('div',{className:'row'},h('span',{},'@'+id+' wants to be friends'),btn('Accept',()=>s.emit('accept',{id}))))),
  action('Plans','Make a plan',()=>go('Plans')),action('Chat','Chat with friends',()=>go('Chat')),action('call','Start a voice call',()=>$('call').click()),action('Map','See who’s nearby',()=>go('Map')),
  card(h('div',{className:'row'},h('span',{},state.friends.length+' friends'),btn('Find friends',()=>show('find')))));
 if(tab==='Chat')v.replaceChildren(...state.items.filter(x=>x.type!=='plan').map(draw));
 if(tab==='Plans'){if(!planForm){const t=h('input',{placeholder:'What’s the plan?',required:true}),w=h('input',{type:'datetime-local'});planForm=h('form',{onsubmit:e=>{e.preventDefault();s.emit('item',{type:'plan',text:t.value,when:w.value});e.target.reset()}},t,w,h('button',{},'Add plan'))}v.replaceChildren(planForm,...state.items.filter(x=>x.type==='plan').map(draw))}
 if(tab==='Map')v.replaceChildren(btn(watch===null?'Share my location':'Stop sharing',toggleLoc),...Object.entries(live).map(([n,p])=>card(h('a',{href:`https://www.openstreetmap.org/?mlat=${+p.lat}&mlon=${+p.lng}#map=16/${+p.lat}/${+p.lng}`,target:'_blank',rel:'noopener'},n+': open on map'))));}
const go=t=>{tab=t;render()};
['Home','Chat','Plans','Map'].forEach(n=>$('nav').append(h('button',{innerHTML:icon(n),ariaLabel:n,title:n,onclick:()=>go(n)})));
s.on('state',d=>{state=d;if(tab!=='Plans'||!$('view').contains(document.activeElement))render()});
s.on('live',l=>{live=l;if(tab==='Map')render()});
function toggleLoc(){if(watch!==null){navigator.geolocation.clearWatch(watch);watch=null;s.emit('locstop')}else watch=navigator.geolocation.watchPosition(p=>s.emit('loc',{lat:p.coords.latitude,lng:p.coords.longitude}),()=>{alert('Allow location in your browser settings.');toggleLoc()});render()}
$('chat').onsubmit=e=>{e.preventDefault();s.emit('item',{type:'msg',text:$('msg').value});$('msg').value=''};
$('pollB').onclick=()=>$('poll').hidden=!$('poll').hidden;
$('poll').onsubmit=e=>{e.preventDefault();s.emit('item',{type:'poll',text:$('pq').value,options:$('po').value});e.target.reset();e.target.hidden=true};
const sendFile=(type,f)=>{if(f.size>1e6)return alert('Keep it under 1 MB.');const r=new FileReader();r.onload=()=>s.emit('item',{type,data:r.result});r.readAsDataURL(f)};
$('memeB').onclick=()=>$('file').click();$('file').onchange=e=>{e.target.files[0]&&sendFile('meme',e.target.files[0]);e.target.value=''};
const getMic=()=>navigator.mediaDevices.getUserMedia({audio:true}).catch(()=>alert('Allow the microphone first.'));
$('mic').onclick=async()=>{if(rec)return rec.stop();const st=await getMic();if(!st)return;const parts=[];rec=new MediaRecorder(st);rec.ondataavailable=e=>parts.push(e.data);rec.onstop=()=>{st.getTracks().forEach(t=>t.stop());sendFile('voice',new Blob(parts,{type:rec.mimeType}));rec=null;$('mic').style.background=''};rec.start();$('mic').style.background='#ff6b9a'};
function peer(id){const p=new RTCPeerConnection({iceServers:[{urls:'stun:stun.l.google.com:19302'}]}),a=h('audio',{autoplay:true});$('audio').append(a);mic.getTracks().forEach(t=>p.addTrack(t,mic));p.ontrack=e=>a.srcObject=e.streams[0];p.onicecandidate=e=>e.candidate&&s.emit('signal',{to:id,data:{ice:e.candidate}});return peers[id]={p,a,q:Promise.resolve()}}
const drop=id=>{peers[id]?.p.close();peers[id]?.a.remove();delete peers[id]};
const hang=()=>{Object.keys(peers).forEach(drop);mic?.getTracks().forEach(t=>t.stop());mic=null;s.emit('hang');$('callState').textContent='';$('call').style.background=''};
$('call').onclick=async()=>{if(mic)return hang();mic=await getMic()||null;if(!mic)return;$('callState').textContent='In voice call. Friends can tap the phone icon to join.';$('call').style.background='#ff6b9a';s.emit('call',{})};
s.on('peers',ids=>ids.forEach(async id=>{const{p}=peer(id);await p.setLocalDescription(await p.createOffer());s.emit('signal',{to:id,data:{sdp:p.localDescription}})}));
s.on('signal',({from,data})=>{if(!mic)return;const o=peers[from]||peer(from);o.q=o.q.then(async()=>{if(data.ice)return o.p.addIceCandidate(data.ice);await o.p.setRemoteDescription(data.sdp);if(data.sdp.type==='offer'){await o.p.setLocalDescription(await o.p.createAnswer());s.emit('signal',{to:from,data:{sdp:o.p.localDescription}})}}).catch(console.error)});
s.on('left',drop);s.on('disconnect',()=>mic&&hang());
