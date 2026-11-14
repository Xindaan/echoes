// Short taps survive between animation frames. All motion is still consumed by the main clock.
export class NavigationInput {
  constructor(){this.active=new Map();this.taps=new Map();}
  down(token,control,time){
    if(!this.active.has(token))this.active.set(token,{control,time});
  }
  up(token,time){
    const held=this.active.get(token);if(!held)return;
    this.active.delete(token);
    const remaining=Math.max(0,.14-Math.max(0,time-held.time));
    if(remaining)this.taps.set(held.control,Math.max(remaining,this.taps.get(held.control)||0));
  }
  tap(control){this.taps.set(control,.14);}
  clear(){this.active.clear();this.taps.clear();}
  sample(delta){
    const strength={forward:0,backward:0,left:0,right:0};
    for(const {control} of this.active.values())strength[control]=1;
    for(const [control,remaining] of this.taps){
      strength[control]=Math.max(strength[control],delta>0?Math.min(1,remaining/delta):0);
      if(remaining<=delta)this.taps.delete(control);else this.taps.set(control,remaining-delta);
    }
    return {move:strength.forward-strength.backward,turn:strength.right-strength.left};
  }
}
