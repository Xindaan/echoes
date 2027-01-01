import {Expedition} from './model.js';
import {DEG,clamp} from './math.js';
import {ExpeditionRenderer,renderMiniMap} from './render.js';
import {SpatialEchoAudio} from './audio.js';
import {DiveInput} from './input.js';

const $=id=>document.getElementById(id),sim=new Expedition(),audio=new SpatialEchoAudio(),input=new DiveInput();
const keyMap={w:'forward',arrowup:'forward',s:'backward',arrowdown:'backward',a:'left',arrowleft:'left',d:'right',arrowright:'right',q:'up',e:'down'};
let renderer,mode='echo',cruise=false,holdingPing=false,boost=false,selected=null,doneShown=false,uiEpoch=0;
let lastFrame=performance.now(),lastUI=0,lastAnnounce=0,drag=null,mapExpanded=true,alive=true;
const dialogs=new Map();
function announce(message){$('announce').textContent=message;}
function failure(message){$('fatal').hidden=false;$('fatal-text').textContent=message;$('welcome').hidden=true;$('dock').hidden=true;sim.paused=true;alive=false;}
try{renderer=new ExpeditionRenderer($('scene'),sim.world);}catch(error){failure(error.message);}

function clearControls(){input.clear();holdingPing=false;boost=false;drag=null;document.querySelectorAll('[data-nav]').forEach(b=>b.classList.remove('active'));$('scene').classList.remove('dragging');}
function sync(){
  $('echo-mode').setAttribute('aria-pressed',mode==='echo');$('compare-mode').setAttribute('aria-pressed',mode==='compare');
  document.body.classList.toggle('comparing',mode==='compare');$('compare-labels').hidden=mode!=='compare';
  $('pause').setAttribute('aria-pressed',sim.paused);$('pause').setAttribute('aria-label',sim.paused?'Simulation fortsetzen':'Simulation pausieren');$('pause').textContent=sim.paused?'▷':'Ⅱ';
  $('ping').disabled=sim.paused||!sim.started;$('cruise').setAttribute('aria-pressed',cruise);$('cruise').textContent=cruise?'Anhalten':'Gleiten';
  $('auto-ping').setAttribute('aria-pressed',sim.autoPing);$('wide').setAttribute('aria-pressed',sim.aperture>=45*DEG);$('focus').setAttribute('aria-pressed',sim.aperture<45*DEG);
  for(const [id,value] of [['bearing',sim.bearing],['tilt',sim.tilt],['aperture',sim.aperture]]){$(id).value=Math.round(value/DEG);$(`${id}-value`).textContent=`${Math.round(value/DEG)}°`;}
  $('aperture-summary').textContent=`${Math.round(sim.aperture/DEG)}°`;
  document.querySelectorAll('[data-speed]').forEach(b=>b.setAttribute('aria-pressed',Number(b.dataset.speed)===sim.timeScale));
}
function setMode(next){mode=next;sync();announce(mode==='echo'?'Nur die Echowelt ist sichtbar.':'Tatsächliche Welt und Echo-Messungen nebeneinander.');}
function setPaused(paused){sim.paused=paused;clearControls();audio.silence();if(paused)cruise=false;sync();}
async function activateAudio(){try{await audio.activate();}catch{audio.setEnabled(false);$('sound').textContent='♩';$('sound').setAttribute('aria-pressed','false');$('sound').setAttribute('aria-label','Ton einschalten');announce('Audio nicht verfügbar. Die Expedition bleibt vollständig bedienbar.');}}
function emit(){if(!sim.started)return;const pulse=sim.emit();if(!pulse)return;void activateAudio().then(()=>{if(sim.pulses.includes(pulse)&&!sim.paused)audio.emission();});updateUI();}
function start(){sim.start();document.body.classList.add('started');$('welcome').hidden=true;$('ambient-caption').hidden=true;for(const id of ['dock','keys-hint','mission','map-card'])$(id).hidden=false;void activateAudio();sync();$('scene').focus();announce('Expedition beginnt. Sende mit der Leertaste einen Klick.');}
function showDialog(id){dialogs.set(id,{paused:sim.paused,epoch:uiEpoch});setPaused(true);$(id).showModal();}
for(const dialog of document.querySelectorAll('dialog'))dialog.addEventListener('close',()=>{const previous=dialogs.get(dialog.id);if(previous?.epoch===uiEpoch)setPaused(previous.paused);});
document.querySelectorAll('[data-close]').forEach(b=>b.addEventListener('click',()=>$(b.dataset.close).close()));
function reset(seed=sim.world.seed){
  uiEpoch++;for(const dialog of document.querySelectorAll('dialog'))if(dialog.open)dialog.close();
  audio.silence();clearControls();sim.reset(seed);renderer?.loadWorld(sim.world);cruise=false;mode='echo';selected=null;doneShown=false;
  $('seed').value=seed;$('point-panel').hidden=true;document.body.classList.remove('started');$('welcome').hidden=false;$('ambient-caption').hidden=false;
  for(const id of ['dock','keys-hint','mission','map-card'])$(id).hidden=true;
  lastFrame=performance.now();sync();updateUI();announce('Expedition zurückgesetzt. Gleicher Seed erzeugt dieselbe Welt.');
}
function inspect(point){
  if(!point)return;selected=point;renderer.setSelected(point);$('point-panel').hidden=false;
  const e=point.measurement,fmt=(n,d=1)=>n.toLocaleString('de-DE',{maximumFractionDigits:d,minimumFractionDigits:d});
  const values=[['Geschätzte Entfernung',`${fmt(e.distance)} m`],['Laufzeit im Modell',`${fmt(e.travelTime,3)} s`],['Richtung / Höhenwinkel',`${fmt(Math.atan2(e.direction.x,e.direction.z)/DEG)}° / ${fmt(Math.asin(e.direction.y)/DEG)}°`],['Räumliche Unsicherheit',`≈ ${fmt(point.uncertainty)} m`],['Unabhängige Positionen',String(point.views)],['Messungen in der Zelle',String(point.count)],['Echo-Stärke',`${fmt(point.amplitude,3)} rel.`]];
  $('point-values').replaceChildren(...values.flatMap(([name,value])=>{const dt=document.createElement('dt'),dd=document.createElement('dd');dt.textContent=name;dd.textContent=value;return [dt,dd];}));
  announce(`Messpunkt: ${fmt(e.distance)} Meter, ${fmt(e.travelTime,3)} Sekunden Laufzeit.`);
}
function inspectLatest(){const points=sim.cloud.snapshot();inspect(points.reduce((a,b)=>!a||b.returnAt>a.returnAt?b:a,null));}
function updateUI(){
  $('depth').replaceChildren(document.createTextNode(`${Math.round(-sim.pose.y)} `),Object.assign(document.createElement('small'),{textContent:'m'}));
  const yaw=((sim.pose.yaw/DEG)%360+360)%360;$('heading').textContent=`${String(Math.round(yaw)%360).padStart(3,'0')}°`;
  $('pitch').textContent=`NEIGUNG ${Math.round(sim.pose.pitch/DEG)}°`;$('coordinates').textContent=`X ${Math.round(sim.pose.x)} · Z ${Math.round(sim.pose.z)}`;
  $('depth-indicator').style.top=`${clamp(-sim.pose.y/1050*100,0,100)}%`;
  $('clock').textContent=`${String(Math.floor(sim.time/60)).padStart(2,'0')}:${String(Math.floor(sim.time%60)).padStart(2,'0')}`;
  $('point-count').textContent=`${sim.cloud.cells.size} Messzellen`;
  $('navigation-warning').hidden=!sim.blocked||sim.paused;
  const inFlight=sim.pulses.length>0,fresh=sim.lastReturn&&sim.time-sim.lastReturn.returnAt<.9;
  $('echo-status').hidden=!sim.started||(!inFlight&&!fresh)||sim.paused;
  $('echo-status-text').textContent=fresh?`${sim.cloud.total} Echos empfangen`:inFlight?`Klick ${sim.clicks} · Schall unterwegs`:'';
  $('latest-echo').hidden=!sim.lastReturn;
  if(sim.phase==='listen'){$('mission-title').textContent='Lausche in die Tiefe.';$('mission-text').textContent='Sende einen Klick. Gib dem Schall Zeit, zu dir zurückzukehren.';}
  else if(sim.phase==='complete'){$('mission-title').textContent='Der Weg gehört dir.';$('mission-text').textContent='Du hast den Durchgang durchquert. Erkunde weiter oder vergleiche deine Rekonstruktion.';}
  else {$('mission-title').textContent='Finde den Durchgang.';$('mission-text').textContent='Suche die Lücke in der Felswand. Neue Blickwinkel machen deine Echos verständlicher.';}
  $('stage-listen').className=sim.phase==='listen'?'current':'done';$('stage-find').className=sim.phase==='explore'?'current':sim.phase==='complete'?'done':'';$('stage-pass').className=sim.phase==='complete'?'current':'';
}

