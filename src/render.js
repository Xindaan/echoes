import { SOUND_SPEED, DEG, clamp, seededRandom } from './model.js';

const TAU = Math.PI * 2;
const mono = 'ui-monospace, SFMono-Regular, Consolas, monospace';
const mint = '#b8e4d1';
const gold = '#d6b779';

export class Viewport {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.width = 1; this.height = 1;
    this.scale = 1; this.ox = 0; this.oy = 0;
  }
  prepare(worldWidth, worldHeight) {
    const bounds = this.canvas.getBoundingClientRect();
    if (!bounds.width || !bounds.height) return false;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const width = Math.round(bounds.width * dpr), height = Math.round(bounds.height * dpr);
    if (this.canvas.width !== width || this.canvas.height !== height) {
      this.canvas.width = width; this.canvas.height = height;
    }
    this.width = bounds.width; this.height = bounds.height;
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    this.ctx.clearRect(0, 0, this.width, this.height);
    this.scale = Math.min((this.width - 40) / worldWidth, (this.height - 58) / worldHeight);
    this.ox = (this.width - worldWidth * this.scale) / 2;
    this.oy = (this.height - worldHeight * this.scale) / 2 - 8;
    return true;
  }
  point(p) { return { x: this.ox + p.x * this.scale, y: this.oy + p.y * this.scale }; }
  fromClient(clientX, clientY) {
    const bounds = this.canvas.getBoundingClientRect();
    return { x: (clientX - bounds.left - this.ox) / this.scale, y: (clientY - bounds.top - this.oy) / this.scale };
  }
}

function line(ctx, x1, y1, x2, y2) { ctx.beginPath(); ctx.moveTo(x1,y1); ctx.lineTo(x2,y2); ctx.stroke(); }
function circle(ctx, x, y, r) { ctx.beginPath(); ctx.arc(x,y,Math.max(0,r),0,TAU); }
function polygonPath(ctx, points, v) {
  ctx.beginPath();
  points.forEach((point,i) => { const p = v.point(point); i ? ctx.lineTo(p.x,p.y) : ctx.moveTo(p.x,p.y); });
  ctx.closePath();
}
function label(ctx, text, x, y, color = '#749395', size = 8) {
  ctx.fillStyle = color; ctx.font = `${size}px ${mono}`; ctx.fillText(text,x,y);
}
function boundsOf(object) {
  const xs=object.points.map(p=>p.x), ys=object.points.map(p=>p.y);
  return {x:(Math.min(...xs)+Math.max(...xs))/2, y:Math.min(...ys), maxY:Math.max(...ys)};
}

function drawWhale(v, pose, isMap) {
  const c = v.ctx, p = v.point(pose);
  c.save(); c.translate(p.x,p.y); c.rotate(pose.angle);
  const scale = isMap ? .63 : .9;
  c.scale(scale,scale);
  c.shadowColor = isMap ? '#b8e4d14d' : '#9eccd72a'; c.shadowBlur = 14;
  c.beginPath();
  c.moveTo(-21,-4); c.bezierCurveTo(-11,-10,12,-12,23,-8);
  c.bezierCurveTo(26,-6,27,1,25,6); c.bezierCurveTo(17,10,-4,9,-17,3);
  c.lineTo(-27,1); c.bezierCurveTo(-34,9,-43,8,-40,3);
  c.lineTo(-32,-1); c.bezierCurveTo(-36,-5,-44,-7,-41,-10);
  c.bezierCurveTo(-31,-10,-28,-5,-26,-3); c.closePath();
  const gradient = c.createLinearGradient(0,-11,0,10);
  gradient.addColorStop(0,isMap ? '#bddbc9' : '#99bbc3');
  gradient.addColorStop(1,isMap ? '#6d9c87' : '#466c7c');
  c.fillStyle=gradient; c.fill(); c.shadowBlur=0;
  c.lineWidth=.65; c.strokeStyle=isMap ? '#c1e5ce' : '#a1c9cf'; c.stroke();
  c.beginPath(); c.moveTo(4,6);c.quadraticCurveTo(-1,18,-7,12);c.lineTo(-3,6);
  c.fillStyle=isMap ? '#77a68e' : '#5a8392';c.fill();
  circle(c,18,2,1.05);c.fillStyle='#10292c';c.fill();
  c.strokeStyle='#254654';c.lineWidth=.7;line(c,23,5,10,6);
  c.restore();
  if (isMap) {
    circle(c,p.x,p.y,23); c.strokeStyle='#abd9bd24';c.lineWidth=.7;c.stroke();
    label(c,'DU',p.x-5,p.y+34,'#9fcbb4',7);
  }
}

