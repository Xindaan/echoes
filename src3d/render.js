import * as THREE from '../vendor/three.module.min.js';
import {SOUND_SPEED,MAX_RANGE} from './model.js';

const toVector=p=>new THREE.Vector3(p.x,p.y,p.z);
const colorMint=new THREE.Color('#bcefd7');

function geometryFromMesh(object){
  const geometry=new THREE.BufferGeometry();
  geometry.setAttribute('position',new THREE.Float32BufferAttribute(object.vertices.flatMap(p=>[p.x,p.y,p.z]),3));
  geometry.setIndex(object.indices);geometry.computeVertexNormals();return geometry;
}
function whale(){
  const group=new THREE.Group(),vertices=[],indices=[];
  // Broad, blunt forehead, narrowing peduncle, and horizontal flukes: a stylized sperm whale.
  const sections=[[-48,2,2],[-36,5,4],[-23,10,8],[-8,14,12],[12,16,15],[31,16,15],[40,13,12],[43,8,8]];
  const n=16;
  sections.forEach(([z,rx,ry])=>{for(let i=0;i<n;i++){const a=i/n*Math.PI*2;vertices.push(Math.cos(a)*rx,Math.sin(a)*ry,z);}});
  for(let j=0;j<sections.length-1;j++)for(let i=0;i<n;i++){const a=j*n+i,b=j*n+(i+1)%n,c=a+n,d=b+n;indices.push(a,b,c,b,d,c);}
  for(let i=1;i<n-1;i++){indices.push(0,i+1,i);const k=(sections.length-1)*n;indices.push(k,k+i,k+i+1);}
  const bodyGeometry=new THREE.BufferGeometry();bodyGeometry.setAttribute('position',new THREE.Float32BufferAttribute(vertices,3));bodyGeometry.setIndex(indices);bodyGeometry.computeVertexNormals();
  const skin=new THREE.MeshStandardMaterial({color:'#719393',roughness:.76,metalness:.05,emissive:'#163e3b',emissiveIntensity:.18});
  group.add(new THREE.Mesh(bodyGeometry,skin));
  function fin(coords){const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(coords.flat(),3));g.setIndex([0,1,2,0,2,3]);g.computeVertexNormals();return new THREE.Mesh(g,new THREE.MeshStandardMaterial({color:'#6c908b',side:THREE.DoubleSide,roughness:.8}));}
  group.add(fin([[-2,0,-44],[-33,2,-53],[-21,-1,-63],[0,0,-54]]));
  group.add(fin([[2,0,-44],[33,2,-53],[21,-1,-63],[0,0,-54]]));
  group.add(fin([[-12,-5,9],[-30,-13,-4],[-21,-12,-12],[-9,-8,-3]]));
  group.add(fin([[12,-5,9],[30,-13,-4],[21,-12,-12],[9,-8,-3]]));
  group.add(fin([[0,9,-12],[-2,14,-20],[0,8,-27],[2,9,-19]]));
  for(const x of [-14.4,14.4]){const eye=new THREE.Mesh(new THREE.SphereGeometry(1.2,8,6),new THREE.MeshBasicMaterial({color:'#d5ecd7'}));eye.position.set(x,-1,31);group.add(eye);}
  return group;
}
const pointVertex=`
  attribute float aSigma;
  attribute float aStrength;
  attribute float aViews;
  attribute float aTime;
  uniform float uTime;
  uniform float uScale;
  varying float vStrength;
  varying float vViews;
  varying float vFresh;
  void main(){
    vec4 p=modelViewMatrix*vec4(position,1.0);
    gl_Position=projectionMatrix*p;
    gl_PointSize=clamp((4.0+aSigma*1.6)*uScale/max(1.0,-p.z),2.5,72.0);
    vStrength=aStrength;vViews=aViews;vFresh=max(0.0,1.0-(uTime-aTime)/1.3);
  }`;
