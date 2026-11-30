(() => {
  'use strict';
  const $ = (id) => document.getElementById(id);
  const stage = $('stage');
  const STORAGE_KEY = 'teatro-studio-project-v1';
  const defaults = { background: '#d9e5ed', floor: '#75513e', curtain: '#762e45', grid: true, objects: [] };
  let project = structuredClone(defaults);
  let selectedId = null;
  let zoom = 1;
  let history = [];
  let historyIndex = -1;
  let toastTimer;
  let gestureActive = false;

  const symbolColors = { '▰':'#b77c50', '▥':'#b58a68', '🚪':'#805b43', '▦':'#6d9bb4', '▤':'#a47a55', '🪑':'#b77c50', '🛋️':'#9b7180', '▱':'#b58a68', '✦':'#e6b94f', '💡':'#e6b94f', '✧':'#e6b94f', '🌳':'#52835d', '🪴':'#67966c', '▣':'#8a719b', '☁':'#ffffff', '◆':'#8a8179' };
  const names = { '▰':'Bloque','▥':'Pared','🚪':'Puerta','▦':'Ventana','▤':'Escalera','🪑':'Silla','🛋️':'Sofá','▱':'Mesa','✦':'Foco','💡':'Lámpara','✧':'Destello','🌳':'Árbol','🪴':'Planta','▣':'Cuadro','☁':'Nube','◆':'Roca' };

  function notify(message) {
    const toast = $('toast'); toast.textContent = message; toast.classList.add('show');
    clearTimeout(toastTimer); toastTimer = setTimeout(() => toast.classList.remove('show'), 2200);
  }
  function clamp(value, min, max) { return Math.max(min, Math.min(max, value)); }
  function createId() { return `obj-${Date.now().toString(36)}-${Math.random().toString(36).slice(2,7)}`; }
  function safeColor(value, fallback) { return /^#[0-9a-f]{6}$/i.test(value) ? value : fallback; }
  function getObject(id = selectedId) { return project.objects.find(o => o.id === id) || null; }

  function snapshot() {
    const state = JSON.stringify(project);
    if (history[historyIndex] === state) return;
    history = history.slice(0, historyIndex + 1);
    history.push(state);
    if (history.length > 80) history.shift();
    historyIndex = history.length - 1;
    updateHistoryButtons();
  }
  function updateHistoryButtons() {
    $('undoBtn').disabled = historyIndex <= 0;
    $('redoBtn').disabled = historyIndex < 0 || historyIndex >= history.length - 1;
  }
  function restoreHistory(index) {
    if (index < 0 || index >= history.length) return;
    historyIndex = index; project = JSON.parse(history[index]); selectedId = null;
    render(); updateHistoryButtons();
  }
  function syncAppearance() {
    stage.style.setProperty('--stage-bg', project.background);
    stage.style.setProperty('--floor', project.floor);
    stage.style.setProperty('--curtain', project.curtain);
    stage.classList.toggle('grid-on', project.grid);
    $('backgroundColor').value = project.background;
    $('floorColor').value = project.floor;
    $('curtainColor').value = project.curtain;
    $('gridToggle').checked = project.grid;
    document.querySelectorAll('.color-field').forEach(field => {
      const input = field.querySelector('input[type=color]');
      if (input) field.querySelector('output').textContent = input.value.toUpperCase();
    });
  }
  function render() {
    stage.querySelectorAll('.stage-object').forEach(el => el.remove());
    syncAppearance();
    project.objects.forEach(obj => stage.appendChild(makeObjectNode(obj)));
    $('emptyHint').hidden = project.objects.length > 0;
    $('elementCount').textContent = project.objects.length;
    updateInspector(); applyZoom();
  }
  function makeObjectNode(obj) {
    const node = document.createElement('div');
    node.className = 'stage-object'; node.dataset.id = obj.id;
    node.setAttribute('role','button'); node.setAttribute('aria-label', `${obj.name}, seleccionar para editar`);
    node.tabIndex = 0;
    node.textContent = obj.symbol;
    node.style.left = `${obj.x}%`; node.style.top = `${obj.y}%`;
    node.style.width = `${obj.size}px`; node.style.height = `${obj.size}px`;
    node.style.fontSize = `${Math.round(obj.size * .72)}px`;
    node.style.color = obj.tint || symbolColors[obj.symbol] || '#555';
    node.style.transform = `rotate(${obj.rotation || 0}deg)`;
    if (obj.id === selectedId) node.classList.add('selected');
    const knob = document.createElement('span'); knob.className = 'resize-knob'; knob.setAttribute('aria-label','Cambiar tamaño');
    node.appendChild(knob);
    node.addEventListener('pointerdown', startDrag);
    node.addEventListener('click', event => { event.stopPropagation(); selectObject(obj.id); });
    node.addEventListener('keydown', event => {
      if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); selectObject(obj.id); }
      if (['ArrowUp','ArrowDown','ArrowLeft','ArrowRight'].includes(event.key)) {
        event.preventDefault(); const step = event.shiftKey ? 2 : .5;
        if (event.key === 'ArrowUp') obj.y = clamp(obj.y-step,0,100);
        if (event.key === 'ArrowDown') obj.y = clamp(obj.y+step,0,100);
        if (event.key === 'ArrowLeft') obj.x = clamp(obj.x-step,0,100);
        if (event.key === 'ArrowRight') obj.x = clamp(obj.x+step,0,100);
        render(); snapshot();
      }
    });
    knob.addEventListener('pointerdown', startResize);
    return node;
  }
  function selectObject(id) {
    selectedId = id;
    stage.querySelectorAll('.stage-object').forEach(node => node.classList.toggle('selected', node.dataset.id === id));
    updateInspector();
    const node = stage.querySelector(`[data-id="${CSS.escape(id)}"]`);
    if (node) node.focus({preventScroll:true});
  }
  function updateInspector() {
    const obj = getObject(); const empty = !obj;
    $('noSelection').hidden = !empty; $('objectControls').hidden = empty;
    $('selectedBadge').textContent = obj ? obj.name.toUpperCase() : 'NINGUNO';
    if (!obj) { $('selectionHint').textContent = 'Selecciona un elemento para editarlo'; return; }
    $('objectSize').value = obj.size; $('sizeOutput').textContent = `${obj.size} px`;
    $('objectTint').value = obj.tint || symbolColors[obj.symbol] || '#ffffff';
    $('objectTint').nextElementSibling && ($('objectTint').parentElement.querySelector('output').textContent = $('objectTint').value.toUpperCase());
    $('objectRotation').value = obj.rotation || 0; $('rotationOutput').textContent = `${obj.rotation || 0}°`;
    $('selectionHint').textContent = `${obj.name} seleccionado`;
  }
  function addObject(name, symbol) {
    const rect = stage.getBoundingClientRect();
    const size = name === 'Pared' ? 115 : name === 'Árbol' ? 82 : 72;
    const obj = { id:createId(), name, symbol, x:clamp(50-size/rect.width*50, 3, 88), y:clamp(48-size/rect.height*50, 5, 82), size, tint:symbolColors[symbol] || '#ffffff', rotation:0 };
    project.objects.push(obj); selectedId = obj.id; render(); snapshot(); notify(`${name} añadido al escenario`);
  }
  function stagePoint(clientX, clientY) {
    const rect = stage.getBoundingClientRect();
    return { x: clamp((clientX-rect.left)/rect.width*100,0,100), y:clamp((clientY-rect.top)/rect.height*100,0,100) };
  }
  function startDrag(event) {
    if (event.target.classList.contains('resize-knob')) return;
    event.preventDefault(); event.stopPropagation();
    const id = this.dataset.id; selectObject(id); const obj = getObject(id); if (!obj) return;
    const start = stagePoint(event.clientX,event.clientY); const origin = {x:obj.x,y:obj.y};
    gestureActive = true; this.setPointerCapture?.(event.pointerId);
    const move = e => { const p=stagePoint(e.clientX,e.clientY); const rect=stage.getBoundingClientRect(); obj.x=clamp(origin.x+(p.x-start.x),0,100-obj.size/rect.width*100); obj.y=clamp(origin.y+(p.y-start.y),0,100-obj.size/rect.height*100); this.style.left=`${obj.x}%`; this.style.top=`${obj.y}%`; };
    const end = () => { window.removeEventListener('pointermove',move); window.removeEventListener('pointerup',end); window.removeEventListener('pointercancel',end); if(gestureActive){gestureActive=false;snapshot();} };
    window.addEventListener('pointermove',move); window.addEventListener('pointerup',end,{once:true}); window.addEventListener('pointercancel',end,{once:true});
  }
  function startResize(event) {
    event.preventDefault(); event.stopPropagation();
    const obj=getObject(this.parentElement.dataset.id); if(!obj)return;
    const startX=event.clientX,startY=event.clientY,startSize=obj.size; gestureActive=true;
    const move=e=>{const delta=Math.max(e.clientX-startX,e.clientY-startY);obj.size=Math.round(clamp(startSize+delta,32,180));const node=stage.querySelector(`[data-id="${CSS.escape(obj.id)}"]`);if(node){node.style.width=`${obj.size}px`;node.style.height=`${obj.size}px`;node.style.fontSize=`${Math.round(obj.size*.72)}px`;} $('objectSize').value=obj.size;$('sizeOutput').textContent=`${obj.size} px`;};
    const end=()=>{window.removeEventListener('pointermove',move);window.removeEventListener('pointerup',end);window.removeEventListener('pointercancel',end);if(gestureActive){gestureActive=false;snapshot();}};
    window.addEventListener('pointermove',move);window.addEventListener('pointerup',end,{once:true});window.addEventListener('pointercancel',end,{once:true});
  }
  function deleteSelected() { if(!selectedId)return;const obj=getObject();project.objects=project.objects.filter(o=>o.id!==selectedId);selectedId=null;render();snapshot();notify(`${obj?.name || 'Elemento'} eliminado`); }
  function duplicateSelected() { const obj=getObject();if(!obj)return;const copy={...obj,id:createId(),x:clamp(obj.x+4,0,90),y:clamp(obj.y+4,0,90)};project.objects.push(copy);selectedId=copy.id;render();snapshot();notify('Elemento duplicado'); }
  function applyZoom() { stage.style.transform=`scale(${zoom})`; $('zoomValue').textContent=`${Math.round(zoom*100)}%`; }
  function changeZoom(delta) { zoom=clamp(Math.round((zoom+delta)*100)/100,.5,1.5);applyZoom(); }
  function escapeXml(value) { return String(value).replace(/[<>&"']/g,c=>({'<':'&lt;','>':'&gt;','&':'&amp;','"':'&quot;',"'":'&apos;'}[c])); }
  function exportSVG() {
    const width=1200,height=675, floorY=height*.85;
    let body=`<rect width="${width}" height="${height}" fill="${project.background}"/><rect y="${floorY}" width="${width}" height="${height-floorY}" fill="${project.floor}"/><rect width="${width}" height="9" fill="#4a2638"/>`;
    body+=`<path d="M0 0H192L159 128L0 112Z M1008 0H1200V112L1041 128Z" fill="${project.curtain}"/>`;
    if(project.grid){for(let x=0;x<=width;x+=37.5)body+=`<path d="M${x} 0V${height}" stroke="#ffffff" stroke-opacity=".12"/>`;for(let y=0;y<=height;y+=37.5)body+=`<path d="M0 ${y}H${width}" stroke="#ffffff" stroke-opacity=".12"/>`;}
    for(const o of project.objects){const x=o.x/100*width,y=o.y/100*height,s=o.size/800*width,fs=s*.72;body+=`<text x="${x+s/2}" y="${y+s*.79}" text-anchor="middle" font-family="Arial,sans-serif" font-size="${fs}" fill="${safeColor(o.tint,'#555555')}" transform="rotate(${Number(o.rotation)||0} ${x+s/2} ${y+s/2})">${escapeXml(o.symbol)}</text>`;}
    const svg=`<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">${body}</svg>`;
    const blob=new Blob([svg],{type:'image/svg+xml;charset=utf-8'});const url=URL.createObjectURL(blob);const a=document.createElement('a');a.href=url;a.download='mi-escenario-teatro.svg';document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);notify('Escenario exportado en formato SVG');
  }
  function saveProject() { try{localStorage.setItem(STORAGE_KEY,JSON.stringify(project));notify('Proyecto guardado en este navegador');}catch(error){notify('No se pudo guardar: almacenamiento no disponible');} }
  function loadProject() { try{const saved=localStorage.getItem(STORAGE_KEY);if(!saved)return;const data=JSON.parse(saved);if(!data||!Array.isArray(data.objects))return;project={...defaults,...data,objects:data.objects.filter(o=>o&&typeof o.id==='string').map(o=>({...o,x:clamp(Number(o.x)||0,0,100),y:clamp(Number(o.y)||0,0,100),size:clamp(Number(o.size)||72,32,180),rotation:Number(o.rotation)||0,tint:safeColor(o.tint,'#ffffff')}))};}catch(error){project=structuredClone(defaults);}}

  document.querySelectorAll('.element-card').forEach(button=>button.addEventListener('click',()=>addObject(button.dataset.name,button.dataset.symbol)));
  $('elementSearch').addEventListener('input',event=>{const q=event.target.value.trim().toLocaleLowerCase('es');document.querySelectorAll('.library-group').forEach(group=>{let visible=0;group.querySelectorAll('.element-card').forEach(card=>{const show=card.dataset.name.toLocaleLowerCase('es').includes(q);card.hidden=!show;if(show)visible++;});group.hidden=visible===0;});});
  $('undoBtn').addEventListener('click',()=>restoreHistory(historyIndex-1));$('redoBtn').addEventListener('click',()=>restoreHistory(historyIndex+1));
  $('clearBtn').addEventListener('click',()=>{if(!project.objects.length){notify('El escenario ya está vacío');return;}if(!confirm('¿Seguro que quieres eliminar todos los elementos?'))return;project.objects=[];selectedId=null;render();snapshot();notify('Escenario limpio');});
  $('saveBtn').addEventListener('click',saveProject);$('exportBtn').addEventListener('click',exportSVG);
  $('zoomIn').addEventListener('click',()=>changeZoom(.1));$('zoomOut').addEventListener('click',()=>changeZoom(-.1));$('zoomReset').addEventListener('click',()=>{zoom=1;applyZoom();});
  [['backgroundColor','background'],['floorColor','floor'],['curtainColor','curtain']].forEach(([id,key])=>{const input=$(id);input.addEventListener('input',()=>{project[key]=input.value;syncAppearance();});input.addEventListener('change',snapshot);});
  $('gridToggle').addEventListener('change',event=>{project.grid=event.target.checked;syncAppearance();snapshot();});
  $('objectSize').addEventListener('input',event=>{const obj=getObject();if(!obj)return;obj.size=Number(event.target.value);$('sizeOutput').textContent=`${obj.size} px`;const node=stage.querySelector(`[data-id="${CSS.escape(obj.id)}"]`);if(node){node.style.width=`${obj.size}px`;node.style.height=`${obj.size}px`;node.style.fontSize=`${Math.round(obj.size*.72)}px`;}});$('objectSize').addEventListener('change',snapshot);
  $('objectTint').addEventListener('input',event=>{const obj=getObject();if(!obj)return;obj.tint=event.target.value;const node=stage.querySelector(`[data-id="${CSS.escape(obj.id)}"]`);if(node)node.style.color=obj.tint;event.target.parentElement.querySelector('output').textContent=obj.tint.toUpperCase();});$('objectTint').addEventListener('change',snapshot);
  $('objectRotation').addEventListener('input',event=>{const obj=getObject();if(!obj)return;obj.rotation=Number(event.target.value);$('rotationOutput').textContent=`${obj.rotation}°`;const node=stage.querySelector(`[data-id="${CSS.escape(obj.id)}"]`);if(node)node.style.transform=`rotate(${obj.rotation}deg)`;});$('objectRotation').addEventListener('change',snapshot);
  $('deleteBtn').addEventListener('click',deleteSelected);$('duplicateBtn').addEventListener('click',duplicateSelected);
  $('frontBtn').addEventListener('click',()=>{const obj=getObject();if(!obj)return;project.objects=project.objects.filter(o=>o.id!==obj.id);project.objects.push(obj);render();snapshot();});
  $('backBtn').addEventListener('click',()=>{const obj=getObject();if(!obj)return;project.objects=project.objects.filter(o=>o.id!==obj.id);project.objects.unshift(obj);render();snapshot();});
  stage.addEventListener('click',event=>{if(event.target===stage||event.target.classList.contains('stage-backdrop')||event.target.classList.contains('stage-floor')){selectedId=null;render();}});
  document.addEventListener('keydown',event=>{const tag=document.activeElement?.tagName;if(['INPUT','TEXTAREA'].includes(tag))return;if((event.ctrlKey||event.metaKey)&&event.key.toLowerCase()==='z'){event.preventDefault();restoreHistory(historyIndex-1);}else if((event.ctrlKey||event.metaKey)&&(event.key.toLowerCase()==='y'||(event.shiftKey&&event.key.toLowerCase()==='z'))){event.preventDefault();restoreHistory(historyIndex+1);}else if((event.key==='Delete'||event.key==='Backspace')&&selectedId){event.preventDefault();deleteSelected();}else if(event.key==='Escape'){selectedId=null;render();}});

  loadProject();render();snapshot();
})();