function drawBearing(v, state, map = false) {
  const c=v.ctx, p=v.point(state.pose), angle=state.pose.angle+state.bearing;
  const radius=330*v.scale;
  c.save();
  c.beginPath();c.moveTo(p.x,p.y);c.arc(p.x,p.y,radius,angle-state.aperture/2,angle+state.aperture/2);c.closePath();
  c.fillStyle=map?'#b8e4d108':'#d6b77907';c.fill();
  c.strokeStyle=map?'#b8e4d133':'#d6b7793a';c.lineWidth=.7;c.setLineDash([3,5]);c.stroke();
  c.setLineDash([]);c.strokeStyle=map?'#b8e4d145':'#d6b7794f';
  line(c,p.x+Math.cos(angle)*19,p.y+Math.sin(angle)*19,p.x+Math.cos(angle)*radius,p.y+Math.sin(angle)*radius);
  c.restore();
}

function drawGrid(v, state, map = false) {
  const c=v.ctx;
  c.save();c.lineWidth=.5;
  for(let x=0;x<=state.width;x+=250){
    const p=v.point({x,y:0}),q=v.point({x,y:state.height});
    c.strokeStyle=map?(x%1000===0?'#44655c2a':'#44655c16'):'#33516017';line(c,p.x,p.y,q.x,q.y);
  }
  for(let y=0;y<=state.height;y+=250){
    const p=v.point({x:0,y}),q=v.point({x:state.width,y});
    c.strokeStyle=map?(y%1000===0?'#44655c2a':'#44655c16'):'#45657317';line(c,p.x,p.y,q.x,q.y);
    if(!map && y%500===0) label(c,`${y}`,7,p.y+3,'#526f78',7);
  }
  if(map){
    const p=v.point(state.pose);
    for(const range of [500,1000,1500,2000]){
      c.strokeStyle='#729e7f1b';c.setLineDash([2,7]);circle(c,p.x,p.y,range*v.scale);c.stroke();
      const x=p.x+range*v.scale;
      if(x<v.width-40) label(c,`${range} m`,x+4,p.y-5,'#5b7d6980',7);
    }
    c.setLineDash([]);
  }
  c.restore();
}

function drawScale(v) {
  const c=v.ctx,x=v.width-100,y=22,w=500*v.scale;
  c.strokeStyle='#6a8b794d';c.lineWidth=1;
  line(c,x,y,x+w,y);line(c,x,y-3,x,y+3);line(c,x+w,y-3,x+w,y+3);
  label(c,'500 m',x+w/2-12,y-6,'#6d8e7b',7);
}

function drawPulseFront(v, pulse, time, map) {
  const c=v.ctx, age=time-pulse.emittedAt, radius=SOUND_SPEED*age;
  if(age<0 || radius>pulse.maxRange) return;
  const p=v.point(pulse.origin),alpha=clamp(1-age/2.5,.15,.6);
  c.save();c.strokeStyle=map?`rgba(184,228,209,${alpha*.65})`:`rgba(214,183,121,${alpha})`;
  c.lineWidth=1;c.setLineDash(map?[3,5]:[]);
  if(map){
    // An unoccluded reference wavefront knows only the emission, never future hit positions.
    c.beginPath();c.arc(p.x,p.y,radius*v.scale,pulse.angle-pulse.aperture/2,pulse.angle+pulse.aperture/2);c.stroke();
  }else{
    // Break the outgoing front where rays have already reached their first surface.
    // Echo IDs preserve the exact ray index, even across the ±π boundary.
    const distances=new Map(pulse.echoes.map(e=>[Number(e.id.split(':')[1]),e.distance]));
    const intervals=Math.ceil(pulse.aperture/(.5*DEG)/2)*2;
    c.beginPath();let connected=false;
    for(let i=0;i<=intervals;i++){
      if(radius>(distances.get(i)??Infinity)){connected=false;continue;}
      const a=pulse.angle-pulse.aperture/2+i*pulse.aperture/intervals;
      const x=p.x+Math.cos(a)*radius*v.scale,y=p.y+Math.sin(a)*radius*v.scale;
      connected?c.lineTo(x,y):c.moveTo(x,y);connected=true;
    }
    c.stroke();
  }
  c.restore();
}