const pointFragment=`
  varying float vStrength;
  varying float vViews;
  varying float vFresh;
  void main(){
    float r=length(gl_PointCoord-vec2(0.5))*2.0;
    if(r>1.0)discard;
    float core=exp(-r*r*(vViews>1.0?12.0:5.0));
    float halo=pow(1.0-r,2.0)*0.25;
    float alpha=(core+halo)*(0.29+sqrt(vStrength)*0.60)+vFresh*pow(1.0-r,3.0)*0.25;
    vec3 color=mix(vec3(0.24,0.65,0.58),vec3(0.70,0.97,0.79),sqrt(vStrength));
    color=mix(color,vec3(0.93,1.0,0.84),vFresh*0.5);
    gl_FragColor=vec4(color,alpha);
  }`;

export class ExpeditionRenderer {
  constructor(canvas,world){
    this.canvas=canvas;this.renderer=new THREE.WebGLRenderer({canvas,antialias:true,alpha:true,powerPreference:'high-performance'});
    this.renderer.setPixelRatio(Math.min(devicePixelRatio||1,1.7));this.renderer.outputColorSpace=THREE.SRGBColorSpace;
    this.renderer.toneMapping=THREE.ACESFilmicToneMapping;this.renderer.toneMappingExposure=1.2;
    this.worldScene=new THREE.Scene();this.echoScene=new THREE.Scene();
    this.worldScene.background=new THREE.Color('#102d3a');this.worldScene.fog=new THREE.FogExp2('#102d3a',.00059);
    this.echoScene.background=new THREE.Color('#06191d');
    this.camera=new THREE.PerspectiveCamera(57,1,2,7000);this.worldCamera=this.camera.clone();
    for(const scene of [this.worldScene,this.echoScene]){
      scene.add(new THREE.HemisphereLight('#c5eddd','#08282e',2));
      const light=new THREE.DirectionalLight('#d0eddf',2.3);light.position.set(-500,400,-300);scene.add(light);
    }
    this.whaleWorld=whale();this.whaleEcho=whale();this.worldScene.add(this.whaleWorld);this.echoScene.add(this.whaleEcho);
    this.geometryGroup=new THREE.Group();this.worldScene.add(this.geometryGroup);
    this.pointsGeometry=new THREE.BufferGeometry();
    this.pointMaterial=new THREE.ShaderMaterial({vertexShader:pointVertex,fragmentShader:pointFragment,
      uniforms:{uTime:{value:0},uScale:{value:600}},transparent:true,depthWrite:false,blending:THREE.AdditiveBlending});
    this.points=new THREE.Points(this.pointsGeometry,this.pointMaterial);this.points.frustumCulled=false;this.echoScene.add(this.points);
    this.pulseEcho=new THREE.Group();this.pulseWorld=new THREE.Group();this.echoScene.add(this.pulseEcho);this.worldScene.add(this.pulseWorld);
    this.selection=new THREE.Group();this.echoScene.add(this.selection);
    this.cameraReady=false;this.version=-1;this.lastPoints=[];this.mode='echo';this.selected=null;
    this.loadWorld(world);
  }
  disposeGroup(group){
    group.traverse(object=>{object.geometry?.dispose();if(object.material){for(const m of Array.isArray(object.material)?object.material:[object.material])m.dispose();}});group.clear();
  }
  loadWorld(world){
    this.disposeGroup(this.geometryGroup);
    for(const object of world.objects){
      const palette={floor:'#234751',wall:'#41606a',rock:'#31535e',fish:'#b7d7c3',target:'#aaad91'};
      const mesh=new THREE.Mesh(geometryFromMesh(object),new THREE.MeshStandardMaterial({color:palette[object.kind]||'#37525c',
        roughness:.95,flatShading:true,side:THREE.DoubleSide,emissive:object.kind==='fish'?'#1c5449':'#000000',emissiveIntensity:.4}));
      this.geometryGroup.add(mesh);
      if(object.kind==='wall'){
        const edges=new THREE.LineSegments(new THREE.EdgesGeometry(mesh.geometry,30),new THREE.LineBasicMaterial({color:'#8cafac',transparent:true,opacity:.10}));this.geometryGroup.add(edges);
      }
    }
    this.version=-1;this.cameraReady=false;this.selected=null;this.disposeGroup(this.selection);
  }
  updateCloud(state){
    if(this.version===state.version)return;
    this.version=state.version;this.lastPoints=state.points;
    const positions=[],sigma=[],strength=[],views=[],times=[];
    for(const point of state.points){positions.push(point.position.x,point.position.y,point.position.z);sigma.push(point.uncertainty);strength.push(point.amplitude);views.push(point.views);times.push(point.returnAt);}
    this.pointsGeometry.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));
    for(const [name,values] of [['aSigma',sigma],['aStrength',strength],['aViews',views],['aTime',times]])this.pointsGeometry.setAttribute(name,new THREE.Float32BufferAttribute(values,1));
    this.pointsGeometry.computeBoundingSphere();
  }
  setSelected(point){
    this.selected=point;this.disposeGroup(this.selection);if(!point)return;
    const centre=toVector(point.position),size=Math.max(7,point.uncertainty);
    const ring=new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.OctahedronGeometry(size)),new THREE.LineBasicMaterial({color:'#e5c389',transparent:true,opacity:.85}));ring.position.copy(centre);this.selection.add(ring);
    const line=new THREE.Line(new THREE.BufferGeometry().setFromPoints([toVector(point.measurement.origin),centre]),new THREE.LineDashedMaterial({color:'#d2b57e',dashSize:8,gapSize:8,transparent:true,opacity:.42}));line.computeLineDistances();this.selection.add(line);
  }
  updatePulses(state){
    // Only emission parameters are available here. These arcs are labelled reference wavefronts.
    for(const group of [this.pulseEcho,this.pulseWorld]){
      const alive=new Set(state.pulses.map(p=>p.id));
      for(const child of [...group.children])if(!alive.has(child.userData.id)){child.geometry.dispose();child.material.dispose();group.remove(child);}
      for(const pulse of state.pulses){
        let ring=group.children.find(c=>c.userData.id===pulse.id);
        if(!ring){
          const positions=[];for(let i=0;i<=100;i++){const a=i/100*Math.PI*2;positions.push(new THREE.Vector3(Math.sin(pulse.aperture/2)*Math.cos(a),Math.sin(pulse.aperture/2)*Math.sin(a),Math.cos(pulse.aperture/2)));}
          ring=new THREE.Line(new THREE.BufferGeometry().setFromPoints(positions),new THREE.LineBasicMaterial({color:'#d9ba80',transparent:true,opacity:.4,depthTest:false}));
          ring.position.copy(toVector(pulse.origin));ring.quaternion.setFromUnitVectors(new THREE.Vector3(0,0,1),toVector(pulse.direction));ring.userData.id=pulse.id;group.add(ring);
        }
        const age=state.time-pulse.emittedAt,radius=age*SOUND_SPEED;ring.visible=radius<MAX_RANGE;
        ring.scale.setScalar(radius);ring.material.opacity=Math.max(0,.4-age*.17);
      }
    }
  }
  render(state,dt,mode='echo'){
    const rect=this.canvas.getBoundingClientRect();if(rect.width<1||rect.height<1)return;
    if(this.width!==rect.width||this.height!==rect.height){this.width=rect.width;this.height=rect.height;this.renderer.setSize(rect.width,rect.height,false);}
    this.mode=mode;this.updateCloud(state);this.updatePulses(state);this.pointMaterial.uniforms.uTime.value=state.time;
    const ratio=mode==='compare'?this.width/2/this.height:this.width/this.height;
    const framing=Math.max(1,.6/ratio);
    const pose=state.pose,position=toVector(pose),rotation=new THREE.Quaternion().setFromEuler(new THREE.Euler(-pose.pitch,pose.yaw,0,'YXZ'));
    for(const whale of [this.whaleEcho,this.whaleWorld]){whale.position.copy(position);whale.quaternion.copy(rotation);}
    const offset=new THREE.Vector3(ratio<.9?-15:-60,70*Math.sqrt(framing),-205*framing).applyQuaternion(rotation),look=new THREE.Vector3(0,3,210).applyQuaternion(rotation).add(position);
    const desired=position.clone().add(offset);
    if(!this.cameraReady){this.camera.position.copy(desired);this.cameraReady=true;}
    else this.camera.position.lerp(desired,1-Math.exp(-dt*7));
    this.camera.up.set(0,1,0);this.camera.lookAt(look);
    this.camera.aspect=ratio;this.camera.updateProjectionMatrix();this.worldCamera.copy(this.camera);
    this.pointMaterial.uniforms.uScale.value=this.height*this.renderer.getPixelRatio()/2/Math.tan(57*Math.PI/360);
    this.renderer.setScissorTest(true);
    if(mode==='compare'){
      this.renderer.setViewport(0,0,this.width/2,this.height);this.renderer.setScissor(0,0,this.width/2,this.height);this.renderer.render(this.worldScene,this.worldCamera);
      this.renderer.setViewport(this.width/2,0,this.width/2,this.height);this.renderer.setScissor(this.width/2,0,this.width/2,this.height);this.renderer.render(this.echoScene,this.camera);
    }else {this.renderer.setViewport(0,0,this.width,this.height);this.renderer.setScissor(0,0,this.width,this.height);this.renderer.render(this.echoScene,this.camera);}
    this.renderer.setScissorTest(false);
  }
  pick(clientX,clientY){
    const bounds=this.canvas.getBoundingClientRect(),offset=this.mode==='compare'?bounds.width/2:0;
    if(clientX-bounds.left<offset)return null;
    const width=bounds.width-offset,px=clientX-bounds.left-offset,py=clientY-bounds.top;
    let nearest=null,best=16;
    for(const point of this.lastPoints){
      const p=toVector(point.position).project(this.camera);if(p.z<-1||p.z>1)continue;
      const d=Math.hypot((p.x+1)*width/2-px,(1-p.y)*bounds.height/2-py);
      if(d<best){best=d;nearest=point;}
    }return nearest;
  }
}

