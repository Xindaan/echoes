import test from 'node:test';
import assert from 'node:assert/strict';
import {NavigationInput} from '../src/input.js';
import {EchoSimulation} from '../src/model.js';

test('short pointer/keyboard tap between animation frames still moves, without advancing an extra clock',()=>{
  const input=new NavigationInput(),sim=new EchoSimulation();sim.timeScale=1;
  input.down('pointer','forward',0);input.up('pointer',.001);
  for(let i=0;i<20;i++)sim.advance(.01,input.sample(.01));
  assert.ok(sim.pose.x>500);
  assert.ok(Math.abs(sim.time-.2)<1e-9);
  assert.deepEqual(input.sample(.01),{move:0,turn:0});
});
test('held control, opposite controls, and release do not leave stuck navigation',()=>{
  const input=new NavigationInput();input.down('w','forward',0);input.down('s','backward',0);
  assert.equal(input.sample(.1).move,0);input.up('s',1);
  assert.equal(input.sample(.1).move,1);input.up('w',1);
  assert.equal(input.sample(.1).move,0);
  input.tap('right');assert.ok(input.sample(.05).turn>0);input.clear();
  assert.deepEqual(input.sample(.05),{move:0,turn:0});
});
