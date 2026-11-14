// Audio follows deliveries from the simulation clock. No independent echo timers.
export class EchoAudio {
  constructor(Context = null) {
    this.Context = Context;
    this.enabled = true;
    this.context = null;
    this.master = null;
    this.buffer = null;
    this.active = new Set();
    this.diagnostics = { emitted: 0, returned: 0, batches: 0 };
  }
  async activate() {
    if (!this.enabled) return;
    if (!this.context) {
      const Context = this.Context || window.AudioContext || window.webkitAudioContext;
      if (!Context) throw new Error('Web Audio wird von diesem Browser nicht unterstützt.');
      this.context = new Context();
      this.master = this.context.createGain();
      this.master.gain.value = .24;
      this.master.connect(this.context.destination);
      const length = Math.ceil(this.context.sampleRate * .018);
      this.buffer = this.context.createBuffer(1,length,this.context.sampleRate);
      const samples=this.buffer.getChannelData(0);
      let noise=123456;
      for(let i=0;i<length;i++){
        const t=i/this.context.sampleRate;
        noise=(Math.imul(noise,1664525)+1013904223)>>>0;
        const envelope=Math.min(1,t/.0008)*Math.exp(-t*420);
        samples[i]=(Math.sin(TAU*1900*t)*.7+(noise/4294967296*2-1)*.3)*envelope;
      }
    }
    if(this.context.state==='suspended')await this.context.resume();
  }
  play(gain, pan = 0, rate = 1) {
    if(!this.enabled || !this.context || this.context.state!=='running')return;
    const source=this.context.createBufferSource(),volume=this.context.createGain();
    source.buffer=this.buffer;source.playbackRate.value=rate;volume.gain.value=gain;
    source.connect(volume);
    let panner=null;
    if(this.context.createStereoPanner){
      panner=this.context.createStereoPanner();panner.pan.value=pan;volume.connect(panner);panner.connect(this.master);
    }else volume.connect(this.master);
    this.active.add(source);source.onended=()=>{this.active.delete(source);source.disconnect();volume.disconnect();panner?.disconnect();};
    source.start();
  }
  emission() {this.diagnostics.emitted++;this.play(.58,0,1);}
  returns(echoes, modelTime) {
    // The guard is deliberately repeated at the audio boundary: never sound future echoes.
    const arrived=echoes.filter(e=>e.returnAt<=modelTime);
    if(!arrived.length)return;
    this.diagnostics.returned+=arrived.length;
    const energy=arrived.reduce((sum,e)=>sum+e.amplitude,0);
    const direction=arrived.reduce((sum,e)=>sum+Math.sin(e.relativeAngle)*e.amplitude,0)/Math.max(energy,1e-9);
    this.diagnostics.batches++;
    this.play(Math.min(.36,Math.sqrt(energy)*.075),direction*.6,.8);
  }
  silence() {
    for(const source of this.active){try{source.stop();}catch{/* Already ended. */}}
    this.active.clear();
  }
  setEnabled(value){this.enabled=value;if(!value)this.silence();}
}
const TAU=Math.PI*2;
