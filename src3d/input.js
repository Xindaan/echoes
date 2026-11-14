export class DiveInput {
  constructor(){this.active=new Map();this.taps=new Map();}
  down(token,control,time){if(!this.active.has(token))this.active.set(token,{control,time});}
  up(token,time){const item=this.active.get(token);if(!item)return;this.active.delete(token);const remaining=Math.max(0,.2-(time-item.time));if(remaining)this.taps.set(item.control,Math.max(remaining,this.taps.get(item.control)||0));}
  tap(control){this.taps.set(control,.2);}
  clear(){this.active.clear();this.taps.clear();}
  sample(delta){
    const values={forward:0,backward:0,left:0,right:0,up:0,down:0};
    for(const item of this.active.values())values[item.control]=1;
    for(const [control,remaining] of this.taps){values[control]=Math.max(values[control],delta?Math.min(1,remaining/delta):0);if(remaining<=delta)this.taps.delete(control);else this.taps.set(control,remaining-delta);}
    return {move:values.forward-values.backward,turn:values.right-values.left,rise:values.up-values.down};
  }
}
