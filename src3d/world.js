import {vec,sub,add,mul,normalize,seededRandom,rayBox,rayTriangle} from './math.js';

export function makeMesh(id,kind,vertices,indices,strength=1){
  return {id,kind,vertices,indices,strength,size:Math.max(1,...['x','y','z'].map(k=>Math.max(...vertices.map(v=>v[k]))-Math.min(...vertices.map(v=>v[k]))))};
}
export function boxMesh(id,centre,size,kind='rock'){
  const vertices=[];for(const z of [-1,1])for(const y of [-1,1])for(const x of [-1,1])vertices.push(vec(centre.x+x*size.x/2,centre.y+y*size.y/2,centre.z+z*size.z/2));
  return makeMesh(id,kind,vertices,[0,2,1,1,2,3,4,5,6,5,7,6,0,1,4,1,5,4,2,6,3,3,6,7,0,4,2,2,4,6,1,3,5,3,7,5]);
}
function boulder(id,centre,radii,random,kind='rock',segments=10,rings=6){
  const vertices=[],indices=[];
  for(let j=0;j<=rings;j++)for(let i=0;i<segments;i++){
    const theta=j/rings*Math.PI,phi=i/segments*Math.PI*2,sampledRadius=.91+random()*.16;
    // All duplicates at a pole must coincide, or adjacent triangles leave real acoustic holes.
    const r=j===0||j===rings?1:sampledRadius;
    vertices.push(vec(centre.x+Math.sin(theta)*Math.cos(phi)*radii.x*r,centre.y+Math.cos(theta)*radii.y*r,centre.z+Math.sin(theta)*Math.sin(phi)*radii.z*r));
  }
  for(let j=0;j<rings;j++)for(let i=0;i<segments;i++){
    const a=j*segments+i,b=j*segments+(i+1)%segments,c=a+segments,d=b+segments;
    if(j>0)indices.push(a,b,c);if(j<rings-1)indices.push(b,d,c);
  }return makeMesh(id,kind,vertices,indices,kind==='fish'?.48:.9);
}
function tunnel(cx,cy,z,rx,ry,thickness){
  const n=24,vertices=[],indices=[];
  for(const dz of [0,thickness])for(const outer of [false,true])for(let i=0;i<n;i++){
    const a=i/n*Math.PI*2,cos=Math.cos(a),sin=Math.sin(a);
    const r=outer?Math.min(1150/Math.max(1e-6,Math.abs(cos)),700/Math.max(1e-6,Math.abs(sin))):1;
    vertices.push(vec(cx+cos*(outer?r:rx),cy+sin*(outer?r:ry),z+dz));
  }
  const quad=(a,b,c,d)=>indices.push(a,b,c,b,d,c);
  for(let i=0;i<n;i++){
    const j=(i+1)%n;
    quad(i,j,n+i,n+j);quad(2*n+j,2*n+i,3*n+j,3*n+i);
    quad(i,2*n+i,j,2*n+j);quad(n+j,3*n+j,n+i,3*n+i);
  }
  return makeMesh('passage-wall','wall',vertices,indices,.95);
}
function floor(random){
  const vertices=[],indices=[],nx=18,nz=36;
  for(let z=0;z<=nz;z++)for(let x=0;x<=nx;x++){
    const px=-1100+x/nx*2200,pz=-300+z/nz*3800;
    const py=-1030+70*Math.cos(pz/360)+Math.abs(px)*.14+(random()-.5)*32;
    vertices.push(vec(px,py,pz));
  }
  for(let z=0;z<nz;z++)for(let x=0;x<nx;x++){const a=z*(nx+1)+x,b=a+1,c=a+nx+1,d=c+1;indices.push(a,c,b,b,c,d);}
  return makeMesh('seafloor','floor',vertices,indices,.8);
}

