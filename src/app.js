import { EchoSimulation, DEG, wrapAngle } from './model.js';
import { WorldRenderer, MapRenderer, renderTimeline } from './render.js';
import { EchoAudio } from './audio.js';
import { NavigationInput } from './input.js';

const $=id=>document.getElementById(id);
const sim=new EchoSimulation();
const worldRenderer=new WorldRenderer($('world-canvas'));
const mapRenderer=new MapRenderer($('echo-canvas'));
const audio=new EchoAudio();
const navigation=new NavigationInput();
const keyControls={w:'forward',arrowup:'forward',s:'backward',arrowdown:'backward',a:'left',arrowleft:'left',d:'right',arrowright:'right'};
let blind=false,selected=null,lastFrame=performance.now(),lastUi=-1,lastAnnouncement=0;
let infoWasPaused=false,collisionWasAnnounced=false;

function announce(text){$('announcement').textContent=text;}
function clearControls(){navigation.clear();document.querySelectorAll('[data-control]').forEach(b=>b.classList.remove('active'));}
function directionLabel(angle){const degrees=Math.round(angle/DEG);return `${degrees>0?'+':''}${degrees}°`;}
function syncSettings(){
  $('bearing').value=Math.round(sim.bearing/DEG);$('bearing-value').textContent=directionLabel(sim.bearing);
  $('aperture').value=Math.round(sim.aperture/DEG);$('aperture-value').textContent=`${Math.round(sim.aperture/DEG)}°`;
  document.querySelectorAll('[data-speed]').forEach(button=>button.setAttribute('aria-pressed',Number(button.dataset.speed)===sim.timeScale));
  $('speed-hint').textContent=sim.timeScale===1?'Echtzeit · c = 1.500 m/s':`Zeitlupe · 1 s dauert ${1/sim.timeScale} s`;
  $('pause-button').setAttribute('aria-pressed',sim.paused);
  $('pause-button').setAttribute('aria-label',sim.paused?'Simulation fortsetzen':'Simulation pausieren');
  $('pause-symbol').textContent=sim.paused?'▷':'Ⅱ';$('ping-button').disabled=sim.paused;
  $('seed').value=sim.world.seed;
}
function updateUI(){
  const elapsed=sim.clicks?sim.time-sim.lastClickTime:0;
  const inFlight=sim.pulses.some(p=>sim.time<p.endAt);
  $('live-status').textContent=sim.paused?'MODELLZEIT PAUSIERT':sim.blocked?'NAVIGATION BEGRENZT':inFlight?'SCHALL UNTERWEGS':sim.clicks?'EXPEDITION LÄUFT':'EXPEDITION BEREIT';
  $('time-caption').textContent=sim.clicks?`Klick ${String(sim.clicks).padStart(2,'0')} · ${Math.min(elapsed,4).toFixed(2).replace('.',',')} s${elapsed>=4?' +':''}`:'Bereit zum Senden';
  $('clock-value').textContent=`${String(Math.floor(sim.time/60)).padStart(2,'0')}:${(sim.time%60).toFixed(1).replace('.',',').padStart(4,'0')}`;
  $('position-label').textContent=`POS ${Math.round(sim.pose.x)} / ${Math.round(sim.pose.y)} m`;
  $('map-count').textContent=`${sim.cells.size} MESSPUNKTE · ${sim.measurements.length} ECHOS`;
  $('map-intro').hidden=sim.measurements.length>0;
  if(!sim.measurements.length){
    $('map-intro').querySelector('strong').textContent=sim.clicks?'Die Tiefe lässt sich Zeit.':'Hier beginnt das Unbekannte.';
    $('map-intro').querySelector('span').textContent=sim.clicks?'Erst der zurückgekehrte Schall wird zur Messung.':'Dein erster Klick bringt Licht ins Dunkel.';
  }
  $('latest-point').hidden=!sim.lastReturned;
  $('ping-hint').textContent=sim.paused?'Pausiert. Setze die Zeit fort.':sim.clicks?`${sim.clicks} ${sim.clicks===1?'Klick':'Klicks'} gesendet · ${sim.measurements.length} Echos empfangen`:'Ein Impuls. Viele mögliche Antworten.';
  if(sim.blocked && !collisionWasAnnounced){announce('Bewegung an Modellgrenze oder fester Oberfläche begrenzt. Drehe dich oder schwimme zurück.');collisionWasAnnounced=true;}
  if(!sim.blocked)collisionWasAnnounced=false;
}
function showPoint(point,focus=false){
  if(!point)return;selected=point;
  const de=(number,digits)=>number.toLocaleString('de-DE',{minimumFractionDigits:digits,maximumFractionDigits:digits});
  const entries=[
    ['Geschätzte Entfernung',`${de(point.distance,1)} m`],
    ['Richtung zur Walachse',directionLabel(point.relativeAngle)],
    ['Richtung in der Karte',`${de(point.angle/DEG,1)}°`],
    ['Hin- und Rücklaufzeit',`${de(point.travelTime,3)} s`],
    ['Echo-Stärke',`${de(point.amplitude,3)} rel.`],
    ['Messungen in dieser Zelle',String(point.count||1)],
    ['Sendezeit → Rückkehr',`${de(point.emittedAt,2)} → ${de(point.returnAt,2)} s`]
  ];
  $('point-values').replaceChildren(...entries.flatMap(([key,value])=>{
    const dt=document.createElement('dt'),dd=document.createElement('dd');dt.textContent=key;dd.textContent=value;return [dt,dd];
  }));
  $('point-panel').hidden=false;if(focus)$('point-close').focus();
  announce(`Echo ausgewählt: ${de(point.distance,1)} Meter, Laufzeit ${de(point.travelTime,3)} Sekunden.`);
}
function closePoint(){$('point-panel').hidden=true;selected=null;}
async function activateAudio(){try{await audio.activate();}catch(error){audio.setEnabled(false);$('audio-toggle').setAttribute('aria-pressed','false');$('audio-toggle').setAttribute('aria-label','Ton einschalten');$('audio-label').textContent='Ton nicht verfügbar';announce(error.message);}}
function emit(){
  const pulse=sim.emit();if(!pulse)return;
  // Context creation/resume originates directly in this user gesture.
  void activateAudio().then(()=>{if(sim.pulses.includes(pulse)&&!sim.paused)audio.emission();});
  announce(`Klick ${sim.clicks} gesendet.`);updateUI();
}
function setPaused(value){sim.paused=value;clearControls();audio.silence();syncSettings();updateUI();announce(value?'Simulation pausiert.':'Simulation läuft.');}
function setBlind(value){
  blind=value;document.body.classList.toggle('blind',blind);$('blind-toggle').setAttribute('aria-pressed',blind);
  $('world-view').hidden=blind;
  if(blind){const canvas=$('world-canvas');canvas.getContext('2d').clearRect(0,0,canvas.width,canvas.height);}
  $('exploration-tip').textContent=blind?'Vertraue den Echos. Ausrichten, klicken, warten – und weiter erkunden.':'Schwimme um den Felsen. Jeder neue Blickwinkel ergänzt deine Karte.';
  announce(blind?'Blind Exploration aktiv. Nur Wal und Echo-Messungen sind sichtbar.':'Weltansicht wieder sichtbar.');
}
function reset(seed=sim.world.seed){
  audio.silence();clearControls();sim.reset(seed);closePoint();lastUi=-1;lastFrame=performance.now();syncSettings();updateUI();
  announce(`Welt ${sim.world.seed} zurückgesetzt. Echo-Karte leer.`);
}
function openInfo(){infoWasPaused=sim.paused;setPaused(true);$('info-dialog').showModal();}
function closeInfo(){$('info-dialog').close();}

