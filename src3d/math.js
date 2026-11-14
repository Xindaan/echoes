export const DEG = Math.PI / 180;
export const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
export const vec = (x=0,y=0,z=0) => ({x,y,z});
export const add = (a,b) => vec(a.x+b.x,a.y+b.y,a.z+b.z);
export const sub = (a,b) => vec(a.x-b.x,a.y-b.y,a.z-b.z);
export const mul = (a,s) => vec(a.x*s,a.y*s,a.z*s);
export const dot = (a,b) => a.x*b.x+a.y*b.y+a.z*b.z;
export const cross = (a,b) => vec(a.y*b.z-a.z*b.y,a.z*b.x-a.x*b.z,a.x*b.y-a.y*b.x);
export const length = a => Math.hypot(a.x,a.y,a.z);
export const distance = (a,b) => length(sub(a,b));
export const normalize = a => mul(a,1/(length(a)||1));
export const lerp = (a,b,t) => add(mul(a,1-t),mul(b,t));
export const forward = (yaw,pitch=0) => vec(Math.sin(yaw)*Math.cos(pitch),Math.sin(pitch),Math.cos(yaw)*Math.cos(pitch));
export function basis(yaw,pitch=0){
  const d=forward(yaw,pitch),right=vec(Math.cos(yaw),0,-Math.sin(yaw));
  return {d,right,up:cross(d,right)};
}
export function seededRandom(seed){
  let h=2166136261;for(const char of String(seed))h=Math.imul(h^char.charCodeAt(0),16777619);
  return ()=>{h+=0x6D2B79F5;let n=Math.imul(h^h>>>15,1|h);n^=n+Math.imul(n^n>>>7,61|n);return ((n^n>>>14)>>>0)/4294967296;};
}
export function rayTriangle(origin,dir,a,b,c){
  const e1=sub(b,a),e2=sub(c,a),p=cross(dir,e2),det=dot(e1,p);
  if(Math.abs(det)<1e-9)return null;
  const inv=1/det,t=sub(origin,a),u=dot(t,p)*inv;
  if(u<0||u>1)return null;
  const q=cross(t,e1),v=dot(dir,q)*inv;
  if(v<0||u+v>1)return null;
  const r=dot(e2,q)*inv;return r>1e-6?r:null;
}
export function rayBox(origin,dir,min,max,limit=Infinity){
  let near=0,far=limit;
  for(const axis of ['x','y','z']){
    if(Math.abs(dir[axis])<1e-12){if(origin[axis]<min[axis]||origin[axis]>max[axis])return false;continue;}
    let a=(min[axis]-origin[axis])/dir[axis],b=(max[axis]-origin[axis])/dir[axis];
    if(a>b)[a,b]=[b,a];near=Math.max(near,a);far=Math.min(far,b);if(near>far)return false;
  }return far>0;
}