$('start').addEventListener('click',start);$('ping').addEventListener('click',emit);
$('echo-mode').addEventListener('click',()=>setMode('echo'));$('compare-mode').addEventListener('click',()=>setMode('compare'));
$('pause').addEventListener('click',()=>setPaused(!sim.paused));$('cruise').addEventListener('click',()=>{cruise=!cruise;if(cruise&&sim.paused)setPaused(false);sync();});
$('auto-ping').addEventListener('click',()=>{sim.autoPing=!sim.autoPing;void activateAudio();sync();});
$('wide').addEventListener('click',()=>{sim.aperture=64*DEG;sync();});$('focus').addEventListener('click',()=>{sim.aperture=24*DEG;sync();});
for(const id of ['info','help','settings','aim'])$(`${id}-open`).addEventListener('click',()=>showDialog(`${id}-dialog`));
for(const id of ['bearing','tilt','aperture'])$(id).addEventListener('input',()=>{sim[id]=Number($(id).value)*DEG;sync();});
document.querySelectorAll('[data-speed]').forEach(button=>button.addEventListener('click',()=>{sim.timeScale=Number(button.dataset.speed);sync();}));
$('sound').addEventListener('click',()=>{audio.setEnabled(!audio.enabled);$('sound').setAttribute('aria-pressed',audio.enabled);$('sound').setAttribute('aria-label',audio.enabled?'Ton ausschalten':'Ton einschalten');$('sound').textContent=audio.enabled?'♪':'♩';if(audio.enabled)void activateAudio();});
$('apply-seed').addEventListener('click',()=>reset($('seed').value.trim()||'NAUTILUS-07'));$('seed').addEventListener('keydown',e=>{if(e.key==='Enter')reset($('seed').value.trim()||'NAUTILUS-07');});
$('reset').addEventListener('click',()=>reset());$('new-world').addEventListener('click',()=>reset(`TIEFSEE-${crypto.getRandomValues(new Uint32Array(1))[0].toString(36).toUpperCase()}`));
$('map-toggle').addEventListener('click',()=>{mapExpanded=!mapExpanded;$('mini-map').hidden=!mapExpanded;$('map-toggle').textContent=mapExpanded?'−':'+';$('map-toggle').setAttribute('aria-label',mapExpanded?'Karte einklappen':'Karte ausklappen');});
$('point-close').addEventListener('click',()=>{$('point-panel').hidden=true;selected=null;renderer.setSelected(null);});$('inspect-latest').addEventListener('click',inspectLatest);
const latestButton=document.createElement('button');latestButton.id='latest-echo';latestButton.className='quiet-link';latestButton.textContent='Echo prüfen ↗';latestButton.hidden=true;latestButton.addEventListener('click',inspectLatest);$('map-card').append(latestButton);
$('reveal').addEventListener('click',()=>{$('complete-dialog').close();setMode('compare');});$('continue').addEventListener('click',()=>{$('complete-dialog').close();});$('again').addEventListener('click',()=>reset());