$('ping-button').addEventListener('click',emit);
$('pause-button').addEventListener('click',()=>setPaused(!sim.paused));
$('blind-toggle').addEventListener('click',()=>setBlind(!blind));
$('audio-toggle').addEventListener('click',()=>{
  audio.setEnabled(!audio.enabled);$('audio-toggle').setAttribute('aria-pressed',audio.enabled);
  $('audio-toggle').setAttribute('aria-label',audio.enabled?'Ton ausschalten':'Ton einschalten');
  $('audio-label').textContent=audio.enabled?'Ton an':'Ton aus';if(audio.enabled)void activateAudio();
});
$('bearing').addEventListener('input',event=>{sim.bearing=Number(event.target.value)*DEG;syncSettings();});
$('aperture').addEventListener('input',event=>{sim.aperture=Number(event.target.value)*DEG;syncSettings();});
document.querySelectorAll('[data-speed]').forEach(button=>button.addEventListener('click',()=>{sim.timeScale=Number(button.dataset.speed);syncSettings();}));
$('reset-world').addEventListener('click',()=>reset());
$('seed-apply').addEventListener('click',()=>reset($('seed').value.trim()||'NAUTILUS-07'));
$('seed').addEventListener('keydown',event=>{if(event.key==='Enter')reset($('seed').value.trim()||'NAUTILUS-07');});
$('random-world').addEventListener('click',()=>{const seed=crypto.getRandomValues(new Uint32Array(1))[0].toString(36).toUpperCase();reset(`TIEFSEE-${seed}`);});
$('latest-point').addEventListener('click',()=>{
  const latest=sim.lastReturned;
  if(latest)showPoint(sim.cells.get(`${Math.round(latest.x/8)},${Math.round(latest.y/8)}`)||latest,true);
});
$('point-close').addEventListener('click',closePoint);
$('info-open').addEventListener('click',openInfo);$('point-info').addEventListener('click',openInfo);
$('info-close').addEventListener('click',closeInfo);$('info-done').addEventListener('click',closeInfo);
$('info-dialog').addEventListener('close',()=>setPaused(infoWasPaused));
$('info-dialog').addEventListener('click',event=>{if(event.target===$('info-dialog')){
  const r=$('info-dialog').getBoundingClientRect();if(event.clientX<r.left||event.clientX>r.right||event.clientY<r.top||event.clientY>r.bottom)closeInfo();
}});

