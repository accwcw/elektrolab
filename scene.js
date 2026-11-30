import * as T from './vendor/three.module.js';
import {OrbitControls} from './vendor/OrbitControls.js';

const colors={L:0x926047,N:0x4d89bc,PE:0x8d9c43,copper:0xb57746,ink:0x344d41,white:0xf8f9f2,green:0x4c7660,amber:0xe8b96c};
export class Laboratory{
 constructor(canvas,labels,onPick){
  this.canvas=canvas;this.labels=labels;this.onPick=onPick;this.objects=[];this.tags=[];this.lights=[];this.rotors=[];this.flows=[];this.moving=[];this.clickables=[];this.animations=true;this.labelVisible=true;
  this.renderer=new T.WebGLRenderer({canvas,antialias:true,alpha:false});this.renderer.setPixelRatio(Math.min(devicePixelRatio,2));this.renderer.shadowMap.enabled=true;this.renderer.shadowMap.type=T.PCFSoftShadowMap;this.renderer.setClearColor(0xeaf0e9);this.renderer.outputColorSpace=T.SRGBColorSpace;this.renderer.toneMapping=T.ACESFilmicToneMapping;this.renderer.toneMappingExposure=.9;
  this.scene=new T.Scene();this.camera=new T.PerspectiveCamera(35,1,.1,100);this.camera.position.set(8,10,11);
  this.controls=new OrbitControls(this.camera,canvas);this.controls.enableDamping=true;this.controls.dampingFactor=.08;this.controls.minDistance=7;this.controls.maxDistance=24;this.controls.maxPolarAngle=Math.PI/2.15;this.controls.target.set(0,.4,0);this.controls.enablePan=true;
  this.scene.add(new T.HemisphereLight(0xffffff,0x8b9b7d,1.7));const sun=new T.DirectionalLight(0xfff9e8,2.2);sun.position.set(-5,12,7);sun.castShadow=true;sun.shadow.mapSize.set(2048,2048);Object.assign(sun.shadow.camera,{left:-9,right:9,top:9,bottom:-9,near:1,far:40});sun.shadow.bias=-.001;sun.shadow.normalBias=.03;sun.shadow.radius=3;this.scene.add(sun);
  const fill=new T.DirectionalLight(0xe9f3ff,.8);fill.position.set(7,4,-7);this.scene.add(fill);
  const floor=new T.Mesh(new T.PlaneGeometry(200,200),new T.MeshStandardMaterial({color:0xeaf0e9,roughness:1}));floor.rotation.x=-Math.PI/2;floor.position.y=-.16;floor.receiveShadow=true;this.scene.add(floor);
  this.root=new T.Group();this.scene.add(this.root);this.ray=new T.Raycaster();this.pointer=new T.Vector2();let down;
  canvas.addEventListener('pointerdown',e=>{down=[e.clientX,e.clientY]});canvas.addEventListener('pointerup',e=>{if(!down||Math.hypot(e.clientX-down[0],e.clientY-down[1])>5)return;const r=canvas.getBoundingClientRect();this.pointer.set((e.clientX-r.left)/r.width*2-1,-(e.clientY-r.top)/r.height*2+1);this.ray.setFromCamera(this.pointer,this.camera);const hits=this.ray.intersectObjects(this.clickables,true);if(hits.length){let o=hits[0].object;while(o&&!o.userData.part)o=o.parent;if(o)this.onPick(o.userData.part);}});
  this.resizeObserver=new ResizeObserver(()=>this.resize());this.resizeObserver.observe(canvas.parentElement);this.resize();
 }
 resize(){const r=this.canvas.parentElement.getBoundingClientRect();this.renderer.setSize(r.width,r.height,false);this.camera.aspect=r.width/r.height;this.camera.updateProjectionMatrix();}
 mat(color,metalness=0,roughness=.65){return new T.MeshStandardMaterial({color,metalness,roughness});}
 mesh(geometry,material,x=0,y=0,z=0,parent=this.root){const m=new T.Mesh(geometry,material);m.position.set(x,y,z);m.castShadow=true;m.receiveShadow=true;parent.add(m);return m;}
 box(w,h,d,x,y,z,color=colors.white,parent=this.root){return this.mesh(new T.BoxGeometry(w,h,d),this.mat(color),x,y,z,parent);}
 cyl(r,h,x,y,z,color,parent=this.root){return this.mesh(new T.CylinderGeometry(r,r,h,40),this.mat(color,.15,.45),x,y,z,parent);}
 sphere(r,x,y,z,color,parent=this.root){return this.mesh(new T.SphereGeometry(r,24,20),this.mat(color),x,y,z,parent);}
 wire(points,color=colors.L,r=.032,flow=false){const path=new T.CatmullRomCurve3(points.map(p=>new T.Vector3(...p)),false,'catmullrom',.1);const material=this.mat(color,.05,.5);if(color===colors.PE){const c=document.createElement('canvas');c.width=64;c.height=16;const ctx=c.getContext('2d');ctx.fillStyle='#4b9052';ctx.fillRect(0,0,64,16);ctx.fillStyle='#e4cd59';ctx.fillRect(0,0,64,8);material.color.set(0xffffff);material.map=new T.CanvasTexture(c);material.map.colorSpace=T.SRGBColorSpace;}const m=this.mesh(new T.TubeGeometry(path,48,r,8,false),material);if(flow){const dots=[];for(let i=0;i<5;i++)dots.push(this.sphere(.048,0,0,0,0xe9d89b));this.flows.push({path,dots,mesh:m});}return m;}
 tag(text,x,y,z){const el=document.createElement('span');el.className='scene-label';el.textContent=text;this.labels.appendChild(el);this.tags.push({el,p:new T.Vector3(x,y,z)});}
 text(text,x,y,z,w=1,h=.3,rot=-Math.PI/2,color='#415346',parent=this.root){const c=document.createElement('canvas');c.width=512;c.height=128;const ctx=c.getContext('2d');ctx.fillStyle=color;ctx.font='600 49px Arial';ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillText(text,256,66);const texture=new T.CanvasTexture(c);texture.colorSpace=T.SRGBColorSpace;const m=new T.Mesh(new T.PlaneGeometry(w,h),new T.MeshBasicMaterial({map:texture,transparent:true,depthWrite:false}));m.position.set(x,y,z);m.rotation.x=rot;parent.add(m);return m;}
 pick(group,part){group.userData.part=part;this.clickables.push(group);}
 screw(x,y,z,parent=this.root){this.cyl(.047,.027,x,y,z,0x9da69d,parent);this.box(.065,.01,.009,x,y+.018,z,0x505b51,parent);}
 base(){this.box(9,.16,5.7,0,-.03,0,0xd9e2d1);this.box(8.93,.025,5.63,0,.065,0,0xf2f4e9);for(const x of [-4.2,4.2])for(const z of [-2.55,2.55])this.screw(x,.09,z);}
 device(x,z,title,rating,kind='breaker',index=0,width=.6){const g=new T.Group();g.position.set(x,.12,z);this.root.add(g);this.box(width,1.15,.85,0,.575,0,0xf7f7ef,g);this.box(width*.93,.07,.91,0,.09,0,0xc7cec1,g);this.box(width*.94,.08,.91,0,1.05,0,0xe2e5db,g);this.text(title,0,1.16,-.12,width*.88,.15,-Math.PI/2,'#4c6256',g);this.text(rating,0,.8,.433,width*.85,.15,0,'#2d493c',g);const lever=this.box(width*.6,.23,.19,0,.51,.51,kind==='main'?0x387762:0x3d4b43,g);lever.rotation.x=-.22;this.moving.push({mesh:lever,type:'lever',kind,index});this.box(.12,.055,.02,-width*.25,.92,.435,0xc16e50,g);if(kind==='rcd'){this.cyl(.07,.035,width*.25,1.17,.2,0xe3c585,g);this.text('T',width*.25,1.194,.2,.1,.06,-Math.PI/2,'#65552d',g);}for(const zz of [-.29,.29]){this.screw(-width*.22,1.17,zz,g);this.screw(width*.22,1.17,zz,g);}this.pick(g,{name:title,action:kind==='main'?'power':kind==='rcd'?'test':kind==='branch'?'branch':'restore',index});return g;}
 bulb(x,z,index=0){const g=new T.Group();g.position.set(x,.12,z);this.root.add(g);this.cyl(.45,.13,0,.07,0,0xebece1,g);this.cyl(.23,.22,0,.24,0,0x9eaa9b,g);for(let i=0;i<4;i++)this.cyl(.24,.025,0,.18+i*.04,0,0x657260,g);const glass=new T.MeshPhysicalMaterial({color:0xf6edd0,roughness:.22,metalness:0,transmission:.12,transparent:true,opacity:.91,emissive:0xffbd4a,emissiveIntensity:0});const b=this.mesh(new T.SphereGeometry(.36,32,24),glass,0,.7,0,g);b.scale.y=1.15;this.lights.push({mesh:b,index});this.tag(index?'Druhá žárovka':'Světelný obvod',x,1.65,z);this.pick(g,{name:'Žárovka',action:index?'branch':'power',index});return g;}
 toggle(x,z,index=0,label='Vypínač'){const g=new T.Group();g.position.set(x,.15,z);this.root.add(g);this.box(.85,.13,.85,0,.1,0,0xe9ede0,g);const m=this.box(.53,.16,.59,0,.21,0,0xf7f8ee,g);m.rotation.x=.15;this.moving.push({mesh:m,type:'switch',index});this.pick(g,{name:label,action:'switch',index});this.tag(label,x,.95,z);return g;}
 socket(x,z){const g=new T.Group();g.position.set(x,.15,z);this.root.add(g);this.box(1,.16,1,0,.08,0,0xf8f8ee,g);this.cyl(.37,.06,0,.19,0,0xdfE3d6,g);for(const xx of [-.15,.15])this.cyl(.055,.012,xx,.225,.045,0x33473c,g);this.cyl(.035,.19,0,.29,-.18,0xaeb7a8,g);this.tag('Zásuvka typu E',x,1.12,z);this.pick(g,{name:'Zásuvka typu E',action:'inspect'});return g;}
 battery(x,z){const g=new T.Group();g.position.set(x,.14,z);this.root.add(g);this.box(1.2,.8,.8,0,.4,0,0x527361,g);this.box(1.24,.12,.84,0,.85,0,0x2b4538,g);this.cyl(.07,.1,-.35,.96,0,0xb66c54,g);this.cyl(.07,.1,.35,.96,0,0x718d95,g);this.text('12 V',0,.47,.409,.75,.22,0,'#eaf1df',g);this.tag('Akumulátor',x,1.6,z);return g;}
 panel(x,z,width=2){const g=new T.Group();g.position.set(x,.5,z);this.root.add(g);g.rotation.x=-.25;this.box(width,.09,1.6,0,0,0,0x596f71,g);this.box(width-.1,.025,1.5,0,.06,0,0x294957,g);for(let i=0;i<5;i++)for(let j=0;j<3;j++)this.box((width-.24)/5,.012,.45,-width/2+.15+i*(width-.12)/5,.08,-.5+j*.5,0x3a5c6d,g);this.tag('Fotovoltaický panel',x,1.5,z);return g;}
 motor(x,z,fan=false){const g=new T.Group();g.position.set(x,.15,z);this.root.add(g);this.box(1.5,.15,1.3,0,.08,0,0xc6d0c0,g);const body=this.cyl(.6,1.1,0,.8,0,0x708a7b,g);body.rotation.x=Math.PI/2;for(let i=0;i<8;i++){const a=i*Math.PI/4;this.box(.07,.8,.07,Math.sin(a)*.58,.8+Math.cos(a)*.58,0,0x526d5d,g);}const rotor=new T.Group();rotor.position.set(0,.8,.72);g.add(rotor);this.rotors.push(rotor);const hub=this.cyl(.13,.3,0,0,0,0xb9c0ac,rotor);hub.rotation.x=Math.PI/2;if(fan){for(let i=0;i<3;i++){const blade=this.box(.33,1.1,.07,0,.5,0,0xadc6ad,rotor);const pivot=new T.Group();rotor.add(pivot);pivot.add(blade);pivot.rotation.z=i*Math.PI*2/3;}}else for(let i=0;i<6;i++){const a=i*Math.PI/3;const bar=this.box(.12,.65,.12,Math.sin(a)*.3,Math.cos(a)*.3,0,0xc18a4d,rotor);bar.rotation.z=-a;}
 this.tag(fan?'Ventilátor 12 V':'Stejnosměrný motor',x,2,z);this.pick(g,{name:fan?'Ventilátor':'Motor',action:'power'});return g;}
 coil(x,z){const g=new T.Group();g.position.set(x,.18,z);this.root.add(g);this.box(1.8,.18,1,0,.1,0,0xbac8b6,g);const core=this.cyl(.25,1.9,0,.65,0,0x64776b,g);core.rotation.z=Math.PI/2;for(let i=0;i<13;i++){const ring=this.mesh(new T.TorusGeometry(.4,.055,10,32),this.mat(0xc58548,.55,.35),-.7+i*.115,.65,0,g);ring.rotation.y=Math.PI/2;}this.text('N',-1.15,.8,0,.35,.3,-Math.PI/2,'#bf6651',g);this.text('S',1.15,.8,0,.35,.3,-Math.PI/2,'#527ea1',g);this.tag('Cívka s jádrem',x,1.9,z);return g;}
 transformer(x,z){this.box(2,.15,1.4,x,.25,z,0x9aa99b);for(const xx of [-.65,.65]){this.box(.35,1.3,.9,x+xx,.9,z,0x66796c);for(let i=0;i<12;i++)this.box(.55,.045,1.05,x+xx,.35+i*.09,z,0xc48b54);}this.box(1.65,.25,.9,x,1.58,z,0x758779);this.tag('Primár 230 V',x-.7,2.2,z);this.tag('Sekundár',x+.7,2.2,z);}
 house(x,z){const g=new T.Group();g.position.set(x,.13,z);this.root.add(g);this.box(2.4,1.65,2.2,0,.825,0,0xf1efe2,g);for(const xx of [-.72,.72])this.box(.5,.55,.025,xx,.95,1.115,0x6f968f,g);this.box(.38,.85,.025,0,.425,1.12,0x7e9376,g);const roof=this.mesh(new T.ConeGeometry(1.97,1.1,4),this.mat(0x4d695d),0,2.18,0,g);roof.rotation.y=Math.PI/4;this.tag('Dům · odběr 2 kW',x,3,z);return g;}
 clear(){while(this.root.children.length){const o=this.root.children[0];this.root.remove(o);o.traverse(n=>{n.geometry?.dispose();if(n.material){for(const m of Array.isArray(n.material)?n.material:[n.material]){m.map?.dispose();m.dispose();}}});}this.labels.replaceChildren();this.tags=[];this.lights=[];this.rotors=[];this.moving=[];this.flows=[];this.clickables=[];}
 build(l){this.clear();this.lesson=l;this.base();const t=l.type;
  if(['rcd','breaker','fuse'].includes(t)){
   this.device(-3,-.1,'PŘÍVOD','230 V','main');this.box(3.3,.14,3,-.1,.19,0,0xd7e0cd);this.bulb(3,-.4);
   if(t==='rcd'){
    this.mesh(new T.TorusGeometry(.85,.17,20,60),this.mat(0x708878,.3),0,1.3,0);for(let i=0;i<9;i++){const a=i*.18;const winding=this.mesh(new T.TorusGeometry(.19,.035,8,20),this.mat(colors.copper,.5),Math.sin(a)*.85,1.3+Math.cos(a)*.85,0);winding.rotation.z=-a;winding.rotation.y=Math.PI/2;}
    this.wire([[-2.7,.3,0],[-1,.3,-1.2],[-.24,.9,-1.2],[-.24,1.1,1.3],[2.7,.3,1.3],[3,.3,-.4]],colors.L,.055,true);this.wire([[3,.3,-.4],[.25,.3,-1.4],[.25,1.1,-1.3],[.25,1.1,1.3],[-2.7,.3,1.3]],colors.N,.055,true);this.tag('Součtový transformátor',0,2.6,0);this.tag('Pracovní vodiče L a N',-.5,.8,1.7);
   }else if(t==='fuse'){
    const g=new T.Group();g.position.set(0,.9,0);this.root.add(g);const tube=this.cyl(.3,2.3,0,0,0,0xd8ded0,g);tube.rotation.z=Math.PI/2;tube.material.transparent=true;tube.material.opacity=.3;for(const x of [-1.13,1.13]){const cap=this.cyl(.32,.3,x,0,0,0xa1ae99,g);cap.rotation.z=Math.PI/2;}const filament=this.box(2,.045,.045,0,0,0,0xd09b5f,g);this.moving.push({mesh:filament,type:'filament'});this.wire([[-3,.3,0],[-2,.25,0],[-1.1,.9,0]],colors.L,.045,true);this.wire([[1.1,.9,0],[2,.25,0],[3,.3,-.4]],colors.L,.045,true);this.tag('Tavný prvek',0,1.8,0);this.tag('Kontaktní čepička',1.2,1.5,0);
   }else{
    this.coil(.65,-.6);const bimetal=this.box(.16,.12,1.6,-.9,.65,.1,0xb78c59);this.box(.16,.035,1.6,-.9,.73,.1,0x8eaaa0);this.box(1.4,.08,.15,-.35,.8,1.1,0x6c816a);this.tag('Bimetal · tepelná spoušť',-1,1.7,.5);this.tag('Elektromagnetická spoušť',.8,2,-.9);this.wire([[-3,.3,0],[-1.8,.25,0],[-.9,.6,0]],colors.L,.045,true);this.wire([[1,.3,-.6],[2,.25,-.6],[3,.3,-.4]],colors.L,.045,true);
   }
   this.wire([[3,.3,-.4],[3,.2,-1.9],[-3,.2,-1.9],[-3,.3,-.6]],colors.N,.04,true);
  }else if(t==='earth'){
   this.device(-3,-.4,'OCHRANA','30 mA','rcd',0,1);this.box(2,2,1.8,.6,1.15,0,0xc4cfc1);this.box(1.8,.35,.05,.6,1.9,.93,0xe9eee2);const door=this.cyl(.6,.1,.6,1,.97,0x7d978b);door.rotation.x=Math.PI/2;const glass=this.cyl(.44,.11,.6,1,1.03,0x466a67);glass.rotation.x=Math.PI/2;this.tag('Kovový kryt pračky',.6,2.8,0);this.wire([[-3,.3,-.4],[-3,.2,-1.7],[.6,.2,-1.7],[.6,1.4,-.9]],colors.L,.045,true);this.wire([[-2.5,.2,1.6],[.5,.2,1.6],[1.6,.6,.8]],colors.PE,.055);this.tag('PE · ochranné spojení',-.7,.9,1.6);
  }else if(['board','hunt','fault'].includes(t)){
   this.box(5.4,.18,3.7,-.85,.2,-.35,0xc7d2c0);this.box(5.1,.13,3.4,-.85,.35,-.35,0xf2f4e9);this.box(4.8,.12,.35,-.85,.48,-.45,0xa6b4a2);
   this.device(-2.8,-.4,'HLAVNÍ','40 A','main',0,.68);this.device(-1.65,-.4,'CHRÁNIČ','30 mA','rcd',0,1);this.device(-.55,-.4,'SVĚTLA','B10','branch',0);this.device(.25,-.4,'ZÁSUVKY','B16','branch',1);this.device(1.05,-.4,'OHŘEV','B16','branch',2);
   for(const [z,color,name] of [[-1.65,colors.N,'N'],[1.05,colors.PE,'PE']]){this.box(4.6,.11,.18,-.85,.5,z,color);this.text(name,-3.45,.6,z,.25,.2);for(let i=0;i<12;i++)this.screw(-2.95+i*.37,.58,z);}
   for(const [i,x]of [-.55,.25,1.05].entries()){const branch=this.wire([[x,.5,.14],[x,.26,1.6],[2.6,.25,1.6-i*.7],[2.6,.28,.9-i*.9]],colors.L,.028,true);branch.userData.branch=i;this.wire([[x,.5,-1.65],[x,.3,-1.05]],colors.N,.027);}
   this.bulb(2.8,-1.5);this.socket(2.8,.1);this.box(.9,.5,.75,2.8,.43,1.6,0x8b9f82);this.text('OHŘEV',2.8,.7,1.6,.6,.17);this.tag('Proudový chránič',-1.65,2.3,-.6);this.tag('Jističe obvodů',.5,2,-.6);this.tag('PE · ochranná svorkovnice',-1.8,1.1,1.15);
  }else if(['lamp','parallel','twoway','cross','timer','sensor','dimmer'].includes(t)){
   this.device(-3,-.6,'PŘÍVOD','230 V','main');this.bulb(1.7,-.7);if(t==='parallel')this.bulb(3,.9,1);this.toggle(-.8,1.2,0,t==='timer'?'Tlačítko':t==='sensor'?'PIR snímač':t==='dimmer'?'Stmívač':'Vypínač A');if(['twoway','cross'].includes(t))this.toggle(.6,1.5,1,'Vypínač B');if(t==='cross')this.toggle(2,1.7,2,'Křížový přepínač');
   this.wire([[-3,.28,-.1],[-3,.18,1.8],[-.8,.18,1.8],[-.8,.3,1.2]],colors.L,.035,true);this.wire([[-.8,.3,1.2],[.3,.2,1.2],[.3,.2,-.7],[1.7,.27,-.7]],colors.L,.035,true);this.wire([[1.7,.22,-.7],[1.7,.2,-1.8],[-3,.2,-1.8],[-3,.3,-1.1]],colors.N,.035,true);if(t==='parallel'){this.wire([[1.7,.2,-.7],[3,.2,-.7],[3,.2,.9]],colors.L,.03,true);this.wire([[3,.2,.9],[3.6,.2,.9],[3.6,.2,-1.8],[1.7,.2,-1.8]],colors.N,.03);}
  }else if(['socket','load','meter'].includes(t)){
   this.device(-3,-1,'PŘÍVOD','B16','main');this.socket(-.6,-.4);this.box(1.8,.65,1.4,2,.5,.3,0x9aa78b);this.box(1.5,.08,1.1,2,.86,.3,0xd6ddc9);for(let i=0;i<7;i++)this.box(.08,.02,.8,1.4+i*.2,.91,.3,0x6e8262);this.tag(t==='meter'?'Měřená zátěž':'Spotřebič',2,1.8,.3);for(const [i,c]of [colors.L,colors.N,colors.PE].entries())this.wire([[-3+i*.12,.3,-1],[-2+i*.12,.2,-1],[-2+i*.12,.2,1.5],[-.8+i*.12,.2,1.5],[-.8+i*.12,.3,-.3]],c,.035,true);this.wire([[-.3,.3,-.4],[.6,.2,-.4],[.6,.2,.3],[2,.3,.3]],0x445647,.07,true);
  }else if(['motor','fan','magnet','transformer','bell'].includes(t)){
   if(['transformer','bell'].includes(t))this.device(-2.7,.6,'SÍŤ','230 V','main');else this.battery(-2.7,.6);if(t==='magnet')this.coil(1,0);else if(t==='transformer'||t==='bell')this.transformer(.5,-.3);else this.motor(1,0,t==='fan');if(t==='bell'){this.cyl(.55,.25,2.6,.5,1,0xc4ad73);this.tag('Zvonek',2.6,1.5,1);}
   this.wire([[-3,.95,.6],[-3,.18,-1.7],[1,.18,-1.7],[1,.4,0]],colors.L,.04,true);this.wire([[-2.4,.95,.6],[-2.4,.18,1.6],[1.6,.18,1.6],[1.6,.4,0]],colors.N,.04,true);
  }else if(t==='tank'){
   this.box(2.1,2.2,1.7,1,.13+1.1,0,0xa7c1b5);this.box(1.95,.05,1.55,1,2.38,0,0xdde8d8);const water=this.box(1.96,1,1.56,1,.68,0,0x5f9fb1);water.material.transparent=true;water.material.opacity=.65;this.moving.push({mesh:water,type:'water'});this.motor(-2,0);this.tag('Nádrž · dvě mezní hladiny',1,3.2,0);this.wire([[-2,.5,0],[-2,.5,-1.4],[1,.5,-1.4],[1,2.5,-1.4]],0x648b99,.09,true);for(const y of [.65,2])this.sphere(.12,2.1,y,0,0xe4c477);
  }else if(t==='gate'){
   for(const x of [-2,2])this.box(.4,1.8,.5,x,1,0,0x9bac91);const gate=new T.Group();this.root.add(gate);for(let i=0;i<13;i++)this.box(.09,1.5,.12,-1.8+i*.3,1,0,0x547362,gate);for(const y of [.3,1.7])this.box(3.8,.1,.14,0,y,0,0x3d604c,gate);this.moving.push({mesh:gate,type:'gate'});this.box(.6,.4,.6,-2,.3,.7,0x5e7f65);this.tag('Posuvná brána',0,2.8,0);this.tag('Koncový spínač',2,2.5,0);
  }else if(['solar','house','solar-lamp','backup','generator'].includes(t)){
   this.house(1,0);if(['solar','solar-lamp'].includes(t))this.panel(-2,-.8);if(t==='solar-lamp'){this.battery(-2,1.6);this.bulb(3,1.7);}else if(t==='backup')this.battery(-2,1);else if(t==='generator'){this.motor(-2,-.2);this.tag('Generátor · 3 kW',-2,2.5,-.2);}else this.device(-2,1.5,'MĚŘENÍ','230 V','main',0,.9);
   this.wire([[-2,.25,-.8],[-2,.22,-1.9],[1,.22,-1.9],[1,.3,0]],colors.L,.04,true);this.wire([[-2,.25,1],[-2,.22,2.1],[1,.22,2.1],[1,.3,0]],colors.N,.04,true);
  }else{
   const cooling=['fridge','aircon'].includes(t);
   if(t==='toaster'){
    this.box(2.2,1.1,1.5,.5,.75,0,0xcbd2bf);for(const x of [0,1]){this.box(.24,.04,1.1,x,1.32,0,0x3e5141);this.box(.16,.5,.75,x,1.3,0,0xd8ae70);}this.cyl(.12,.1,1.65,.8,0,0x506f52);this.tag('Dvě topné komory',.5,2.4,0);
   }else if(t==='aircon'){
    this.box(3,1.1,1,.5,1.3,0,0xf1f3e8);this.box(2.7,.15,.08,.5,.91,.52,0x8ca28b);for(let i=0;i<9;i++)this.box(.13,.1,.35,-.6+i*.27,.87,.57,0xa8b9a0);this.tag('Vnitřní výměník',.5,2.4,0);this.box(1.4,1.2,.8,2.3,.8,1.5,0xb9c9b6);this.tag('Venkovní jednotka',2.3,1.8,1.5);
   }else if(t==='boiler'){
    this.cyl(.9,2.3,.5,1.4,0,0xe8eddf);for(const x of [.1,.9])this.wire([[x,.3,0],[x,.2,1.2]],x<.5?colors.N:0xb56f55,.07);this.tag('Zásobník teplé vody',.5,3.3,0);
   }else{
    this.box(2,2.1,1.6,.5,1.2,0,cooling?0xe3e9de:0xc0cbb5);this.box(1.8,.08,1.4,.5,2.3,0,0xf1f2e6);this.box(.7,.22,.03,.5,1.6,.82,0x354e40);this.text(cooling?'CHLAZENÍ':'OHŘEV',.5,1.61,.842,.65,.15,0,'#dceacc');for(let i=0;i<7;i++)this.box(.1,.6,.025,-.1+i*.2,.9,.825,cooling?0x78988c:0xc79a65);
    if(t==='fridge'){this.box(.05,1.5,.06,1.25,1.1,.88,0x6c8670);this.box(1.7,.025,.02,.5,1.45,.84,0x99ac92);}
    if(t==='incubator'){const cover=this.box(1.65,.65,.05,.5,1,.86,0x8aafab);cover.material.transparent=true;cover.material.opacity=.35;for(let i=0;i<3;i++){const egg=this.sphere(.16,.1+i*.4,.75,1,0xe5d5ae);egg.scale.y=1.35;}}
    this.tag(t==='fridge'?'Chladicí prostor':t==='incubator'?'Teplotně řízená komora':'Regulovaný prostor',.5,3.1,0);
   }
   this.device(-2.6,-.7,'REGULACE','230 V','main');this.wire([[-2.6,.3,-.7],[-2.6,.2,1.6],[.5,.2,1.6],[.5,.3,0]],colors.L,.04,true);this.wire([[.5,.3,0],[.5,.2,-1.6],[-2.6,.2,-1.6],[-2.6,.3,-1.1]],colors.N,.04,true);
  }
  this.resetView();
 }
 resetView(){this.camera.position.set(8,9,10);this.controls.target.set(0,.5,0);this.controls.update();}
 update(s,result,time,dt){this.controls.update();const t=this.lesson.type;
  for(const {mesh,index}of this.lights){const lit=result.output&&(t!=='board'||s.branch[0])&&(index===0||s.branch[1]);mesh.material.emissiveIntensity=lit?1.5*result.brightness:0;mesh.material.color.set(lit?0xffe5a1:0xe8e8dc);}
  for(const r of this.rotors)if(result.active&&this.animations)r.rotation.z+=dt*(s.reverse?-1:1)*(s.value/100)*15;
  for(const a of this.moving){if(a.type==='lever'){const on=a.kind==='main'?s.on:a.kind==='rcd'?!s.tripped:s.branch[a.index]&&!s.tripped;a.mesh.rotation.x=on?-.25:.4;a.mesh.position.y=on?.53:.43;}
   if(a.type==='switch')a.mesh.rotation.x=(['twoway','cross'].includes(t)?s.switches[a.index]:s.on)?.14:-.14;
   if(a.type==='filament'){a.mesh.visible=!s.tripped;a.mesh.material.emissive.set(0xf59b48);a.mesh.material.emissiveIntensity=s.heat*.5;}
   if(a.type==='gate')a.mesh.position.x=s.position/100*3.5;
   if(a.type==='water'){a.mesh.scale.y=Math.max(.02,s.level/100*2);a.mesh.position.y=.2+s.level/100;}
  }
  for(const {path,dots,mesh}of this.flows)for(let i=0;i<dots.length;i++){const d=dots[i];d.visible=result.active&&this.animations&&(mesh.userData.branch===undefined||s.branch[mesh.userData.branch]);d.position.copy(path.getPointAt((time*.16+i/dots.length)%1));}
  const rect=this.canvas.getBoundingClientRect();for(const tag of this.tags){tag.el.hidden=!this.labelVisible;const p=tag.p.clone().project(this.camera);tag.el.style.left=`${(p.x*.5+.5)*rect.width}px`;tag.el.style.top=`${(-p.y*.5+.5)*rect.height}px`;tag.el.style.visibility=p.z<1&&Math.abs(p.x)<.95&&Math.abs(p.y)<.93?'visible':'hidden';}
  this.renderer.render(this.scene,this.camera);
 }
}
