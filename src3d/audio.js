import {EchoAudio} from '../src/audio.js';
// The existing gesture-gated synthesizer is retained. Received 3D events supply spatial bearings.
export class SpatialEchoAudio extends EchoAudio {
  returns3D(echoes,time){
    const arrived=echoes.filter(e=>e.returnAt<=time);if(!arrived.length)return;
    this.diagnostics.returned+=arrived.length;
    // Three lateral groups keep simultaneous directions audible without hundreds of voices.
    for(const side of [-1,0,1]){
      const group=arrived.filter(e=>(e.pan<-.15?-1:e.pan>.15?1:0)===side);if(!group.length)continue;
      const energy=group.reduce((sum,e)=>sum+e.amplitude,0);
      const pan=group.reduce((sum,e)=>sum+e.pan*e.amplitude,0)/energy;
      this.play(Math.min(.25,Math.sqrt(energy)*.023),pan,.78);this.diagnostics.batches++;
    }
  }
}
