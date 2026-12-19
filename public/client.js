const $=id=>document.getElementById(id);
let socket,role=null,roomCode=null,myTeam=null,selectedTool=null,lastState=null,privateData=null,hitTargets=[],toastTimer;
const toolInfo={rod:{name:'釣竿',emoji:'🎣',cap:1,penalty:0},net:{name:'手抄網',emoji:'🪣',cap:3,penalty:0},gill:{name:'刺網',emoji:'🕸️',cap:5,penalty:5},trawl:{name:'拖網',emoji:'🚢',cap:8,penalty:10}};
function connect(){if(socket&&socket.readyState===WebSocket.OPEN)return Promise.resolve();return new Promise((resolve,reject)=>{const proto=location.protocol==='https:'?'wss':'ws';socket=new WebSocket(`${proto}://${location.host}`);socket.onopen=()=>{$('connection').textContent='已連線';resolve()};socket.onerror=()=>reject(new Error('無法連線到遊戲伺服器'));socket.onclose=()=>{$('connection').textContent='連線中斷';};socket.onmessage=e=>handle(JSON.parse(e.data));});}
function send(obj){if(socket&&socket.readyState===WebSocket.OPEN)socket.send(JSON.stringify(obj));}
function toast(msg){$('toast').textContent=msg;$('toast').classList.remove('hidden');clearTimeout(toastTimer);toastTimer=setTimeout(()=>$('toast').classList.add('hidden'),2600)}
function showError(msg){$('setupError').textContent=msg;}
$('teacherTab').onclick=()=>{ $('teacherTab').classList.remove('secondary');$('teacherTab').classList.add('active');$('playerTab').classList.remove('active');$('playerTab').classList.add('secondary');$('teacherForm').classList.remove('hidden');$('playerForm').classList.add('hidden');showError('');};
$('playerTab').onclick=()=>{ $('playerTab').classList.remove('secondary');$('playerTab').classList.add('active');$('teacherTab').classList.remove('active');$('teacherTab').classList.add('secondary');$('playerForm').classList.remove('hidden');$('teacherForm').classList.add('hidden');showError('');};
$('createBtn').onclick=async()=>{try{await connect();role='teacher';send({type:'create'});}catch(e){showError(e.message)}};
$('joinBtn').onclick=async()=>{const code=$('joinCode').value.trim();if(!/^\d{6}$/.test(code))return showError('請輸入 6 位數房間代碼。');try{await connect();role='player';send({type:'join',code,teamId:Number($('teamId').value),teamName:$('teamName').value.trim()});}catch(e){showError(e.message)}};
$('startBtn').onclick=()=>send({type:'start'});
function handle(m){
 if(m.type==='error'){showError(m.message);toast(m.message);return;}
 if(m.type==='created'){roomCode=m.code;$('roomCode').textContent=m.code;$('createdBox').classList.remove('hidden');$('createBtn').disabled=true;return;}
 if(m.type==='joined'){myTeam=m.teamId;$('setup').classList.add('hidden');$('game').classList.remove('hidden');toast(`已加入第 ${myTeam} 組`);return;}
 if(m.type==='state'){lastState=m;renderState();if(role==='teacher'&&m.status==='lobby')renderTeacherLobby();return;}
 if(m.type==='private'){privateData=m.team;renderPrivate();return;}
 if(m.type==='event'){addFeed(m.teamName,m.success);return;}
 if(m.type==='captureResult'){renderCapture(m.detail);return;}
 if(m.type==='notice'){toast(m.message);return;}
 if(m.type==='finished'){renderFinal(m.results);return;}
}
function renderTeacherLobby(){ $('setup').classList.remove('hidden');$('game').classList.add('hidden');$('createdBox').classList.remove('hidden');$('teacherTeams').innerHTML=lastState.teams.map(t=>`<div class="chip ${t.online?'online':''}">${t.name}<br>${t.online?'已加入':'等待加入'}</div>`).join('');$('startBtn').disabled=lastState.teams.filter(t=>t.online).length===0;}
function renderState(){if(!lastState)return;if(lastState.status==='lobby'){if(role==='teacher')renderTeacherLobby();return;}$('setup').classList.add('hidden');$('game').classList.remove('hidden');$('lobbyBanner').classList.toggle('hidden',lastState.status!=='lobby');$('timer').textContent=`${String(Math.floor(lastState.remaining/60)).padStart(2,'0')}:${String(lastState.remaining%60).padStart(2,'0')}`;$('schoolCount').textContent=`目前 ${lastState.schools.length} 群魚`;
 const me=lastState.teams.find(t=>t.id===myTeam);if(me)$('myScore').textContent=me.score;
 const sorted=[...lastState.teams].sort((a,b)=>b.score-a.score);let rank=0,prev=null;$('ranking').innerHTML=sorted.map((t,i)=>{if(t.score!==prev)rank=i+1;prev=t.score;return `<tr class="${t.id===myTeam?'me':''}"><td>${rank}</td><td>${escapeHtml(t.name)}${t.id===myTeam?'（我）':''}</td><td class="score">${t.score}</td></tr>`}).join('');drawSea();if(lastState.status==='running')$('lobbyBanner').classList.add('hidden');}