for(const [id,renderer,isMap] of [['world-canvas',worldRenderer,false],['echo-canvas',mapRenderer,true]]){
  $(id).addEventListener('click',event=>{
    if(isMap){const point=mapRenderer.pick(event.clientX,event.clientY,[...sim.cells.values()]);if(point){showPoint(point);return;}}
    const point=renderer.v.fromClient(event.clientX,event.clientY);
    sim.bearing=wrapAngle(Math.atan2(point.y-sim.pose.y,point.x-sim.pose.x)-sim.pose.angle);syncSettings();
    announce(`Schallrichtung ${directionLabel(sim.bearing)} zur Walachse.`);
  });
}
document.querySelectorAll('[data-control]').forEach(button=>{
  const token=`button:${button.dataset.control}`;
  const release=()=>{navigation.up(token,performance.now()/1000);button.classList.remove('active');};
  button.addEventListener('pointerdown',event=>{event.preventDefault();button.setPointerCapture(event.pointerId);navigation.down(token,button.dataset.control,performance.now()/1000);button.classList.add('active');});
  for(const event of ['pointerup','pointercancel','lostpointercapture'])button.addEventListener(event,release);
  button.addEventListener('keydown',event=>{if(event.key===' '||event.key==='Enter'){event.preventDefault();navigation.down(token,button.dataset.control,performance.now()/1000);button.classList.add('active');}});
  button.addEventListener('keyup',event=>{if(event.key===' '||event.key==='Enter'){event.preventDefault();release();}});
  button.addEventListener('blur',release);
  // Keyboard/assistive activation with no held pointer produces one short step.
  button.addEventListener('click',event=>{if(event.detail===0)navigation.tap(button.dataset.control);});
});
window.addEventListener('keydown',event=>{
  if($('info-dialog').open)return;
  if(event.key==='Escape'){closePoint();return;}
  if(event.target.closest('input,select,textarea'))return;
  if((event.key===' '||event.key==='Enter')&&event.target.closest('button,a'))return;
  const key=event.key.toLowerCase();
  if(keyControls[key]){event.preventDefault();navigation.down(`key:${key}`,keyControls[key],performance.now()/1000);}
  if(event.repeat)return;
  if(key===' '){event.preventDefault();emit();}if(key==='p')setPaused(!sim.paused);if(key==='b')setBlind(!blind);
});
window.addEventListener('keyup',event=>navigation.up(`key:${event.key.toLowerCase()}`,performance.now()/1000));
window.addEventListener('blur',()=>{clearControls();audio.silence();});
document.addEventListener('visibilitychange',()=>{clearControls();audio.silence();lastFrame=performance.now();});

function frame(now){
  const delta=Math.min(Math.max(0,(now-lastFrame)/1000),.05);lastFrame=now;
  if(!document.hidden){
    const returned=sim.advance(delta,navigation.sample(delta));audio.returns(returned,sim.time);
    if(returned.length && now-lastAnnouncement>2200){announce(`${sim.measurements.length} Echos empfangen. ${sim.cells.size} Messpunkte auf der Karte.`);lastAnnouncement=now;}
    if(!blind)worldRenderer.render(sim);
    mapRenderer.render(sim.getMapState(),selected);renderTimeline($('timeline-canvas'),sim);
    if(now-lastUi>80){updateUI();lastUi=now;}
  }
  requestAnimationFrame(frame);
}
syncSettings();updateUI();requestAnimationFrame(frame);
