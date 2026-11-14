import test from 'node:test';
import assert from 'node:assert/strict';
import { SOUND_SPEED, DEG, polygon, createWorld, createPulse, EchoSimulation, echoAmplitude,
  castRay, isNavigable, pointInPolygon, wrapAngle } from '../src/model.js';

const rectangle = (id, x, y, w = 20, h = 20) => polygon(id, 'rock', [
  {x,y}, {x:x+w,y}, {x:x+w,y:y+h}, {x,y:y+h}]);
const scene = objects => ({ objects, width: 3200, height: 1800 });
const pose = { x: 0, y: 0, angle: 0 };
const almost = (a, b, tolerance = 1e-7) => assert.ok(Math.abs(a - b) < tolerance, `${a} != ${b}`);

test('1 — outside the cone: no geometric hits and no echoes', () => {
  const world = scene([rectangle('outside', 600, 800)]);
  assert.equal(createPulse(world, pose, { aperture: 30 * DEG }).echoes.length, 0);
});
test('2 — doubling range doubles two-way travel time', () => {
  const near = castRay(scene([rectangle('near', 500, -10)]), pose, 0);
  const far = castRay(scene([rectangle('far', 1000, -10)]), pose, 0);
  almost(2 * far.distance / SOUND_SPEED, 2 * (2 * near.distance / SOUND_SPEED));
  almost(2 * near.distance / SOUND_SPEED, 2 / 3);
});
test('3 — independent viewpoints reconstruct previously hidden faces', () => {
  const world = scene([rectangle('box', 900, 600, 240, 240)]);
  const left = createPulse(world, {x:400,y:720,angle:0}, {aperture:40*DEG}).echoes;
  const right = createPulse(world, {x:1640,y:720,angle:Math.PI}, {aperture:40*DEG}).echoes;
  const upper = createPulse(world, {x:1020,y:100,angle:Math.PI/2}, {aperture:40*DEG}).echoes;
  assert.ok(left.length > 10 && right.length > 10 && upper.length > 10);
  assert.ok(left.every(e => Math.abs(e.x - 900) < 1e-6));
  const reference = [...Array(21)].flatMap((_, i) => [
    {x:900,y:600+i*12}, {x:1140,y:600+i*12}, {x:900+i*12,y:600}]);
  const error = points => reference.reduce((s, p) => s + Math.min(...points.map(q => Math.hypot(p.x-q.x,p.y-q.y))), 0) / reference.length;
  assert.ok(error([...left, ...right, ...upper]) < error(left) * .15);
  const sim = new EchoSimulation(); sim.world = world; sim.timeScale = 1;
  let initialCellCount = 0;
  for (const p of [{x:400,y:720,angle:0}, {x:1640,y:720,angle:Math.PI}, {x:1020,y:100,angle:Math.PI/2}]) {
    sim.pose = p; sim.emit(); sim.advance(4);
    if (!initialCellCount) initialCellCount = sim.cells.size;
  }
  assert.ok(sim.cells.size > initialCellCount * 2);
});
test('4 — near return appears first; even impact itself reveals nothing on the map', () => {
  const sim = new EchoSimulation(); sim.timeScale = 1;
  sim.world = scene([rectangle('near', 400, -15, 15, 30), rectangle('far', 900, 200, 50, 100)]);
  sim.pose = {...pose}; sim.aperture = 60 * DEG;
  const pulse = sim.emit();
  assert.ok(pulse.echoes.some(e => e.distance > 900));
  sim.advance(.3); // close target has been hit (0.267s); none has returned (0.533s).
  assert.equal(sim.measurements.length, 0);
  assert.equal(sim.getMapState().cells.length, 0);
  sim.advance(.3);
  assert.ok(sim.measurements.length > 0);
  assert.ok(sim.measurements.every(e => e.distance < 500));
  sim.advance(1);
  assert.ok(sim.measurements.some(e => e.distance > 900));
  assert.ok(sim.measurements.every(e => e.returnAt <= sim.time));
});
test('5 — map projection contains neither world geometry nor unreturned hit information', () => {
  const sim = new EchoSimulation(); sim.emit();
  const view = sim.getMapState();
  assert.equal(view.cells.length, 0);
  assert.equal('objects' in view, false);
  assert.ok(view.pulses.every(p => !('echoes' in p)));
  assert.ok(!JSON.stringify(view).includes('rock'));
});
test('6 — reset and equal seeds reproduce byte-identical geometry and acquisition', () => {
  const sim = new EchoSimulation('echo-42');
  const world = JSON.stringify(sim.world);
  const first = JSON.stringify(sim.emit());
  sim.advance(5, {move:1,turn:1}); sim.reset();
  assert.equal(JSON.stringify(sim.world), world);
  assert.equal(JSON.stringify(sim.emit()), first);
  assert.equal(sim.measurements.length, 0);
  assert.equal(JSON.stringify(createWorld('echo-42')), world);
  assert.notEqual(JSON.stringify(createWorld('echo-43')), world);
});
test('first surface occludes objects behind it', () => {
  const front = rectangle('front', 400, -200, 20, 400);
  const behind = rectangle('behind', 800, -100, 20, 200);
  const a = createPulse(scene([front]), pose).echoes;
  const b = createPulse(scene([behind,front]), pose).echoes;
  assert.deepEqual(a,b);
});
test('exact time gate: no epsilon-early delivery, no duplicates', () => {
  const sim = new EchoSimulation(); sim.timeScale = 1; sim.pose = {...pose};
  sim.world = scene([rectangle('box',750,-20,50,40)]);
  sim.emit(); sim.advance(1 - 1e-9); assert.equal(sim.cells.size, 0);
  sim.advance(1e-9); assert.ok(sim.cells.size > 0);
  sim.advance(4);
  const count = sim.measurements.length;
  sim.advance(10); assert.equal(sim.measurements.length, count);
});
test('pause and slow motion share one simulation clock for motion and returns', () => {
  const sim = new EchoSimulation(); sim.pose = {...pose};
  sim.world = scene([rectangle('box',750,-20)]); sim.timeScale = .25;
  sim.emit(); sim.advance(2); assert.equal(sim.cells.size, 0); almost(sim.time,.5);
  sim.paused = true; const previous = {...sim.pose};
  sim.advance(20,{move:1}); almost(sim.time,.5); assert.deepEqual(sim.pose,previous);
  assert.equal(sim.emit(),null);
  sim.paused = false; sim.advance(2); assert.ok(sim.cells.size > 0);
});
test('range and target size affect amplitude monotonically', () => {
  assert.ok(echoAmplitude(1000,100) < echoAmplitude(500,100));
  assert.ok(echoAmplitude(500,10) < echoAmplitude(500,100));
  assert.ok(echoAmplitude(500,100,1,1,1) < echoAmplitude(500,100,1,0,1));
});
test('overlapping pulses are accumulated in return order, including within one frame', () => {
  const sim = new EchoSimulation(); sim.timeScale = 1; sim.pose = {...pose};
  sim.world = scene([rectangle('wall', 1000, -20, 30, 40)]);
  sim.emit();sim.advance(.2);sim.pose.x=500;sim.emit();sim.advance(2);
  assert.ok(sim.measurements.length > 2);
  for(let i=1;i<sim.measurements.length;i++)assert.ok(sim.measurements[i].returnAt>=sim.measurements[i-1].returnAt);
  assert.equal(sim.cells.get('125,0').pulseId,1);
  assert.ok(sim.cells.get('125,0').count>=2);
});
test('all samples lie on a rendered polygon segment and satisfy the path equation', () => {
  const world = createWorld();
  for (const angle of [0,.5,1,-.5]) {
    const pulse = createPulse(world, {...world.spawn,angle});
    for (const echo of pulse.echoes) {
      const hit = castRay(world, echo.origin, echo.angle);
      almost(echo.x,hit.x); almost(echo.y,hit.y);
      almost(echo.pathLength,echo.distance * 2);
      almost(echo.travelTime,echo.pathLength/SOUND_SPEED);
    }
  }
});
test('movement cannot tunnel into solid rock and sensing uses the recorded emission pose', () => {
  const sim = new EchoSimulation(); sim.timeScale = 1;
  sim.world = scene([rectangle('wall',700,100,80,1600)]);
  sim.pose = {x:500,y:500,angle:0};
  const pulse = sim.emit(); sim.advance(2,{move:1});
  assert.ok(sim.pose.x < 700);
  assert.equal(pulse.origin.x,500);
  assert.ok(sim.measurements.every(e => e.origin.x===500));
  assert.ok(isNavigable(sim.world,sim.pose));
});
test('seeded worlds have a navigable spawn; angle wrapping works across ±π', () => {
  for (let i=0;i<100;i++) {
    const world=createWorld(String(i)); assert.ok(isNavigable(world,world.spawn));
    assert.ok(!pointInPolygon(world.spawn,world.objects[0].points));
  }
  almost(wrapAngle(3*Math.PI),Math.PI);
});
