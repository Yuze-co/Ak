import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js';
import { OrbitControls } from 'https://cdn.jsdelivr.net/npm/three@0.160.0/examples/jsm/controls/OrbitControls.js';

(() => {
  'use strict';
  const $ = id => document.getElementById(id);
  const stage = $('stage');
  const STORAGE_KEY = 'teatro-studio-project-v3';
  const oldKey = 'teatro-studio-project-v2';
  const defaults = {background:'#d9e5ed',floor:'#75513e',curtain:'#762e45',grid:true,objects:[{id:'starter-box',name:'Caja',symbol:'▣',x:-3,z:1,size:88,tint:'#bd874f',rotation:0},{id:'starter-table',name:'Mesa',symbol:'▱',x:0,z:0,size:112,tint:'#bd874f',rotation:0},{id:'starter-chair',name:'Silla',symbol:'🪑',x:2.6,z:1.1,size:94,tint:'#a96e43',rotation:0}]};
  let project = structuredClone(defaults), selectedId = null, history = [], historyIndex = -1, toastTimer;
  let zoom = 1, selectedMesh = null, dragObject = null, dragPlane = new THREE.Plane(new THREE.Vector3(0,1,0),0), dragOffset = new THREE.Vector3();
  const scene = new THREE.Scene(); scene.background = new THREE.Color(project.background);
  const camera = new THREE.PerspectiveCamera(42, 1, .1, 100); camera.position.set(10,9,12);
  const renderer = new THREE.WebGLRenderer({antialias:true,preserveDrawingBuffer:true});
  renderer.setPixelRatio(Math.min(devicePixelRatio,2)); renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.outputColorSpace = THREE.SRGBColorSpace; renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.15;
  renderer.domElement.setAttribute('aria-label','Escenario 3D. Arrastra el fondo para girar la cámara.'); stage.appendChild(renderer.domElement);
  const controls = new OrbitControls(camera,renderer.domElement); controls.target.set(0,1.2,0); controls.enableDamping = true; controls.dampingFactor=.07; controls.minDistance=7; controls.maxDistance=28; controls.maxPolarAngle=Math.PI*.48;
  scene.add(new THREE.HemisphereLight(0xffffff,0x79665a,2.1));
  const keyLight = new THREE.DirectionalLight(0xffffff,2.2); keyLight.position.set(-5,12,7); keyLight.castShadow=true; keyLight.shadow.mapSize.set(2048,2048); scene.add(keyLight);
  const fill = new THREE.DirectionalLight(0xffd9b0,.75); fill.position.set(8,6,-6); scene.add(fill);
  const room = new THREE.Group(); scene.add(room); const objectsGroup = new THREE.Group(); scene.add(objectsGroup);
  const floorMat = new THREE.MeshStandardMaterial({color:project.floor,roughness:.82});
  const floor = new THREE.Mesh(new THREE.BoxGeometry(14,.25,9),floorMat); floor.position.set(0,-.15,0); floor.receiveShadow=true; room.add(floor);
  const wallMat = new THREE.MeshStandardMaterial({color:project.background,roughness:.95});
  const backWall = new THREE.Mesh(new THREE.BoxGeometry(14,6,.22),wallMat); backWall.position.set(0,2.85,-4.5); backWall.receiveShadow=true; room.add(backWall);
  const leftWall = new THREE.Mesh(new THREE.BoxGeometry(.22,6,9),new THREE.MeshStandardMaterial({color:0xb4a1a0,roughness:.95})); leftWall.position.set(-7,2.85,0); leftWall.receiveShadow=true; room.add(leftWall);
  const rightWall = new THREE.Mesh(new THREE.BoxGeometry(.22,6,9),new THREE.MeshStandardMaterial({color:0xa9999e,roughness:.95})); rightWall.position.set(7,2.85,0); rightWall.receiveShadow=true; room.add(rightWall);
  const curtainMat = new THREE.MeshStandardMaterial({color:project.curtain,roughness:.95});
  function curtain(x){const g=new THREE.Group();const panel=new THREE.Mesh(new THREE.BoxGeometry(1.25,4.6,.35),curtainMat);panel.position.y=2.35;panel.castShadow=true;g.add(panel);for(let i=0;i<5;i++){const fold=new THREE.Mesh(new THREE.BoxGeometry(.08,4.5,.38),new THREE.MeshStandardMaterial({color:0x000000,transparent:true,opacity:.08}));fold.position.set(-.48+i*.24,2.35,.2);g.add(fold);}g.position.set(x,0,-4.15);room.add(g);return g;}
  curtain(-5.7); curtain(5.7);
  const grid = new THREE.GridHelper(14,28,0xffffff,0xffffff); grid.position.y=-.015; grid.material.transparent=true; grid.material.opacity=.22; room.add(grid);
  const raycaster = new THREE.Raycaster(), pointer = new THREE.Vector2(), groundPlane = new THREE.Plane(new THREE.Vector3(0,1,0),0), hitPoint = new THREE.Vector3();
  const meshes = new Map();
  function notify(msg){const t=$('toast');t.textContent=msg;t.classList.add('show');clearTimeout(toastTimer);toastTimer=setTimeout(()=>t.classList.remove('show'),2200);}
  function clamp(v,a,b){return Math.max(a,Math.min(b,v));}
  function id(){return `obj-${Date.now().toString(36)}-${Math.random().toString(36).slice(2,7)}`;}
  function getObj(){return project.objects.find(o=>o.id===selectedId)||null;}
  function updateHistoryButtons(){$('undoBtn').disabled=historyIndex<=0;$('redoBtn').disabled=historyIndex<0||historyIndex>=history.length-1;}
  function snapshot(){const s=JSON.stringify(project);if(history[historyIndex]===s)return;history=history.slice(0,historyIndex+1);history.push(s);if(history.length>80)history.shift();historyIndex=history.length-1;updateHistoryButtons();}
  function restore(i){if(i<0||i>=history.length)return;historyIndex=i;project=JSON.parse(history[i]);selectedId=null;render();updateHistoryButtons();}
  function material(color,roughness=.7){return new THREE.MeshStandardMaterial({color,roughness});}
  function addMesh(parent,geometry,color,x,y,z,opts={}){const m=new THREE.Mesh(geometry,material(color,opts.roughness??.72));m.position.set(x,y,z);m.castShadow=true;m.receiveShadow=true;parent.add(m);return m;}
  function createFurniture(o){
    const g=new THREE.Group(); const c=o.tint||'#bd874f'; const s=(o.size||80)/80;
    const wood=material(c), dark=material(new THREE.Color(c).multiplyScalar(.68)), pale=material(new THREE.Color(c).multiplyScalar(1.22));
    const box=(w,h,d,x,y,z,mat=wood)=>{const m=new THREE.Mesh(new THREE.BoxGeometry(w*s,h*s,d*s),mat);m.position.set(x*s,y*s,z*s);m.castShadow=true;m.receiveShadow=true;g.add(m);return m;};
    switch(o.name){
      case 'Caja': case 'Bloque': box(1.15,.95,1.0,0,.5,0); box(1.16,.08,1.01,0,.98,0,pale); break;
      case 'Mesa': box(1.7,.16,1.15,0,1.05,0,pale); for(const x of [-.68,.68])for(const z of [-.42,.42])box(.13,1,.13,x,.5,z,dark); break;
      case 'Silla': box(.95,.13,.9,0,.85,0,pale); box(.95,1.15,.13,0,1.4,-.39,wood); for(const x of [-.37,.37])for(const z of [-.32,.32])box(.11,.82,.11,x,.4,z,dark); break;
      case 'Sofá': box(2,.35,.95,0,.65,0,wood);box(2,.95,.25,0,1.15,-.36,wood);for(const x of [-.85,.85])box(.25,.7,.95,x,.9,0,dark);break;
      case 'Pared': box(2.8,2.7,.22,0,1.35,0,wood);break;
      case 'Puerta': box(1.25,2.4,.18,0,1.2,0,wood);box(.12,.12,.08,.42,1.1,.12,pale);break;
      case 'Ventana': box(1.8,1.35,.14,0,1.55,0,dark);box(1.55,1.12,.08,0,1.55,.09,material('#9bc7d8'));box(.08,1.2,.12,0,1.55,.15,pale);box(1.65,.08,.12,0,1.55,.15,pale);break;
      case 'Columna': addMesh(g,new THREE.CylinderGeometry(.38*s,.48*s,2.8*s,20),c,0,1.4*s,0);box(.95,.16,.95,0,2.82,0,pale);break;
      case 'Escalera': for(let i=0;i<5;i++)box(1.8,.22,.48,0,.12+i*.28,.0+i*.45,pale);break;
      case 'Estantería': for(const y of [.2,.9,1.6,2.3])box(1.7,.12,.5,0,y,0,pale);for(const x of [-.78,.78])box(.12,2.5,.5,x,1.25,0,dark);break;
      case 'Árbol': addMesh(g,new THREE.CylinderGeometry(.13*s,.2*s,1.1*s,10), '#79543a',0,.55*s,0);addMesh(g,new THREE.SphereGeometry(.85*s,18,14),'#4e8a59',0,1.65*s,0);addMesh(g,new THREE.SphereGeometry(.58*s,16,12),'#6aa96c',.38*s,2.05*s,.05*s);break;
      case 'Planta': addMesh(g,new THREE.CylinderGeometry(.28*s,.38*s,.48*s,16),'#b86f4d',0,.24*s,0);addMesh(g,new THREE.SphereGeometry(.48*s,14,12),'#4c9560',0,.85*s,0);break;
      case 'Lámpara': addMesh(g,new THREE.CylinderGeometry(.06*s,.06*s,1.65*s,12),dark,0,.82*s,0);addMesh(g,new THREE.ConeGeometry(.48*s,.5*s,20),pale,0,1.75*s,0);break;
      case 'Foco': addMesh(g,new THREE.CylinderGeometry(.28*s,.42*s,.55*s,16),pale,0,1.8*s,0);break;
      case 'Cortina': box(1.8,2.5,.16,0,1.25,0,wood);break;
      case 'Cuadro': box(1.4,1.05,.12,0,1.5,0,dark);box(1.18,.83,.05,0,1.5,.09,pale);break;
      case 'Nube': addMesh(g,new THREE.SphereGeometry(.48*s,16,12),'#f6f7fa',-.35*s,1.1*s,0);addMesh(g,new THREE.SphereGeometry(.62*s,16,12),'#ffffff',.1*s,1.25*s,0);addMesh(g,new THREE.SphereGeometry(.42*s,16,12),'#f6f7fa',.5*s,1.08*s,0);break;
      case 'Roca': addMesh(g,new THREE.DodecahedronGeometry(.65*s,1),c,0,.45*s,0);break;
      default: box(1,1,1,0,.5,0);
    }
    g.position.set(o.x??0,0,o.z??0);g.rotation.y=THREE.MathUtils.degToRad(o.rotation||0);g.userData.objectId=o.id;return g;
  }
  function syncAppearance(){scene.background.set(project.background);floorMat.color.set(project.floor);curtainMat.color.set(project.curtain);grid.visible=!!project.grid;$('backgroundColor').value=project.background;$('floorColor').value=project.floor;$('curtainColor').value=project.curtain;$('gridToggle').checked=project.grid;document.querySelectorAll('.color-field').forEach(f=>{const i=f.querySelector('input[type=color]');if(i)f.querySelector('output').textContent=i.value.toUpperCase();});}
  function updateInspector(){const o=getObj(),none=!o;$('noSelection').hidden=!none;$('objectControls').hidden=none;$('selectedBadge').textContent=o?o.name.toUpperCase():'NINGUNO';if(!o){$('selectionHint').textContent='Gira la cámara arrastrando el fondo';return;}$('objectSize').value=o.size;$('sizeOutput').textContent=`${o.size} u`;$('objectTint').value=o.tint;$('objectTint').parentElement.querySelector('output').textContent=o.tint.toUpperCase();$('objectRotation').value=o.rotation||0;$('rotationOutput').textContent=`${o.rotation||0}°`;$('selectionHint').textContent=`${o.name} seleccionado · arrástralo para moverlo`}
  function select(id){selectedId=id;selectedMesh=meshes.get(id)||null;for(const [key,g] of meshes){g.traverse(m=>{if(m.isMesh){if(!m.userData.baseEmissive)m.userData.baseEmissive=m.material.emissive?.getHex?.()??0;m.material.emissive?.setHex(key===id?0x253c55:0x000000);}});}updateInspector();}
  function render(){for(const g of meshes.values())objectsGroup.remove(g);meshes.clear();project.objects.forEach(o=>{const g=createFurniture(o);objectsGroup.add(g);meshes.set(o.id,g);});$('elementCount').textContent=project.objects.length;syncAppearance();updateInspector();}
  function addObject(name,symbol){const defaultsColor={'Caja':'#bd874f','Bloque':'#bd874f','Mesa':'#b58a68','Silla':'#b77c50','Sofá':'#9b7180','Árbol':'#52835d','Planta':'#67966c','Puerta':'#805b43','Ventana':'#6d9bb4','Foco':'#e6b94f','Lámpara':'#e6b94f','Roca':'#8a8179'};const o={id:id(),name,symbol,x:(Math.random()-.5)*3,z:(Math.random()-.5)*2,size:name==='Mesa'?110:name==='Pared'?120:80,tint:defaultsColor[name]||'#b58a68',rotation:0};project.objects.push(o);render();select(o.id);snapshot();notify(`${name} añadido a la maqueta`);}
  function deleteSelected(){if(!selectedId)return;const o=getObj();project.objects=project.objects.filter(x=>x.id!==selectedId);selectedId=null;render();snapshot();notify(`${o?.name||'Elemento'} eliminado`);}
  function duplicateSelected(){const o=getObj();if(!o)return;const c={...o,id:id(),x:o.x+1,z:o.z+1};project.objects.push(c);render();select(c.id);snapshot();notify('Elemento duplicado');}
  function save(){try{localStorage.setItem(STORAGE_KEY,JSON.stringify(project));notify('Proyecto guardado en este navegador');}catch(e){notify('No se pudo guardar el proyecto');}}
  function load(){try{const raw=localStorage.getItem(STORAGE_KEY)||localStorage.getItem(oldKey);if(raw){const d=JSON.parse(raw);if(Array.isArray(d.objects)){project={...defaults,...d,objects:d.objects.map(o=>({...o,x:Number.isFinite(o.x)?(o.x-50)/8:0,z:Number.isFinite(o.y)?(o.y-50)/9:0,size:clamp(Number(o.size)||80,32,180),tint:o.tint||'#bd874f',rotation:Number(o.rotation)||0}))};}}}catch(e){project=structuredClone(defaults);}}
  function resize(){const w=stage.clientWidth,h=stage.clientHeight;renderer.setSize(w,h,false);camera.aspect=w/h;camera.updateProjectionMatrix();}
  function pointerFromEvent(e){const r=renderer.domElement.getBoundingClientRect();pointer.x=((e.clientX-r.left)/r.width)*2-1;pointer.y=-((e.clientY-r.top)/r.height)*2+1;raycaster.setFromCamera(pointer,camera);}
  function exportPNG(){renderer.render(scene,camera);const a=document.createElement('a');a.href=renderer.domElement.toDataURL('image/png');a.download='mi-maqueta-teatro-3d.png';a.click();notify('Imagen PNG exportada');}
  renderer.domElement.addEventListener('pointerdown',e=>{pointerFromEvent(e);const hits=raycaster.intersectObjects(objectsGroup.children,true);const hit=hits.find(h=>h.object.parent?.userData.objectId||h.object.parent?.parent?.userData.objectId||h.object.userData.objectId);if(hit){let g=hit.object;while(g&&!g.userData.objectId)g=g.parent;if(g){const oid=g.userData.objectId;select(oid);dragObject=getObj();controls.enabled=false;const p=raycaster.ray.intersectPlane(groundPlane,hitPoint);if(p)dragOffset.copy(g.position).sub(hitPoint);renderer.domElement.setPointerCapture(e.pointerId);}}else{select(null);}});
  renderer.domElement.addEventListener('pointermove',e=>{if(!dragObject)return;pointerFromEvent(e);if(raycaster.ray.intersectPlane(groundPlane,hitPoint)){const g=meshes.get(dragObject.id);g.position.x=clamp(hitPoint.x+dragOffset.x,-6,6);g.position.z=clamp(hitPoint.z+dragOffset.z,-3.7,3.7);dragObject.x=g.position.x;dragObject.z=g.position.z;}});
  function finishDrag(){if(dragObject){dragObject=null;controls.enabled=true;snapshot();}}
  renderer.domElement.addEventListener('pointerup',finishDrag);renderer.domElement.addEventListener('pointercancel',finishDrag);
  document.querySelectorAll('.element-card').forEach(b=>b.addEventListener('click',()=>addObject(b.dataset.name,b.dataset.symbol)));
  $('elementSearch').addEventListener('input',e=>{const q=e.target.value.toLocaleLowerCase('es');document.querySelectorAll('.library-group').forEach(group=>{let n=0;group.querySelectorAll('.element-card').forEach(b=>{const show=b.dataset.name.toLocaleLowerCase('es').includes(q);b.hidden=!show;if(show)n++;});group.hidden=n===0;});});
  $('undoBtn').addEventListener('click',()=>restore(historyIndex-1));$('redoBtn').addEventListener('click',()=>restore(historyIndex+1));
  $('clearBtn').addEventListener('click',()=>{if(!project.objects.length)return;if(!confirm('¿Seguro que quieres eliminar todos los elementos?'))return;project.objects=[];select(null);render();snapshot();notify('Maqueta limpia');});
  $('saveBtn').addEventListener('click',save);$('exportBtn').addEventListener('click',exportPNG);$('zoomIn').addEventListener('click',()=>{camera.position.multiplyScalar(.9);controls.update();});$('zoomOut').addEventListener('click',()=>{camera.position.multiplyScalar(1.1);controls.update();});$('zoomReset').addEventListener('click',()=>{camera.position.set(10,9,12);controls.target.set(0,1.2,0);controls.update();});
  [['backgroundColor','background'],['floorColor','floor'],['curtainColor','curtain']].forEach(([id,key])=>$(id).addEventListener('input',e=>{project[key]=e.target.value;syncAppearance();}));
  ['backgroundColor','floorColor','curtainColor'].forEach(id=>$(id).addEventListener('change',snapshot));$('gridToggle').addEventListener('change',e=>{project.grid=e.target.checked;syncAppearance();snapshot();});
  $('objectSize').addEventListener('input',e=>{const o=getObj(),g=meshes.get(selectedId);if(!o||!g)return;const s=Number(e.target.value)/(o.size||80);o.size=Number(e.target.value);g.scale.setScalar(Number(e.target.value)/80);$('sizeOutput').textContent=`${o.size} u`;});$('objectSize').addEventListener('change',snapshot);
  $('objectTint').addEventListener('input',e=>{const o=getObj(),g=meshes.get(selectedId);if(!o||!g)return;o.tint=e.target.value;g.traverse(m=>{if(m.isMesh&&m.material.color){m.material.color.set(o.tint);}});e.target.parentElement.querySelector('output').textContent=o.tint.toUpperCase();});$('objectTint').addEventListener('change',snapshot);
  $('objectRotation').addEventListener('input',e=>{const o=getObj(),g=meshes.get(selectedId);if(!o||!g)return;o.rotation=Number(e.target.value);g.rotation.y=THREE.MathUtils.degToRad(o.rotation);$('rotationOutput').textContent=`${o.rotation}°`;});$('objectRotation').addEventListener('change',snapshot);
  $('deleteBtn').addEventListener('click',deleteSelected);$('duplicateBtn').addEventListener('click',duplicateSelected);$('frontBtn').addEventListener('click',()=>notify('En 3D, la profundidad depende de la posición del objeto'));$('backBtn').addEventListener('click',()=>notify('En 3D, la profundidad depende de la posición del objeto'));
  document.addEventListener('keydown',e=>{if(['INPUT','TEXTAREA'].includes(document.activeElement?.tagName))return;if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='z')restore(historyIndex-1);else if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='y')restore(historyIndex+1);else if((e.key==='Delete'||e.key==='Backspace')&&selectedId)deleteSelected();else if(e.key==='Escape')select(null);});
  function animate(){requestAnimationFrame(animate);controls.update();renderer.render(scene,camera);}load();render();resize();new ResizeObserver(resize).observe(stage);$('stageLoading').hidden=true;snapshot();animate();
})();
