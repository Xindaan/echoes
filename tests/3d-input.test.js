import test from 'node:test';
import assert from 'node:assert/strict';
import {DiveInput} from '../src3d/input.js';
test('3D short taps remain effective on every axis and clear on pause',()=>{
  const input=new DiveInput();input.down('q','up',1);input.up('q',1.02);
  assert.equal(input.sample(.02).rise,1);input.clear();assert.deepEqual(input.sample(.02),{move:0,turn:0,rise:0});
  input.tap('forward');input.tap('right');input.tap('down');assert.deepEqual(input.sample(.05),{move:1,turn:1,rise:-1});
  input.sample(.2);assert.deepEqual(input.sample(.02),{move:0,turn:0,rise:0});
});
test('3D held and opposed controls release independently',()=>{
  const input=new DiveInput();input.down('w','forward',0);input.down('s','backward',0);input.down('q','up',0);
  assert.deepEqual(input.sample(.1),{move:0,turn:0,rise:1});input.up('s',1);assert.equal(input.sample(.1).move,1);
  input.up('w',2);input.up('q',2);assert.deepEqual(input.sample(.1),{move:0,turn:0,rise:0});
});
