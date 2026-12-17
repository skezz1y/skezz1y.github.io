"use strict";
const $=id=>document.getElementById(id);
const asset=name=>window.embedded?.[name]||"assets/"+name;
const clamp=(x,lo,hi)=>Math.max(lo,Math.min(hi,x));
let render,audio,muted=false,record=0,loop,gesture=null,stickX=0,stickY=0,lastShout=-2;
const sounds={},keys=new Set();
try{record=Number(localStorage.getItem('golda-best'))||0;muted=localStorage.getItem('golda-muted')==='1'}catch{}
$('record').textContent=record;

const appleTouch=/iPhone|iPad|iPod/.test(navigator.userAgent) ||
 (navigator.platform==='MacIntel' && navigator.maxTouchPoints>1);
const AudioEngine=window.AudioContext||window.webkitAudioContext;
const player=new Audio();
player.preload='auto';
player.setAttribute('playsinline','');
player.src=asset('start.mp3');
let serial=0,blocked=false,master;
function session(type){
 if(!appleTouch)return;
 try{if(navigator.audioSession && navigator.audioSession.type!==type)navigator.audioSession.type=type}catch{}
}
function unlock(){
 if(muted||document.hidden)return;
 session('playback');
 if((!audio||audio.state==='closed')&&AudioEngine){
  try{
   audio=new AudioEngine();
   master=audio.createGain();master.connect(audio.destination);
   for(const name of ['golda','win','start']){
    fetch(asset(name+'.mp3')).then(r=>r.arrayBuffer()).then(b=>audio.decodeAudioData(b))
     .then(buf=>{sounds[name]=buf}).catch(()=>{/* Native media handles unsupported decoders. */});
   }
  }catch{audio=undefined}
 }
 if(audio && (audio.state==='suspended'||audio.state==='interrupted')){
  audio.resume().catch(()=>{});
 }
}
function buffered(name,repeating){
 if(!audio||audio.state!=='running'||!sounds[name])return;
 const src=audio.createBufferSource();src.buffer=sounds[name];src.loop=repeating;
 src.connect(master);src.start();return src;
}
function stopTrack(){
 ++serial;
 if(loop){loop.stop();loop=undefined}
 player.pause();player.loop=false;
}
function play(name,repeating=false){
 if(muted||document.hidden)return;
 stopTrack();
 const ticket=serial;
 // Reuse the media element activated by the start button on iOS.
 if(!appleTouch && (loop=buffered(name,repeating))){blocked=false;volume();return}
 const url=asset(name+'.mp3');
 if(player.getAttribute('src')!==url)player.src=url;
 else if(player.readyState)player.currentTime=0;
 player.loop=repeating;
 function failed(){
  if(ticket!==serial||muted||document.hidden)return;
  loop=buffered(name,repeating);
  blocked=!loop;volume();
 }
 try{
  player.play()?.then(()=>{if(ticket===serial){blocked=false;volume()}}).catch(failed);
 }catch{failed()}
}
function music(){
 if(s.mode==='win')play('win',true);
 else stopTrack();
}
function tone(hz,end,len,vol,kind='sine',delay=0){
 if(!audio||muted||document.hidden||audio.state!=='running')return;
 const time=audio.currentTime+delay,osc=audio.createOscillator(),gain=audio.createGain();
 osc.type=kind;osc.frequency.setValueAtTime(hz,time);osc.frequency.exponentialRampToValueAtTime(end,time+len);
 gain.gain.setValueAtTime(vol,time);gain.gain.exponentialRampToValueAtTime(.0001,time+len);
 osc.connect(gain);gain.connect(master);osc.start(time);osc.stop(time+len);
}
function volume(){
 const off=muted||blocked;
 $('sound').querySelector('use').setAttribute('href',off?'#muted':'#volume');
 $('sound').setAttribute('aria-label',off?'Включить звук':'Выключить звук');
 $('sound').classList.toggle('quiet',off);
}
volume();
$('sound').onclick=()=>{
 muted=blocked?false:!muted;blocked=false;volume();
 if(master)master.gain.value=muted?0:1;
 if(muted){stopTrack();session('auto')}
 else{unlock();if(s.mode==='win')music();else play('start')}
 try{localStorage.setItem('golda-muted',+muted)}catch{}
};
if(!document.documentElement.requestFullscreen)$('screen').hidden=true;
$('screen').onclick=()=>{if(document.fullscreenElement)document.exitFullscreen();else document.documentElement.requestFullscreen().catch(()=>{})};
const s={mode:'loading',phase:5,items:[],boost:0,mouth:0,dance:0,x:-.64,enemy:.75,gap:2,distance:0,lean:0};
function resetStick(){
 gesture=null;stickX=stickY=0;keys.clear();$('knob').style.transform='';
}
function mode(m){
 resetStick();s.mode=m;document.body.dataset.state=m;
 if(m!=='win')music();
 $('fx').replaceChildren();$('shade').style.boxShadow='';
}
function menu(){
 mode('menu');
 Object.assign(s,{phase:4,items:[],boost:0,mouth:0,dance:0,x:-.67,enemy:.77,gap:1.75,distance:0,lean:0});
}
function start(){
 if(!render)return;unlock();mode('play');
 Object.assign(s,{distance:0,gap:3.25,enemy:.89,x:-.68,lean:0,age:0,phase:0,hit:0,boost:0,cool:0,mouth:0,score:0,items:[],step:-1,dance:0});
 lastShout=-2;
 const lanes=[-.03,1.22,-1.23,0,1.23,-1.23,0,1.23,-1.21];
 for(let i=0;i<lanes.length;i++){
  const z=4+i*4.12,x=lanes[i];
  s.items.push({z,x,coin:false});
  const gold=x>0?-.95:x<0?.85:i%2?1.24:-1.24;
  for(let j=0;j<3;j++)s.items.push({x:gold,z:z-1.42+j*.88,coin:true});
 }
 hud();play('start');
}
function result(m){
 mode(m);
 const won=m==='win',pause=m==='paused';
 if(won){record=Math.max(record,s.score);$('record').textContent=record;try{localStorage.setItem('golda-best',record)}catch{}}
 $('title').textContent=won?'WIN':pause?'ПАУЗА':'ДОГНАЛ!';
 $('stats').textContent=pause?'Обходи конусы и собирай монеты':Math.floor(s.distance)+' м   ·   Монеты  '+s.score+' / 27';
 $('again').querySelector('span').textContent=pause?'ПРОДОЛЖИТЬ':'НАЧАТЬ ЗАНОВО';
 $('again').querySelector('use').setAttribute('href',pause?'#play':'#retry');
 if(won){s.dance=0;music()}
 if(m==='lost')tone(290,46,.7,.13,'triangle');
}
function pause(){
 if(s.mode==='paused'){unlock();mode('play');play('start')}
 else if(s.mode==='play')result('paused');
}
$('start').onclick=start;$('stop').onclick=pause;$('again').onclick=()=>s.mode==='paused'?pause():start();$('home').onclick=menu;
function burst(label,color){
 const txt=document.createElement('span');txt.className='burst';txt.textContent=label;
 if(color)txt.style.color=color;
 $('fx').replaceChildren(txt);txt.onanimationend=()=>txt.remove();
}
function shout(){
 if(s.mode!=='play'||s.age-lastShout<.52)return;
 unlock();lastShout=s.age;play('golda');burst('ГОЛДА!');
 if(s.cool<=0){s.boost=1.08;s.cool=3.6;s.gap=Math.min(3.55,s.gap+1.12);s.hit=0;tone(140,920,.38,.07,'triangle')}
}
$('shout').onpointerdown=e=>{
 if(appleTouch && e.pointerType==='touch')return;
 e.preventDefault();shout();
};
if(appleTouch)$('shout').addEventListener('touchend',e=>{e.preventDefault();shout()},{passive:false});
$('shout').onclick=e=>{if(!e.detail||appleTouch)shout()};
const pad=$('stick');
function move(e){
 if(e.pointerId!==gesture)return;
 const b=pad.getBoundingClientRect(),r=b.width*.35;
 let x=(e.clientX-b.left-b.width*.5)/r,y=(e.clientY-b.top-b.height*.5)/r,k=Math.max(1,Math.hypot(x,y));
 stickX=x/k;stickY=y/k;
 $('knob').style.transform='translate('+stickX*r+'px,'+stickY*r+'px)';
}
pad.onpointerdown=e=>{if(gesture!==null)return;gesture=e.pointerId;pad.setPointerCapture(gesture);move(e)};
pad.onpointermove=move;
pad.onpointerup=pad.onpointercancel=pad.onlostpointercapture=e=>{if(e.pointerId===gesture)resetStick()};
window.addEventListener('keydown',e=>{
 if(e.ctrlKey||e.altKey||e.metaKey)return;
 if(['Space','ArrowUp','ArrowDown','ArrowLeft','ArrowRight'].includes(e.code))e.preventDefault();
 if(e.repeat)return;
 if(e.code==='Escape'||e.code==='KeyP'){pause();return}
 if(e.code==='Enter'||e.code==='Space'){
  if(s.mode==='play')shout();
  else if(s.mode==='paused')pause();
  else if(['win','lost','menu'].includes(s.mode))start();
  return;
 }
 keys.add(e.code);
});
window.addEventListener('keyup',e=>keys.delete(e.code));
function background(){
 if(s.mode==='play')pause();resetStick();
 if(document.hidden){
  stopTrack();
  if(audio && audio.state==='running')audio.suspend().catch(()=>{});
  session('auto');
 }
}
function restore(){
 if(document.hidden||muted)return;
 if(s.mode==='play'||s.mode==='win')unlock();
 if(s.mode==='win' && !loop && player.paused)music();
}
window.addEventListener('blur',background);
window.addEventListener('pageshow',restore);
window.addEventListener('focus',restore);
document.addEventListener('visibilitychange',()=>document.hidden?background():restore());
document.addEventListener('touchend',e=>{
 if(e.target.closest?.('#sound')||muted)return;
 if(s.mode==='play'||s.mode==='win')restore();
},{passive:true});
function hud(){
 $('total').textContent=s.score;
 $('metres').textContent=Math.floor(s.distance)+' / 40 м';
 $('bar').style.width=s.distance*2.5+'%';
 $('danger').textContent='Отрыв '+s.gap.toFixed(1).replace('.',',')+' м';
 $('safe').style.width=Math.min(100,s.gap/3.55*100)+'%';
 $('safe').style.background=s.gap<1.6?'#ff6339':'#62eeae';
 $('shout').classList.toggle('cool',s.cool>0);
 $('shout').style.setProperty('--p',(1-s.cool/3.6)*100+'%');
 $('shade').style.boxShadow=s.hit>0?'inset 0 0 12vmin #ff4d21':s.boost>0?'inset 0 0 13vmin #ffdb39':'';
}
function step(dt,t){
 if(s.mode==='menu'){
  s.phase=4+Math.sin(t*2.7)*.4;return;
 }
 if(s.mode==='entry'){
  s.entry+=dt;

  if(s.entry>2.25)result('win');
  return;
 }
 if(s.mode==='win'){
  s.dance+=dt;

  return;
 }
 if(s.mode!=='play')return;
 s.age+=dt;
 const held=(a,b)=>Number(keys.has(a)||keys.has(b));
 const dx=clamp(stickX+held('KeyD','ArrowRight')-held('KeyA','ArrowLeft'),-1,1);
 const dy=clamp(stickY+held('KeyS','ArrowDown')-held('KeyW','ArrowUp'),-1,1);
 s.x=clamp(s.x+dx*dt*3.48,-1.64,1.64);s.lean+=(dx*.32-s.lean)*Math.min(1,dt*11);
 s.boost=Math.max(0,s.boost-dt);s.cool=Math.max(0,s.cool-dt);s.hit=Math.max(0,s.hit-dt);
 const v=(2.01-.6*dy)*(s.boost>0?1.64:s.hit>0?.48:1);
 s.distance+=dt*v;s.phase+=dt*v*12/.475;
 let age=s.age-lastShout;
 s.mouth=age<.64?Math.max(0,Math.sin(age*10.4))*.97+Math.max(0,Math.sin((age-.33)*11))*(age>.33?1:0):0;
 let foot=Math.floor(s.distance/.475);
 if(foot!==s.step){s.step=foot;tone(135,45,.11,.08);tone(520,115,.045,.02,'triangle',.04)}
 s.gap=clamp(s.gap+dt*((v-2.34)*.72),.4,3.55);
 const side=s.x<0?.87:-.87;
 s.enemy+=(s.x+(side-s.x)*clamp((s.gap-1.16)*.74,0,1)-s.enemy)*Math.min(1,dt*3);
 for(const item of s.items){
  if(item.used || Math.abs(item.z-s.distance)>.28 || Math.abs(item.x-s.x)>(item.coin?.5:.49))continue;
  item.used=true;
  if(item.coin){s.score++;s.gap=Math.min(3.55,s.gap+.108);tone(910,1450,.13,.084);tone(1390,1860,.18,.047,'sine',.073)}
  else if(!s.boost){s.gap-=.91;s.hit=.46;tone(172,39,.32,.115,'triangle');burst('ОЙ!','#ff8954')}
 }
 hud();
 if(s.gap<.57){result('lost');return}
 if(s.distance>=40){s.distance=40;s.entry=0;s.boost=0;s.mouth=0;mode('entry');tone(275,1140,.35,.08)}
}
let last=0;
function tick(now){
 const dt=Math.min(.07,(now-last)/1000);last=now;
 step(dt,now/1000);render(s,now/1000);requestAnimationFrame(tick);
}
makeScene($('world')).then(fn=>{render=fn;menu();requestAnimationFrame(tick)}).catch(error=>{$('loading').lastElementChild.textContent=error.message;console.error(error)});