export function renderMiniMap(canvas,state,path){
  const c=canvas.getContext('2d'),w=canvas.clientWidth,h=canvas.clientHeight,dpr=Math.min(devicePixelRatio||1,2);
  if(canvas.width!==w*dpr||canvas.height!==h*dpr){canvas.width=w*dpr;canvas.height=h*dpr;}c.setTransform(dpr,0,0,dpr,0,0);c.clearRect(0,0,w,h);
  const scale=Math.min((w-20)/1900,(h-20)/3400),cx=w/2,cy=h-12;
  const point=p=>({x:cx+p.x*scale,y:cy-p.z*scale});
  c.strokeStyle='#81b5a51e';c.lineWidth=.5;
  for(const z of [500,1000,1500,2000,2500,3000]){const y=cy-z*scale;c.beginPath();c.moveTo(12,y);c.lineTo(w-12,y);c.stroke();}
  c.strokeStyle='#85b8a248';c.beginPath();path.forEach((p,i)=>{const v=point(p);i?c.lineTo(v.x,v.y):c.moveTo(v.x,v.y);});c.stroke();
  for(const cell of state.points){const p=point(cell.position);c.fillStyle=cell.views>1?'#c6ebcfb0':'#76b9a783';c.fillRect(p.x,p.y,1.5,1.5);}
  const p=point(state.pose);c.save();c.translate(p.x,p.y);c.rotate(state.pose.yaw);c.beginPath();c.moveTo(0,-5);c.lineTo(3,4);c.lineTo(0,2);c.lineTo(-3,4);c.closePath();c.fillStyle='#e1eada';c.fill();c.restore();
}
