import test from 'node:test';
import assert from 'node:assert/strict';
import {vec,forward,DEG,rayTriangle,distance} from '../src3d/math.js';
import {createWorld3D,buildBVH,boxMesh,castRay3D,safeMove} from '../src3d/world.js';
import {Expedition,EchoCloud,createPulse3D} from '../src3d/model.js';
const scene=objects=>({seed:'test',objects,tree:buildBVH(objects),bounds:{min:vec(-10000,-10000,-10000),max:vec(10000,10000,10000)},gate:{x:0,y:0,z:9000,rx:200,ry:200,thickness:100}});
const pose={x:0,y:0,z:0,yaw:0,pitch:0};
test('3D cone excludes targets outside azimuth and elevation',()=>{
  for(const centre of [vec(600,0,300),vec(0,600,300),vec(0,0,-500)]){
    assert.equal(createPulse3D(scene([boxMesh('outside',centre,vec(20,20,20))]),pose).echoes.length,0);
  }
  const aimed=createPulse3D(scene([boxMesh('right',vec(600,0,300),vec(80,80,80))]),pose,{bearing:60*DEG}).echoes;
  assert.ok(aimed.length>0);assert.ok(aimed.every(e=>e.pan>0));
});
test('3D triangle distances and two-way time scale correctly',()=>{
  assert.equal(rayTriangle(vec(),vec(0,0,1),vec(-10,-10,500),vec(10,-10,500),vec(0,10,500)),500);
  const a=castRay3D(scene([boxMesh('near',vec(0,0,510),vec(100,100,20))]),vec(),forward(0));
  const b=castRay3D(scene([boxMesh('far',vec(0,0,1010),vec(100,100,20))]),vec(),forward(0));
  assert.equal(b.distance,a.distance*2);assert.equal(a.distance*2/1500,2/3);
});
test('BVH gives the same nearest geometry and occludes a second box',()=>{
  const front=boxMesh('front',vec(0,0,500),vec(300,300,50)),back=boxMesh('back',vec(0,0,900),vec(300,300,50));
  const world=scene([back,front]);const hit=castRay3D(world,vec(),forward(0));assert.equal(hit.object.id,'front');
  let min=Infinity;
  for(const o of world.objects)for(let i=0;i<o.indices.length;i+=3){const d=rayTriangle(vec(),forward(0),...o.indices.slice(i,i+3).map(n=>o.vertices[n]));if(d!==null)min=Math.min(min,d);}
  assert.equal(hit.distance,min);
});
test('procedural rocks and targets have closed triangle surfaces at their poles',()=>{
  for(const object of createWorld3D().objects.filter(o=>!['floor','wall'].includes(o.kind))){
    const edges=new Map(),key=p=>['x','y','z'].map(k=>Math.round(p[k]*1e6)).join(',');
    for(let i=0;i<object.indices.length;i+=3){const t=object.indices.slice(i,i+3).map(n=>key(object.vertices[n]));
      for(let j=0;j<3;j++){const e=[t[j],t[(j+1)%3]].sort().join('|');edges.set(e,(edges.get(e)||0)+1);}
    }
    assert.ok([...edges.values()].every(n=>n===2),`${object.id} must have two triangles at every geometric edge`);
  }
});
test('3D gate delivers no echo before return, including after impact',()=>{
  const sim=new Expedition();sim.world=scene([boxMesh('front',vec(0,0,770),vec(100,100,40))]);sim.pose={...pose};sim.start();
  const pulse=sim.emit();const first=pulse.echoes[0].returnAt;
  sim.time=first-1e-8;sim.step(0);assert.equal(sim.cloud.total,0);
  sim.time=first;sim.step(0);assert.ok(sim.cloud.total>0);
  const state=sim.getEchoState();assert.ok(!('objects'in state));assert.ok(state.pulses.every(p=>!('echoes'in p)));
  assert.ok(state.points.every(p=>p.returnAt<=sim.time));
});
test('near and distant 3D surfaces arrive at separate computed times',()=>{
  const sim=new Expedition();sim.world=scene([boxMesh('near',vec(-120,0,400),vec(90,200,30)),boxMesh('far',vec(180,0,1050),vec(150,300,30))]);
  sim.pose={...pose};sim.start();const pulse=sim.emit();
  const near=pulse.echoes.filter(e=>e.distance<600),far=pulse.echoes.filter(e=>e.distance>900);
  assert.ok(near.length&&far.length);assert.ok(near.at(-1).returnAt<far[0].returnAt);
  sim.time=(near.at(-1).returnAt+far[0].returnAt)/2;sim.step(0);
  assert.equal(sim.cloud.total,near.length);assert.ok(sim.cloud.snapshot().every(p=>p.measurement.distance<600));
  sim.time=far.at(-1).returnAt;sim.step(0);assert.equal(sim.cloud.total,pulse.echoes.length);
});
test('uncertainty narrows only with independent positions, without object IDs',()=>{
  const cloud=new EchoCloud(),e={position:vec(10,10,510),origin:vec(),uncertainty:20,pulseId:1,returnAt:1,amplitude:.5};
  const one=cloud.add(e);const sigma=one.uncertainty;
  cloud.add({...e,pulseId:2});assert.equal(one.uncertainty,sigma);
  cloud.add({...e,origin:vec(150,0,0),pulseId:3});assert.ok(one.uncertainty<sigma);assert.equal(one.views.length,2);
  assert.ok(!JSON.stringify(cloud.snapshot()).includes('object'));
});
test('multiple 3D viewpoints reveal hidden faces and increase sampled geometry',()=>{
  const world=scene([boxMesh('box',vec(0,0,900),vec(260,260,260))]);
  const a=createPulse3D(world,{...pose,z:200},{aperture:50*DEG}).echoes;
  const b=createPulse3D(world,{...pose,z:1600,yaw:Math.PI},{aperture:50*DEG}).echoes;
  assert.ok(a.length>10&&b.length>10);
  assert.ok(a.every(e=>e.position.z<790));assert.ok(b.every(e=>e.position.z>1010));
  const reference=[vec(0,0,770),vec(0,0,1030)];
  const error=points=>reference.reduce((s,p)=>s+Math.min(...points.map(e=>distance(e.position,p))),0);
  assert.ok(error([...a,...b])<error(a)*.2);
});
test('focused clicks resolve the same surface at finer angular spacing',()=>{
  const world=scene([boxMesh('wall',vec(0,0,1000),vec(2000,2000,30))]);
  const wide=createPulse3D(world,pose,{aperture:64*DEG}).echoes;
  const focus=createPulse3D(world,pose,{aperture:24*DEG}).echoes;
  const centre=points=>points.reduce((a,b)=>Math.abs(b.direction.x)+Math.abs(b.direction.y)<Math.abs(a.direction.x)+Math.abs(a.direction.y)?b:a);
  assert.ok(centre(focus).angularResolution<centre(wide).angularResolution*.5);
  assert.ok(centre(focus).uncertainty<centre(wide).uncertainty*.5);
  assert.ok(focus.every(e=>e.returnAt===e.emittedAt+e.travelTime));
});
test('identical seeds reproduce 3D world and pulses; reset clears all mission state',()=>{
  const sim=new Expedition('test-3d'),original=JSON.stringify(sim.world.objects);sim.start();const first=JSON.stringify(sim.emit());
  sim.step(4);sim.reset();assert.equal(JSON.stringify(sim.world.objects),original);assert.equal(sim.cloud.total,0);assert.equal(sim.phase,'listen');
  sim.start();assert.equal(JSON.stringify(sim.emit()),first);
  assert.notEqual(JSON.stringify(createWorld3D('different').objects),original);
});
test('actual tunnel is open; solid wall prevents tunnelling and does not complete expedition',()=>{
  const sim=new Expedition(),g=sim.world.gate;
  assert.equal(safeMove(sim.world,vec(g.x,g.y,g.z-40),vec(g.x,g.y,g.z+220)),true);
  assert.equal(safeMove(sim.world,vec(g.x+300,g.y,g.z-40),vec(g.x+300,g.y,g.z+220)),false);
  sim.start();sim.pose={x:g.x+300,y:g.y,z:g.z-40,yaw:0,pitch:0};sim.step(4,{move:1});
  assert.notEqual(sim.phase,'complete');assert.ok(sim.pose.z<g.z);
});
test('passage can be completed, reset, and completed again with physical navigation',()=>{
  const sim=new Expedition();
  for(let run=0;run<2;run++){
    sim.reset();const g=sim.world.gate;sim.start();sim.pose={x:g.x,y:g.y,z:g.z-100,yaw:0,pitch:0};
    for(let i=0;i<50;i++)sim.step(.1,{move:1});
    assert.equal(sim.phase,'complete');assert.ok(sim.completedAt>0);
  }
});
test('pause and time scaling govern automatic clicks, motion, and received echoes together',()=>{
  const sim=new Expedition();sim.start();sim.autoPing=true;sim.timeScale=.25;sim.step(4);
  assert.ok(Math.abs(sim.time-1)<1e-8);sim.paused=true;const clicks=sim.clicks,points=sim.cloud.total;
  sim.step(20,{move:1,ping:true});assert.equal(sim.clicks,clicks);assert.equal(sim.cloud.total,points);assert.equal(sim.emit(),null);
});