export function createWorld3D(seed='NAUTILUS-07'){
  const random=seededRandom(seed),jitter=n=>(random()-.5)*n;
  const gate={x:150+jitter(100),y:-540+jitter(70),z:1430,rx:175,ry:195,thickness:180};
  const objects=[floor(random),tunnel(gate.x,gate.y,gate.z,gate.rx,gate.ry,gate.thickness)];
  // Rock columns form a navigable canyon and are themselves acoustic geometry.
  for(let side of [-1,1])for(let i=0;i<7;i++){
    objects.push(boulder(`cliff-${side}-${i}`,vec(side*(870+jitter(110)),-610+jitter(160),-50+i*490),vec(280,550,370),random));
  }
  objects.push(boulder('near-rock',vec(-280+jitter(80),-740,740),vec(230,280,210),random));
  objects.push(boulder('far-rock',vec(-130,-790,2330),vec(290,230,260),random));
  for(let i=0;i<20;i++)objects.push(boulder(`shoal-${i}`,vec(270+jitter(200),-380+jitter(130),640+jitter(160)),vec(12,7,23),random,'fish',6,3));
  objects.push(boulder('large-target',vec(-350,-580,2170),vec(60,35,120),random,'target',10,5));
  const world={seed:String(seed),spawn:{x:0,y:-430,z:120,yaw:0,pitch:0},gate,objects,
    bounds:{min:vec(-780,-950,20),max:vec(780,-100,3020)}};
  world.tree=buildBVH(objects);return world;
}

// One triangle acceleration structure is built directly from the displayed vertex/index lists.
export function buildBVH(objects){
  const triangles=[];
  for(const object of objects)for(let i=0;i<object.indices.length;i+=3){
    const a=object.vertices[object.indices[i]],b=object.vertices[object.indices[i+1]],c=object.vertices[object.indices[i+2]];
    triangles.push({a,b,c,object,centre:mul(add(add(a,b),c),1/3)});
  }
  const build=items=>{
    const min=vec(Infinity,Infinity,Infinity),max=vec(-Infinity,-Infinity,-Infinity);
    for(const t of items)for(const p of [t.a,t.b,t.c])for(const k of ['x','y','z']){min[k]=Math.min(min[k],p[k]);max[k]=Math.max(max[k],p[k]);}
    if(items.length<=10)return {min,max,triangles:items};
    const ext=sub(max,min),axis=ext.x>ext.y&&ext.x>ext.z?'x':ext.y>ext.z?'y':'z';
    items.sort((a,b)=>a.centre[axis]-b.centre[axis]);const mid=items.length>>1;
    return {min,max,left:build(items.slice(0,mid)),right:build(items.slice(mid))};
  };
  return triangles.length?build(triangles):null;
}
export function castRay3D(world,origin,direction,maxRange=2700){
  const dir=normalize(direction);let result=null,limit=maxRange;
  function visit(node){
    if(!node||!rayBox(origin,dir,node.min,node.max,limit))return;
    if(node.triangles){for(const t of node.triangles){const distance=rayTriangle(origin,dir,t.a,t.b,t.c);if(distance!==null&&distance<=limit){limit=distance;result={distance,position:add(origin,mul(dir,distance)),object:t.object};}}}
    else {visit(node.left);visit(node.right);}
  }
  visit(world.tree);return result;
}
export function safeMove(world,from,to,radius=12){
  for(const k of ['x','y','z'])if(to[k]<world.bounds.min[k]||to[k]>world.bounds.max[k])return false;
  const delta=sub(to,from),distance=Math.hypot(delta.x,delta.y,delta.z);
  if(!distance)return true;const dir=normalize(delta);
  // Swept centre and six body offsets prevent tunnelling through thin terrain.
  for(const offset of [vec(),vec(radius,0,0),vec(-radius,0,0),vec(0,radius,0),vec(0,-radius,0),vec(0,0,radius),vec(0,0,-radius)]){
    if(castRay3D(world,add(from,offset),dir,distance+2))return false;
  }return true;
}
export function insidePassage(world,point,margin=15){
  const g=world.gate;
  return ((point.x-g.x)/(g.rx-margin))**2+((point.y-g.y)/(g.ry-margin))**2<1;
}