export class WorldRenderer {
  constructor(canvas) {
    this.v=new Viewport(canvas);
    const random=seededRandom('suspended-particles');
    this.particles=Array.from({length:100},()=>({x:random(),y:random(),r:.3+random()*.8,a:.08+random()*.18}));
  }
  render(sim) {
    const v=this.v,c=v.ctx,world=sim.world;
    if(!v.prepare(world.width,world.height))return;
    const background=c.createLinearGradient(0,0,0,v.height);
    background.addColorStop(0,'#173b4a');background.addColorStop(.45,'#102c3a');background.addColorStop(1,'#091b25');
    c.fillStyle=background;c.fillRect(0,0,v.width,v.height);
    // Ambient water light is a backdrop, with no reflected/received-information role.
    for(let i=0;i<5;i++){
      const x=v.width*(.08+i*.2);
      const light=c.createLinearGradient(x,0,x,v.height*.85);
      light.addColorStop(0,'#81b3bd0c');light.addColorStop(1,'#81b3bd00');c.fillStyle=light;
      c.beginPath();c.moveTo(x,0);c.lineTo(x+28,0);c.lineTo(x-25,v.height*.85);c.lineTo(x-140,v.height*.85);c.fill();
    }
    drawGrid(v,world);
    for(const particle of this.particles){
      circle(c,particle.x*v.width,particle.y*v.height,particle.r);c.fillStyle=`rgba(140,185,190,${particle.a})`;c.fill();
    }
    for(const object of world.objects){
      const bounds=boundsOf(object),top=v.point({x:bounds.x,y:bounds.y}),bottom=v.point({x:bounds.x,y:bounds.maxY});
      polygonPath(c,object.points,v);
      if(object.kind==='terrain'){
        const fill=c.createLinearGradient(0,top.y,0,v.height);fill.addColorStop(0,'#253e47');fill.addColorStop(1,'#10232e');c.fillStyle=fill;
        c.fill();c.strokeStyle='#526d7270';c.lineWidth=1;c.stroke();
        c.save();c.clip();
        for(let i=1;i<=5;i++){
          c.beginPath();object.points.slice(0,15).forEach((p,index)=>{const q=v.point({x:p.x,y:p.y+65*i});index?c.lineTo(q.x,q.y):c.moveTo(q.x,q.y);});
          c.strokeStyle=`rgba(95,123,129,${.18-i*.018})`;c.lineWidth=.65;c.stroke();
        }
        c.restore();
      }else if(object.kind==='rock'){
        const fill=c.createLinearGradient(top.x-40,top.y,top.x+30,bottom.y);fill.addColorStop(0,'#47616c');fill.addColorStop(.5,'#2b4655');fill.addColorStop(1,'#203844');c.fillStyle=fill;c.fill();
        c.strokeStyle='#829a9d75';c.lineWidth=.8;c.stroke();
        c.save();c.clip();
        const centre=v.point({x:bounds.x,y:(bounds.y+bounds.maxY)/2});
        for(let i=0;i<object.points.length;i+=2){
          const a=v.point(object.points[i]),b=v.point(object.points[(i+3)%object.points.length]);
          c.beginPath();c.moveTo(a.x,a.y);c.lineTo(centre.x+(i%3-1)*8,centre.y);c.lineTo(b.x,b.y);c.closePath();
          c.fillStyle=i%4?'#0c233516':'#99b1bb0c';c.fill();c.strokeStyle='#9bb4bf0c';c.lineWidth=.5;c.stroke();
        }c.restore();
      }else{
        c.fillStyle=object.kind==='fish'?'#87adb6':'#b8a697';c.shadowColor=object.kind==='fish'?'#8cb7c7':'#d2ac80';c.shadowBlur=object.kind==='fish'?3:7;c.fill();c.shadowBlur=0;
        c.strokeStyle=object.kind==='fish'?'#aac2c85a':'#d0bbad70';c.lineWidth=.5;c.stroke();
      }
    }
    const rock=world.objects.find(o=>o.kind==='rock'),target=world.objects.find(o=>o.kind==='target');
    for(const [obj,name,dy] of [[rock,'FELSEN',-13],[target,'EINZELNES ZIEL',-14],[world.objects[8],'SCHWARM',-17]]){
      const b=boundsOf(obj),p=v.point({x:b.x,y:b.y});label(c,name,p.x-name.length*2.1,p.y+dy,'#a6bebc70',7);
    }
    const trench=v.point(world.objects[0].points[11]);
    label(c,'DIE SCHLUCHT',trench.x-25,trench.y+28,'#668692',7);
    drawBearing(v,sim);
    for(const pulse of sim.pulses){
      drawPulseFront(v,pulse,sim.time,false);
      // Each moving return marker follows a computed hit-to-emitter segment.
      for(let i=0;i<pulse.echoes.length;i+=3){
        const echo=pulse.echoes[i];
        if(sim.time<echo.hitAt || sim.time>echo.returnAt)continue;
        const progress=(sim.time-echo.hitAt)/(echo.returnAt-echo.hitAt);
        const hit=v.point(echo),origin=v.point(echo.origin);
        const p={x:hit.x+(origin.x-hit.x)*progress,y:hit.y+(origin.y-hit.y)*progress};
        c.strokeStyle=`rgba(214,183,121,${.07+echo.amplitude*.3})`;c.lineWidth=.7;
        line(c,hit.x,hit.y,p.x,p.y);
        circle(c,p.x,p.y,1.1);c.fillStyle='#e0c98caf';c.fill();
      }
    }
    drawWhale(v,sim.pose,false);drawScale(v);
  }
}