function renderPrivate(){if(!privateData)return;const t=privateData.tools;$('tools').innerHTML=Object.entries(toolInfo).map(([id,v])=>`<button class="tool ${selectedTool===id?'selected':''}" data-tool="${id}" ${t[id]===0?'disabled':''}><span class="uses">${t[id]} 次</span><span class="emoji">${v.emoji}</span><strong>${v.name}</strong><small>上限 ${v.cap} 隻・污染 -${v.penalty}/次</small></button>`).join('');document.querySelectorAll('[data-tool]').forEach(b=>b.onclick=()=>{selectedTool=b.dataset.tool;renderPrivate();});
 const logs=privateData.catches.slice().reverse().slice(0,7);$('myLog').innerHTML=logs.length?logs.map(x=>`${x.tool}：捕獲 ${x.success} 隻，漁獲 +${x.points}，污染 -${x.penalty}`).join('<br>'):'尚無捕撈紀錄。';}
function renderCapture(d){const names=['小型魚','中型魚','大型魚'];const details=d.caught.map((n,i)=>n?`${names[i]} ${n} 隻`:'').filter(Boolean).join('、')||'沒有捕獲魚隻';toast(`${d.tool}：${details}；漁獲 +${d.points}，污染 -${d.penalty}`);}
function addFeed(name,success){const feed=$('feed');if(feed.children.length===1&&feed.textContent.includes('等待'))feed.innerHTML='';const el=document.createElement('div');el.className='feeditem';el.innerHTML=`<strong>${escapeHtml(name)}</strong><span class="${success?'ok':'fail'}">${success?'捕撈成功':'捕撈失敗'}</span>`;feed.prepend(el);while(feed.children.length>12)feed.lastChild.remove();}
function renderFinal(results){const max=results.length?results[0].score:0;$('finalResults').innerHTML=results.map((r,i)=>`<div class="resultrow"><span>${r.score===max?'🏆':`${i+1}.`} ${escapeHtml(r.name)}</span><strong>${r.score} 分</strong></div>`).join('');$('resultModal').classList.remove('hidden');}
$('closeResult').onclick=()=>$('resultModal').classList.add('hidden');
function escapeHtml(s){return String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));}
const canvas=$('sea'),ctx=canvas.getContext('2d');
function drawSea(){if(!lastState)return;const w=canvas.width,h=canvas.height;ctx.clearRect(0,0,w,h);const g=ctx.createLinearGradient(0,0,0,h);g.addColorStop(0,'#087b9b');g.addColorStop(1,'#064b70');ctx.fillStyle=g;ctx.fillRect(0,0,w,h);
 // light rays and seabed
 ctx.globalAlpha=.12;for(let i=0;i<8;i++){ctx.fillStyle='#b9f5ef';ctx.beginPath();ctx.moveTo(i*135,0);ctx.lineTo(i*135+65,0);ctx.lineTo(i*135+180,h);ctx.lineTo(i*135+85,h);ctx.fill();}ctx.globalAlpha=1;
 ctx.fillStyle='#d7c38c';ctx.globalAlpha=.35;ctx.beginPath();ctx.moveTo(0,h*.88);for(let x=0;x<=w;x+=80)ctx.lineTo(x,h*.84+Math.sin(x*.02)*13);ctx.lineTo(w,h);ctx.lineTo(0,h);ctx.fill();ctx.globalAlpha=1;
 // decorative coral
 for(let i=0;i<12;i++){let x=(i*83+25)%w,y=h-22-(i%3)*5;ctx.strokeStyle=i%2?'#f28c78':'#ffbd69';ctx.lineWidth=5;ctx.lineCap='round';ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(x,y-18);ctx.moveTo(x,y-9);ctx.lineTo(x-9,y-18);ctx.moveTo(x,y-11);ctx.lineTo(x+10,y-22);ctx.stroke();}
 hitTargets=[];const colors={small:'#65d4ff',medium:'#ffd166',large:'#ff9b80'},labels={small:'小型魚群',medium:'中型魚群',large:'大型魚群'};
 lastState.schools.forEach(s=>{const x=s.x/100*w,y=s.y/100*h;const n=s.density==='high'?8:s.density==='medium'?5:3;const color=colors[s.type];ctx.save();ctx.translate(x,y);ctx.fillStyle='#062e46aa';ctx.beginPath();ctx.ellipse(0,18,42,16,0,0,Math.PI*2);ctx.fill();for(let i=0;i<n;i++){const a=(i/n)*Math.PI*2;const fx=Math.cos(a)*24,fy=Math.sin(a)*13;drawFish(ctx,fx,fy,color,.82+(i%3)*.08);}ctx.restore();ctx.fillStyle='#eaffff';ctx.font='bold 14px system-ui';ctx.textAlign='center';ctx.shadowColor='#00364c';ctx.shadowBlur=5;ctx.fillText(labels[s.type],x,y+48);ctx.shadowBlur=0;hitTargets.push({id:s.id,x,y,r:55});});
}
function drawFish(c,x,y,color,scale=1){c.save();c.translate(x,y);c.scale(scale,scale);c.fillStyle=color;c.beginPath();c.ellipse(0,0,13,8,0,0,Math.PI*2);c.fill();c.beginPath();c.moveTo(-11,0);c.lineTo(-20,-7);c.lineTo(-20,7);c.closePath();c.fill();c.fillStyle='#073c55';c.beginPath();c.arc(6,-2,1.5,0,Math.PI*2);c.fill();c.restore();}
canvas.addEventListener('click',e=>{if(!lastState||lastState.status!=='running')return;if(role!=='player')return toast('教師端不能進行捕撈。');if(!selectedTool)return toast('請先選擇漁具。');const rect=canvas.getBoundingClientRect(),x=(e.clientX-rect.left)*canvas.width/rect.width,y=(e.clientY-rect.top)*canvas.height/rect.height;const target=hitTargets.find(t=>Math.hypot(t.x-x,t.y-y)<t.r);if(!target)return toast('請點選魚群。');send({type:'capture',schoolId:target.id,tool:selectedTool});});
window.addEventListener('resize',drawSea);
