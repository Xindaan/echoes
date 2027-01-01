import {vec,add,sub,mul,dot,distance,normalize,basis,forward,clamp,DEG,seededRandom} from './math.js';
import {createWorld3D,castRay3D,safeMove,insidePassage} from './world.js';
export const SOUND_SPEED=1500,MAX_RANGE=2700,ANGULAR_BIN=2.5*DEG,RANGE_BIN=3;

export function createPulse3D(world,pose,{id=1,time=0,aperture=64*DEG,bearing=0,tilt=0}={}){
  const half=clamp(aperture,16*DEG,90*DEG)/2,origin=vec(pose.x,pose.y,pose.z);
  const frame=basis(pose.yaw+bearing,clamp(pose.pitch+tilt,-1.35,1.35));
  const random=seededRandom(`${world.seed||'test'}:${id}:beam`),echoes=[];
  // Keep the central sampling budget when focusing: narrower beams resolve finer angles.
  const n=Math.max(13,Math.ceil(half/ANGULAR_BIN)),spacing=half/n;
  for(let iy=-n;iy<=n;iy++)for(let ix=-n;ix<=n;ix++){
    const ax=ix*spacing,ay=iy*spacing;if(Math.hypot(ax,ay)>half+1e-8)continue;
    const nominal=normalize(add(frame.d,add(mul(frame.right,Math.tan(ax)),mul(frame.up,Math.tan(ay)))));
    // Sub-bin illumination jitter is deterministic, and never allowed outside the cone.
    let jx=ax+(random()-.5)*spacing*.65,jy=ay+(random()-.5)*spacing*.65;
    const theta=Math.hypot(jx,jy);if(theta>half){jx*=half/theta;jy*=half/theta;}
    const trueDirection=normalize(add(frame.d,add(mul(frame.right,Math.tan(jx)),mul(frame.up,Math.tan(jy)))));
    if(Math.acos(clamp(dot(trueDirection,frame.d),-1,1))>half+1e-8)continue;
    const hit=castRay3D(world,origin,trueDirection,MAX_RANGE);if(!hit)continue;
    const travelTime=2*hit.distance/SOUND_SPEED;
    const measuredRange=Math.round(hit.distance/RANGE_BIN)*RANGE_BIN;
    const beam=.25+.75*Math.cos(Math.hypot(ax,ay)/half*Math.PI/2)**2;
    const amplitude=clamp(hit.object.strength*clamp(Math.sqrt(hit.object.size/130),.15,2)*beam/(1+(hit.distance/650)**2),.001,1);
    echoes.push({id:`${id}:${ix}:${iy}`,pulseId:id,origin,direction:nominal,
      position:add(origin,mul(nominal,measuredRange)),distance:measuredRange,travelTime,measuredTime:2*measuredRange/SOUND_SPEED,
      emittedAt:time,returnAt:time+travelTime,amplitude,
      uncertainty:Math.max(2.5,hit.distance*Math.tan(spacing/2)+RANGE_BIN/2),angularResolution:spacing,
      pan:clamp(Math.sin(bearing+ax)*2,-1,1),elevation:ay});
  }
  echoes.sort((a,b)=>a.returnAt-b.returnAt);
  return {id,origin,direction:frame.d,aperture:half*2,emittedAt:time,endAt:time+2*MAX_RANGE/SOUND_SPEED,echoes,cursor:0};
}

