import test from 'node:test';
import assert from 'node:assert/strict';
import {EchoAudio} from '../src/audio.js';
import {EchoSimulation,polygon} from '../src/model.js';
import {SpatialEchoAudio} from '../src3d/audio.js';

class MockContext {
  constructor(){this.state='running';this.sampleRate=48000;this.destination={};this.sources=[];}
  createGain(){return {gain:{value:0},connect(){},disconnect(){}};}
  createStereoPanner(){return {pan:{value:0},connect(){},disconnect(){}};}
  createBuffer(channels,length){const samples=new Float32Array(length);return {getChannelData:()=>samples};}
  createBufferSource(){const s={playbackRate:{value:0},connect(){},disconnect(){},start(){this.started=true;},stop(){this.stopped=true;}};this.sources.push(s);return s;}
}
test('audio stays uninitialized until activation and uses a short bounded synthetic waveform',async()=>{
  const audio=new EchoAudio(MockContext);audio.emission();assert.equal(audio.context,null);
  await audio.activate();audio.emission();
  const data=audio.buffer.getChannelData(0);
  assert.equal(data.length,864);assert.ok(Math.max(...data.map(Math.abs))<1);
  assert.ok(data.some(sample=>Math.abs(sample)>.1));assert.ok(Math.abs(data.at(-1))<.001);
  assert.equal(audio.context.sources.length,1);
});
test('3D synthetic audio gates future events and groups only arrived bearings',async()=>{
  const audio=new SpatialEchoAudio(MockContext);
  const echoes=[{returnAt:1,amplitude:.5,pan:-.8},{returnAt:2,amplitude:.4,pan:.8}];
  audio.returns3D(echoes,.9);assert.equal(audio.context,null);assert.equal(audio.diagnostics.returned,0);
  await audio.activate();audio.returns3D(echoes,1);
  assert.equal(audio.diagnostics.returned,1);assert.equal(audio.context.sources.length,1);
  audio.silence();assert.ok(audio.context.sources.every(s=>s.stopped));
  audio.returns3D([echoes[1]],2);assert.equal(audio.context.sources.length,2);
});
test('audio gates future returns, follows pause and slow motion, and stops on mute/reset',async()=>{
  const sim=new EchoSimulation();sim.timeScale=.25;sim.pose={x:0,y:0,angle:0};
  sim.world={width:3200,height:1800,objects:[polygon('box','rock',[{x:750,y:-5},{x:770,y:-5},{x:770,y:5},{x:750,y:5}])]};
  const audio=new EchoAudio(MockContext);await audio.activate();const pulse=sim.emit();
  audio.returns(pulse.echoes,0);assert.equal(audio.context.sources.length,0);
  audio.returns(sim.advance(2),sim.time);assert.equal(audio.context.sources.length,0);
  sim.paused=true;audio.returns(sim.advance(20),sim.time);assert.equal(audio.context.sources.length,0);
  sim.paused=false;audio.returns(sim.advance(2),sim.time);assert.ok(audio.context.sources.length>0);
  audio.setEnabled(false);assert.ok(audio.context.sources.every(s=>s.stopped));
  const count=audio.context.sources.length;audio.emission();assert.equal(audio.context.sources.length,count);
  audio.silence();sim.reset();assert.equal(sim.measurements.length,0);
});