export class MapRenderer {
  constructor(canvas){this.v=new Viewport(canvas);}
  render(state,selected){
    const v=this.v,c=v.ctx;
    if(!v.prepare(state.width,state.height))return;
    c.fillStyle='#0b1b1f';c.fillRect(0,0,v.width,v.height);
    const light=c.createRadialGradient(v.width*.45,v.height*.4,0,v.width*.45,v.height*.4,v.width*.7);
    light.addColorStop(0,'#28524416');light.addColorStop(1,'#28524400');c.fillStyle=light;c.fillRect(0,0,v.width,v.height);
    drawGrid(v,state,true);drawBearing(v,state,true);
    for(const pulse of state.pulses)drawPulseFront(v,pulse,state.time,true);
    for(const echo of state.cells){
      const p=v.point(echo),age=state.time-echo.returnAt,fresh=clamp(1-age/1.4,0,1);
      const strength=Math.sqrt(echo.amplitude),radius=1.1+strength*1.1;
      if(fresh>0){
        circle(c,p.x,p.y,3+fresh*5);c.fillStyle=`rgba(170,237,197,${fresh*.11})`;c.fill();
      }
      c.fillStyle=`rgba(177,237,201,${.35+strength*.65})`;circle(c,p.x,p.y,radius);c.fill();
      // Short tangent marks encode finite angular sampling, not connected object contours.
      const extent=clamp(echo.distance*echo.raySpacing*v.scale/2,1,6);
      c.strokeStyle=`rgba(164,221,183,${.18+strength*.28})`;c.lineWidth=.7;
      line(c,p.x-Math.sin(echo.angle)*extent,p.y+Math.cos(echo.angle)*extent,p.x+Math.sin(echo.angle)*extent,p.y-Math.cos(echo.angle)*extent);
    }
    if(selected){
      const p=v.point(selected),origin=v.point(selected.origin);
      c.strokeStyle='#d6b77988';c.lineWidth=.8;c.setLineDash([3,5]);line(c,origin.x,origin.y,p.x,p.y);c.setLineDash([]);
      circle(c,p.x,p.y,8);c.strokeStyle=gold;c.lineWidth=1;c.stroke();
      circle(c,origin.x,origin.y,3);c.strokeStyle='#d6b77988';c.stroke();
      label(c,`${Math.round(selected.distance)} m`,p.x+12,p.y-9,gold,9);
    }
    drawWhale(v,state.pose,true);drawScale(v);
  }
  pick(clientX,clientY,cells){
    const position=this.v.fromClient(clientX,clientY),maxDistance=13/this.v.scale;
    let closest=null,best=maxDistance;
    for(const echo of cells){const distance=Math.hypot(echo.x-position.x,echo.y-position.y);if(distance<best){closest=echo;best=distance;}}
    return closest;
  }
}

export function renderTimeline(canvas,sim){
  const c=canvas.getContext('2d'),bounds=canvas.getBoundingClientRect(),dpr=Math.min(window.devicePixelRatio||1,2);
  if(!bounds.width)return;
  const width=Math.round(bounds.width*dpr),height=Math.round(bounds.height*dpr);
  if(canvas.width!==width||canvas.height!==height){canvas.width=width;canvas.height=height;}
  c.setTransform(dpr,0,0,dpr,0,0);c.clearRect(0,0,bounds.width,bounds.height);
  c.strokeStyle='#3e55484d';c.lineWidth=1;line(c,0,17,bounds.width,17);
  for(let i=0;i<=16;i++){const x=i/16*bounds.width;c.strokeStyle='#45634f44';line(c,x,17,x,i%4?13:7);}
  const lastPulse=sim.clicks;
  for(let i=sim.measurements.length-1;i>=0;i--){
    const echo=sim.measurements[i];
    if(echo.pulseId!==lastPulse)continue;
    const x=echo.travelTime/4*bounds.width;
    c.strokeStyle=`rgba(184,228,209,${.3+Math.sqrt(echo.amplitude)*.6})`;
    line(c,x,17,x,17-Math.max(4,Math.sqrt(echo.amplitude)*16));
  }
  if(lastPulse && sim.time-sim.lastClickTime<4){
    const x=(sim.time-sim.lastClickTime)/4*bounds.width;c.strokeStyle=gold;line(c,x,1,x,19);
    circle(c,x,2,1.7);c.fillStyle=gold;c.fill();
  }
}