test('display points change only on returns, preserving earlier frames and independent snapshots',()=>{
  const sim=new Expedition();
  const bild=()=>sim.getEchoState({forDisplay:true});
  const m=(x,t)=>({position:vec(x,4,510),origin:vec(),uncertainty:16,pulseId:t,returnAt:t,amplitude:.5});
  const leer=bild();
  sim.cloud.add(m(10,1));sim.cloud.add(m(51,2));
  const eins=bild(),kopie=structuredClone(eins.points);
  assert.equal(leer.points.length,0);
  assert.deepEqual(eins,sim.getEchoState());
  sim.pose.x+=45;sim.time=2;sim.tilt=.3;
  const bewegt=bild();
  assert.equal(eins.points,bewegt.points);
  assert.notDeepEqual(eins.pose,bewegt.pose);
  assert.equal(bewegt.time,2);assert.equal(bewegt.tilt,.3);

  sim.cloud.add(m(14,3));
  const zwei=bild();
  assert.notEqual(zwei.points,eins.points);
  assert.equal(zwei.points.length,2);
  assert.equal(zwei.points[0].position.x,12);
  assert.equal(zwei.points[0].count,2);
  assert.equal(zwei.points[0].views,1);
  assert.equal(zwei.points[0].returnAt,3);
  assert.equal(zwei.points[1],eins.points[1]);
  assert.deepEqual(eins.points,kopie);
  assert.throws(()=>zwei.points.pop(),TypeError);
  assert.throws(()=>{zwei.points[0].count=99;},TypeError);
  const own=sim.getEchoState();
  own.points[0].count=10;own.points.pop();
  assert.deepEqual(sim.getEchoState(),zwei);
});

test('same version in a new expedition never reuses points or echoes from an earlier seed',()=>{
  const sim=new Expedition('Fels');
  const bild=()=>sim.getEchoState({forDisplay:true});
  for(const seed of ['Spalte','Rinne']){
    sim.reset(seed);
    assert.deepEqual(bild().points,[]);
    sim.start();const pulse=sim.emit();
    assert(pulse.echoes.length>0);
    sim.step(pulse.echoes[0].returnAt/2);
    assert.deepEqual(bild().points,[]);
    sim.step(4);
    const state=bild();
    assert(state.points.length>0);
    assert(state.points.every(p=>pulse.echoes.includes(p.measurement)));
    assert.deepEqual(state.points,sim.cloud.snapshot());
    sim.paused=true;sim.step(100);
    assert.equal(bild().points,state.points);
  }
  const measurement=x=>({position:vec(x,2,3),origin:vec(),uncertainty:5,pulseId:1,returnAt:1,amplitude:.5});
  sim.reset('Erste');sim.cloud.add(measurement(3));const a=bild();
  sim.reset('Zweite');sim.cloud.add(measurement(42));const b=bild();
  assert.equal(a.version,b.version);assert.equal(a.points[0].position.x,3);assert.equal(b.points[0].position.x,42);
});