export class EchoCloud {
  // A new return replaces just one display point. Existing frames retain
  // their measurements, even when a later ping updates the same cell.
  #points=[];
  #frame=null;
  constructor(){this.cells=new Map();this.version=0;this.total=0;}
  add(measurement){
    const p=measurement.position,key=[p.x,p.y,p.z].map(n=>Math.floor(n/24)).join(',');
    let cell=this.cells.get(key);
    if(!cell){cell={key,index:this.cells.size,position:{...p},weight:0,variance:0,count:0,views:[],pulseId:0};this.cells.set(key,cell);}
    const weight=1/(measurement.uncertainty**2),total=cell.weight+weight;
    cell.position=mul(add(mul(cell.position,cell.weight),mul(p,weight)),1/total);
    cell.variance=(cell.variance*cell.weight+measurement.uncertainty**2*weight)/total;cell.weight=total;
    if(cell.views.length<12&&cell.views.every(o=>distance(o,measurement.origin)>=70))cell.views.push({...measurement.origin});
    cell.count++;cell.uncertainty=Math.max(2.5,Math.sqrt(cell.variance)/Math.sqrt(cell.views.length));
    cell.amplitude=measurement.amplitude;cell.returnAt=measurement.returnAt;cell.measurement=measurement;cell.pulseId=measurement.pulseId;
    this.#points[cell.index]=Object.freeze({key,position:cell.position,uncertainty:cell.uncertainty,
      views:cell.views.length,count:cell.count,amplitude:cell.amplitude,returnAt:cell.returnAt,measurement});
    this.#frame=null;
    this.version++;this.total++;
    return cell;
  }
  // The renderer and minimap only read this list. snapshot() stays detached.
  displayPoints(){return this.#frame??=Object.freeze(this.#points.slice());}
  snapshot(){return this.#points.map(point=>({...point}));}
}

export class Expedition {
  constructor(seed='NAUTILUS-07'){this.reset(seed);}
  reset(seed=this.world.seed){
    this.world=createWorld3D(seed);this.pose={...this.world.spawn};this.time=0;this.timeScale=1;
    this.paused=true;this.started=false;this.velocity=0;this.pulses=[];this.cloud=new EchoCloud();
    this.clicks=0;this.lastClick=-Infinity;this.autoPing=false;this.bearing=0;this.tilt=0;this.aperture=64*DEG;
    this.phase='listen';this.enteredPassage=false;this.completedAt=null;this.pathLength=0;this.blocked=false;
    this.lastReturn=null;this.travelLog=[{...this.pose}];
  }
  start(){this.started=true;this.paused=false;}
  emit(){
    if(this.paused||!this.started||this.time-this.lastClick<.35)return null;
    const pulse=createPulse3D(this.world,this.pose,{id:++this.clicks,time:this.time,aperture:this.aperture,bearing:this.bearing,tilt:this.tilt});
    this.lastClick=this.time;this.pulses.push(pulse);return pulse;
  }
  step(realDelta,controls={}){
    if(this.paused||!this.started)return {returned:[],emitted:[]};
    const delta=Math.max(0,realDelta)*this.timeScale,steps=Math.max(1,Math.ceil(delta/.025)),emitted=[];
    this.blocked=false;
    for(let i=0;i<steps;i++){
      const dt=delta/steps,old={...this.pose};
      this.pose.yaw+=(controls.turn||0)*.66*dt;
      this.pose.pitch=clamp(this.pose.pitch+(controls.pitch||0)*.45*dt,-1.05,1.05);
      const target=(controls.move||0)*(controls.boost?175:115);
      this.velocity+=(target-this.velocity)*(1-Math.exp(-dt*4));
      const motion=add(mul(forward(this.pose.yaw,this.pose.pitch),this.velocity*dt),vec(0,(controls.rise||0)*80*dt,0));
      const next=add(this.pose,motion);
      if(safeMove(this.world,this.pose,next)){this.pose.x=next.x;this.pose.y=next.y;this.pose.z=next.z;this.pathLength+=distance(old,next);}
      else {this.velocity=0;this.blocked=true;}
      const g=this.world.gate;
      if(old.z<g.z&&this.pose.z>=g.z&&insidePassage(this.world,this.pose))this.enteredPassage=true;
      if(this.pose.z<g.z-30)this.enteredPassage=false;
      if(this.enteredPassage&&old.z<g.z+g.thickness&&this.pose.z>=g.z+g.thickness&&insidePassage(this.world,this.pose)){
        this.phase='complete';this.completedAt??=this.time+dt;
      }
      this.time+=dt;
      if((this.autoPing||controls.ping)&&this.time-this.lastClick>=1.05){const p=this.emit();if(p)emitted.push(p);}
    }
    const returned=[];
    for(const pulse of this.pulses)while(pulse.cursor<pulse.echoes.length&&pulse.echoes[pulse.cursor].returnAt<=this.time)returned.push(pulse.echoes[pulse.cursor++]);
    returned.sort((a,b)=>a.returnAt-b.returnAt);
    for(const echo of returned)this.cloud.add(echo);
    if(returned.length){this.lastReturn=returned.at(-1);if(this.phase==='listen')this.phase='explore';}
    this.pulses=this.pulses.filter(p=>this.time<=p.endAt);
    if(distance(this.travelLog.at(-1),this.pose)>45)this.travelLog.push({...this.pose});
    return {returned,emitted};
  }
  getEchoState({forDisplay=false}={}){
    return {pose:{...this.pose},time:this.time,version:this.cloud.version,points:forDisplay?this.cloud.displayPoints():this.cloud.snapshot(),
      pulses:this.pulses.map(p=>({id:p.id,origin:p.origin,direction:p.direction,aperture:p.aperture,emittedAt:p.emittedAt})),
      bearing:this.bearing,tilt:this.tilt,aperture:this.aperture};
  }
}