for(const button of document.querySelectorAll('[data-nav]')){
  const token=`button-${button.dataset.nav}`,release=()=>{input.up(token,performance.now()/1000);button.classList.remove('active');};
  button.addEventListener('pointerdown',e=>{e.preventDefault();button.setPointerCapture(e.pointerId);input.down(token,button.dataset.nav,performance.now()/1000);button.classList.add('active');});
  for(const event of ['pointerup','pointercancel','lostpointercapture'])button.addEventListener(event,release);
  button.addEventListener('keydown',e=>{if(e.key===' '||e.key==='Enter'){e.preventDefault();input.down(token,button.dataset.nav,performance.now()/1000);}});
  button.addEventListener('keyup',e=>{if(e.key===' '||e.key==='Enter'){e.preventDefault();release();}});button.addEventListener('blur',release);
  button.addEventListener('click',e=>{if(e.detail===0)input.tap(button.dataset.nav);});
}
window.addEventListener('keydown',event=>{
  if(document.querySelector('dialog[open]')||event.target.closest('input,select,textarea'))return;
  const key=event.key.toLowerCase();if(key==='escape'){$('point-panel').hidden=true;renderer.setSelected(null);return;}
  if(!sim.started)return;
  if(keyMap[key]){event.preventDefault();input.down(`key-${key}`,keyMap[key],performance.now()/1000);}
  if(key==='shift')boost=true;
  if(key===' '&&!event.target.closest('button,a')){event.preventDefault();if(!holdingPing)emit();holdingPing=true;}
  if(event.repeat)return;if(key==='p')setPaused(!sim.paused);if(key==='b')setMode(mode==='echo'?'compare':'echo');
});
window.addEventListener('keyup',event=>{input.up(`key-${event.key.toLowerCase()}`,performance.now()/1000);if(event.key===' ')holdingPing=false;if(event.key==='Shift')boost=false;});
$('scene').addEventListener('pointerdown',event=>{if(!sim.started)return;$('scene').setPointerCapture(event.pointerId);drag={x:event.clientX,y:event.clientY,lastX:event.clientX,lastY:event.clientY,moved:0};$('scene').classList.add('dragging');});
$('scene').addEventListener('pointermove',event=>{if(!drag)return;const dx=event.clientX-drag.lastX,dy=event.clientY-drag.lastY;drag.moved+=Math.abs(dx)+Math.abs(dy);drag.lastX=event.clientX;drag.lastY=event.clientY;if(!sim.paused){sim.pose.yaw+=dx*.0032;sim.pose.pitch=clamp(sim.pose.pitch-dy*.0025,-1.05,1.05);}});
$('scene').addEventListener('pointerup',event=>{if(drag&&drag.moved<8){const point=renderer.pick(event.clientX,event.clientY);if(point)inspect(point);}drag=null;$('scene').classList.remove('dragging');$('scene').focus();});
$('scene').addEventListener('pointercancel',()=>{drag=null;$('scene').classList.remove('dragging');});
$('scene').addEventListener('webglcontextlost',event=>{event.preventDefault();failure('Der Browser hat die Grafikverbindung unterbrochen. Lade die Seite neu oder öffne das 2D-Messlabor.');});
window.addEventListener('blur',()=>{clearControls();audio.silence();cruise=false;sync();});document.addEventListener('visibilitychange',()=>{clearControls();audio.silence();lastFrame=performance.now();});

