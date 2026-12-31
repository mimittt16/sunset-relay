const byId = id => document.getElementById(id);
const menu = document.querySelector('main');
const title = document.querySelector('h1');
const touch = matchMedia('(pointer: coarse)').matches || navigator.maxTouchPoints > 0;
const storageKey = 'sunset-relay-best';
let best = 0;
try { best = Number(localStorage.getItem(storageKey)) || 0; } catch {}
byId('best').textContent = best;
if (touch) byId('help').textContent = 'Swipe left, right or up · Or tap the controls';

let audio, sound = false;
function tone(hz, duration=.1) {
  if (!sound) return;
  const note = audio.createOscillator(), gain = audio.createGain();
  note.frequency.value = hz;
  note.type = 'triangle';
  gain.gain.setValueAtTime(.15,audio.currentTime);
  gain.gain.exponentialRampToValueAtTime(.001,audio.currentTime+duration);
  note.connect(gain).connect(audio.destination);
  note.start();
  note.stop(audio.currentTime+duration);
}
byId('sound').onclick = () => {
  if (!window.AudioContext) return;
  audio ??= new AudioContext();
  audio.resume();
  sound = !sound;
  byId('sound').textContent = sound ? 'Sound on' : 'Sound off';
  byId('sound').setAttribute('aria-pressed',sound);
  tone(550);
};

let mode = 'ready', state, last = 0;
function nextRow(z) {
  const row = state.row++;
  if (row===1) state.safe = Math.random()<.5 ? -1 : 1;
  if (row>1) state.safe = Math.max(-1,Math.min(1,state.safe + Math.floor(Math.random()*3)-1));
  const lanes = [-1,0,1].filter(lane => lane !== state.safe);
  if (Math.random()<.5) lanes.reverse();
  if (row === 1) lanes.sort((a,b) => Math.abs(a)-Math.abs(b));
  if (row > 0) {
    state.items.push({x:3*lanes[0],z,block:true});
    if (state.level>=2 && Math.random()<.55) state.items.push({x:3*lanes[1],z,block:true});
  }
  for (let i=0;i<3;i++) state.items.push({x:3*state.safe,z:z+3.6*i,block:false});
}

function reset() {
  state = {x:0,lane:0,jump:0,vy:0,distance:0,time:0,rings:0,level:1,score:0,
           safe:0,row:0,items:[],sparks:[],next:7};
  while(state.next<110) {
    nextRow(state.next);
    state.next+=24;
  }
  hud();
}

function hud() {
  state.score = Math.floor(state.distance) + state.rings*50;
  byId('score').textContent = String(state.score).padStart(6,'0');
  byId('level').textContent = state.level;
}

function change(next) {
  mode = next;
  const running = next==='running';
  menu.hidden = running;
  byId('controls').hidden = !running || !touch;
  byId('pause').hidden = !running;
  if (running) {
    last = performance.now();
    return;
  }
  const over = next==='over';
  title.innerHTML = over ? 'Run<br><em>over</em>' : '<em>Paused</em>';
  byId('play').textContent = over ? 'Restart' : 'Resume';
  byId('result').textContent = state.score+' pts · '+state.rings+' rings · Level '+state.level;
  if (state.score>best && over) {
    best = state.score;
    byId('best').textContent = best;
    byId('result').textContent += ' · New best!';
    try { localStorage.setItem(storageKey,best); } catch {}
  }
}
function play() {
  if (mode==='running') return;
  if (mode!=='paused') reset();
  change('running');
  tone(440);
}
byId('play').onclick = play;
byId('pause').onclick = () => change('paused');
function pause() { if(mode==='running') change('paused'); }
window.addEventListener('blur',pause);
document.addEventListener('visibilitychange',() => { if(document.hidden) pause(); });

function move(direction) {
  if (mode!=='running') return;
  if (direction) state.lane = Math.max(-1,Math.min(1,state.lane+direction));
  else if (state.jump===0) {
    state.vy = 10.8;
    tone(330);
  }
}
const keys = {arrowleft:-1,a:-1,arrowright:1,d:1,arrowup:0,w:0,' ':0};
window.addEventListener('keydown',e => {
  if (e.repeat || e.altKey || e.metaKey || e.ctrlKey) return;
  const key=e.key.toLowerCase();
  if (key==='p' || key==='escape') {
    if (mode==='paused') play();
    else pause();
  } else if (key==='enter' && mode!=='running' && document.activeElement.tagName!=='BUTTON') play();
  else if (Object.hasOwn(keys,key)) {
    e.preventDefault();
    if (key===' ' && mode!=='running') play();
    else move(keys[key]);
  }
});
for (const [id,direction] of [['left',-1],['right',1],['jump',0]]) {
  byId(id).onclick=()=>move(direction);
}
let start;
canvas.addEventListener('pointerdown',e => {
  canvas.setPointerCapture(e.pointerId);
  start=[e.clientX,e.clientY];
});
canvas.addEventListener('pointerup',e => {
  if (!start) return;
  const dx=e.clientX-start[0], dy=e.clientY-start[1];
  start=null;
  if (Math.abs(dx)>Math.abs(dy) && Math.abs(dx)>22) move(Math.sign(dx));
  else if (dy < -22) move(0);
});

function burst(x,y,color) {
  for(let i=0;i<18;i++) {
    state.sparks.push({x,y,z:0,vx:Math.random()*10-5,vy:Math.random()*7,
                       vz:Math.random()*6-3,color,life:.52});
  }
}
function step(dt) {
  const s=state;
  for(const p of s.sparks) {
    p.x+=p.vx*dt;
    p.y+=p.vy*dt;
    p.vy-=17*dt;
    p.z+=p.vz*dt;
    p.life-=dt;
  }
  s.sparks=s.sparks.filter(p=>p.life>0);
  if(mode!=='running') return;
  s.time+=dt;
  s.level=1+Math.floor(s.distance/240);
  const dz=dt*Math.min(32,13+s.level*1.6);
  s.distance+=dz;
  s.x+=Math.max(-18*dt,Math.min(18*dt,s.lane*3-s.x));
  s.vy-=27*dt;
  s.jump=Math.max(0,s.jump+s.vy*dt);
  if (!s.jump) s.vy=0;
  for (const item of s.items) item.z-=dz;
  s.next-=dz;
  if (s.next<100) {
    nextRow(s.next);
    s.next+=24;
  }
  for(const item of s.items) {
    const gap=Math.abs(item.x-s.x);
    if (item.block && Math.abs(item.z)<1.4 && gap<1.94 && s.jump<1.2) {
      burst(s.x,1.2,0xff7140);
      tone(95,.48);
      hud();
      change('over');
      return;
    }
    if (!item.block && Math.abs(item.z)<1 && gap<1.2 && s.jump<1.45) {
      s.rings++;
      item.taken=true;
      burst(item.x,1,0xffe35b);
      tone(660+110*(s.rings%3));
    }
  }
  s.items=s.items.filter(item=>!item.taken && item.z>-4);
  hud();
}
let dirty=true;
window.addEventListener('resize',()=>{ dirty=true; });
function frame(now) {
  let dt=Math.min(.08,(now-last)/1000);
  last=now;
  const moving=mode==='running' || (mode==='over' && state.sparks.length);
  if (moving) {
    while(dt>0) {
      const slice=Math.min(dt,1/90);
      step(slice);
      dt-=slice;
    }
  }
  if (moving || dirty) render(state);
  dirty=false;
  requestAnimationFrame(frame);
}
reset();
requestAnimationFrame(frame);