function frame(now){
  if(!alive)return;const dt=Math.min(.05,Math.max(0,(now-lastFrame)/1000));lastFrame=now;
  if(!document.hidden){
    const controls=input.sample(dt);if(cruise&&controls.move===0)controls.move=1;controls.ping=holdingPing;controls.boost=boost;
    const result=sim.step(dt,controls);for(const pulse of result.emitted)audio.emission();audio.returns3D(result.returned,sim.time);
    const state=sim.getEchoState({forDisplay:true});renderer.render(state,dt,mode);if(sim.started&&mapExpanded)renderMiniMap($('mini-map'),state,sim.travelLog);
    if(now-lastUI>100){updateUI();lastUI=now;}
    if(result.returned.length&&now-lastAnnounce>3000){announce(`${sim.cloud.total} Echos empfangen, ${sim.cloud.cells.size} Messzellen.`);lastAnnounce=now;}
    if(sim.phase==='complete'&&!doneShown){doneShown=true;$('completion-facts').textContent=`${sim.clicks} Klicks · ${sim.cloud.cells.size} Messzellen · ${Math.round(sim.pathLength)} m geschwommen`;showDialog('complete-dialog');}
  }
  requestAnimationFrame(frame);
}
sync();updateUI();if(alive)requestAnimationFrame(frame);
