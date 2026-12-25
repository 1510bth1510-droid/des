'use strict';
/* Calendar selection is an isolated title-screen Easter egg. Never write to player or game RNG. */
const TitleCalendar=(()=>{
 const defaults={intensity:.8,frequency:16,duration:3,range:.18};
 let config={...defaults};try{const saved=JSON.parse(localStorage.getItem('distortio-title-glitch')||'null');for(const k of Object.keys(defaults))if(Number.isFinite(saved?.[k]))config[k]=Math.max(0,Math.min(k==='frequency'?60:k==='duration'?10:1,saved[k]));}catch{}
 let year=1487,band='library',background='library',generation=0,animation=0,timer=0,drag=null,images={},hit,art,layer,backdrop,switcher,picker;
 const sceneKey='distortio-title-scenes-v1',sceneNames={library:'도서관',ruins:'폐허 극장',theater:'극장'};
 let discovered=new Set(['library']),numbersHidden=false,committedYear=1487,edgeAnimation=0;
 const theaterYear=-5000;
 const classify=y=>y<=theaterYear?'theater':y<0?'ruins':'library';
 const clampYear=y=>Math.max(-9999,Math.min(9999,Math.round(Number(y)||0)));
 const dragYears=x=>2*Math.sign(x)*Math.floor(Math.abs(x)/4+Math.pow(Math.abs(x)/32,2));
 function readScene(){try{const saved=JSON.parse(localStorage.getItem(sceneKey)||'null');if(!saved||typeof saved!=='object')return;for(const id of Array.isArray(saved.discovered)?saved.discovered:[])if(Object.hasOwn(sceneNames,id))discovered.add(id);if(Number.isInteger(saved.year)&&saved.year>=-9999&&saved.year<=theaterYear)year=saved.year;else year=1487;band=classify(year);background=band;discovered.add(band);numbersHidden=band!=='library';}catch{}}
 function saveScene(){try{localStorage.setItem(sceneKey,JSON.stringify({year:band==='theater'?committedYear:1487,discovered:[...discovered],numbersHidden:band==='theater'}));}catch{}}
 function refreshPicker(){if(!picker)return;picker.replaceChildren();for(const id of Object.keys(sceneNames)){if(!discovered.has(id))continue;const b=document.createElement('button');b.type='button';b.textContent=sceneNames[id];b.setAttribute('aria-pressed',String(id===band));b.addEventListener('click',()=>selectBackground(id));picker.append(b);}}
 function selectBackground(id){if(!Object.hasOwn(sceneNames,id)||!discovered.has(id))return false;if(id===band){numbersHidden=id!=='library';render();if(picker)picker.hidden=true;if(switcher)switcher.setAttribute('aria-expanded','false');return true;}stop();year=classify(year)===id?year:({library:1487,ruins:-1,theater:theaterYear}[id]);committedYear=year;band=id;numbersHidden=id!=='library';setBackground(id);render();syncTitle();saveScene();refreshPicker();if(picker)picker.hidden=true;if(switcher)switcher.setAttribute('aria-expanded','false');return true;}
 readScene();committedYear=year;
 function asset(n){return images[n];}
 function setBackground(name){numbersHidden=name!=='library';background=name;discovered.add(name);const file=(name==='ruins'?'theater_ruins':name)+'.png';if(backdrop){backdrop.src=TITLE_CALENDAR_IMAGES[file];backdrop.dataset.file=file;}document.body.dataset.titleEra=name;saveScene();refreshPicker();}
 function titleName(value=year){return classify(value)==='theater'?'페르페투아':classify(value)==='ruins'?'?':'디스토르티오';}
 function syncTitle(){const name=titleName(committedYear);const title=document.getElementById('game-title');if(title)title.textContent=name;if(!document.getElementById('title-screen').hidden)document.title=name;}
 // Match the cover scale and object-position in title-calendar.css.
 function coverPlacement(width,height,sourceWidth,sourceHeight){
  const scale=Math.max(width/sourceWidth,height/sourceHeight);
  const scaledWidth=sourceWidth*scale,scaledHeight=sourceHeight*scale;
  return {scale,width:scaledWidth,height:scaledHeight,x:(width-scaledWidth)*.9125,y:(height-scaledHeight)*.62};
 }
 function layout(){
  if(!hit)return;
  const {scale,x,y}=coverPlacement(window.innerWidth,window.innerHeight,240,135);
  Object.assign(hit.style,{left:(x+190*scale)+'px',top:(y+73*scale)+'px',width:29*scale+'px',height:26*scale+'px'});
 }
 function calendarLayers(){if(numbersHidden)return [];const n=Math.abs(year).toString().padStart(4,'0');return ['library_calender.png',...(year<0?['library_calender_minus.png']:[]),...Array.from(n,(v,i)=>`library_calender_${v}_${i+1}.png`).filter(name=>TITLE_CALENDAR_IMAGES[name])];}
 function render(){if(!art)return;art.replaceChildren();for(const name of calendarLayers()){const img=document.createElement('img');img.src=TITLE_CALENDAR_IMAGES[name];img.alt='';art.append(img);}hit.setAttribute('aria-valuenow',String(year));hit.setAttribute('aria-valuetext',year+'년');layout();}
 function stop(){generation++;if(animation)cancelAnimationFrame(animation);if(timer)clearTimeout(timer);animation=timer=0;if(layer){const gl=layer.getContext('webgl');gl?.getExtension('WEBGL_lose_context')?.loseContext();layer.remove();layer=null;}}
 function setYear(value){const next=clampYear(value),nextBand=classify(next),changed=nextBand!==band;year=committedYear=next;render();syncTitle();if(!changed){saveScene();return;}band=nextBand;numbersHidden=nextBand!=='library';render();saveScene();stop();if(nextBand==='ruins')transition();else setBackground(nextBand);}
 // Rasterize the visible title DOM into an origin-clean framebuffer. The shader samples UI pixels too.
 function capture(){const c=document.createElement('canvas'),w=window.innerWidth,h=window.innerHeight;c.width=w;c.height=h;const ctx=c.getContext('2d');ctx.imageSmoothingEnabled=false;ctx.fillStyle='#101827';ctx.fillRect(0,0,w,h);
  const cover=img=>{
   if(!img?.complete||!img.naturalWidth||!img.naturalHeight)return;
   const box=coverPlacement(w,h,img.naturalWidth,img.naturalHeight);
   ctx.drawImage(img,box.x,box.y,box.width,box.height);
  };
  cover(asset((background==='ruins'?'theater_ruins':background)+'.png'));for(const n of calendarLayers())cover(asset(n));
  const draw=el=>{if(el.nodeType!==1||el===art||el===hit||el===layer)return;const st=getComputedStyle(el),r=el.getBoundingClientRect();if(el.hidden||st.display==='none'||st.visibility==='hidden'||r.bottom<0||r.top>h)return;if(st.opacity==='0')return;ctx.save();ctx.globalAlpha=Number(st.opacity)||1;
   if(st.backgroundColor!=='rgba(0, 0, 0, 0)'&&st.backgroundColor!=='transparent'){ctx.fillStyle=st.backgroundColor;ctx.fillRect(r.left,r.top,r.width,r.height);}if(parseFloat(st.borderTopWidth)>0){ctx.strokeStyle=st.borderTopColor;ctx.lineWidth=parseFloat(st.borderTopWidth);ctx.strokeRect(r.left,r.top,r.width,r.height);}
   if(el.tagName==='CANVAS'&&el.width&&el.height){
    const scale=Math.min(r.width/el.width,r.height/el.height);
    const dw=el.width*scale,dh=el.height*scale;
    if(scale>0)ctx.drawImage(el,r.left+(r.width-dw)/2,r.top+(r.height-dh)/2,dw,dh);
   }
   ctx.fillStyle=st.color;ctx.font=`${st.fontStyle} ${st.fontWeight} ${st.fontSize} ${st.fontFamily}`;ctx.textBaseline='alphabetic';
   for(const node of el.childNodes){if(node.nodeType===1)draw(node);else if(node.nodeType===3&&node.textContent.trim()){const range=document.createRange();for(let i=0;i<node.length;i++){range.setStart(node,i);range.setEnd(node,i+1);const a=range.getBoundingClientRect();if(a.width&&a.height)ctx.fillText(node.textContent[i],a.left,a.top+a.height*.8);}}}ctx.restore();};
  for(const el of document.body.children)if(!el.classList.contains('landscape'))draw(el);return c;
 }
 const fragment=`precision mediump float;
 uniform sampler2D screen;uniform vec2 resolution;uniform float time,intensity,frequency,rangeAmount;varying vec2 uv;
 float hash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
 void main(){float tick=floor(time*max(frequency,.01));float burst=step(.24,hash(vec2(tick,4.)));float power=intensity*burst;vec2 p=uv;
 float row=floor(p.y*57.);float slice=step(.72,hash(vec2(row,tick)));p.x+=power*rangeAmount*(sin(row*83./57.+time*19.)*.16+sin(row*211./57.-time*33.)*.06+slice*(hash(vec2(tick,row))-.5));
 vec2 cell=floor(p*vec2(28.,19.));float block=step(.91,hash(cell+tick));p+=power*block*vec2((hash(cell+7.)-.5)*rangeAmount,(hash(cell+3.)-.5)*rangeAmount*.35);p=clamp(p,vec2(0.),vec2(1.));
 float rgb=power*rangeAmount*(.025+.065*hash(vec2(tick,9.)));vec3 col=vec3(texture2D(screen,clamp(p+vec2(rgb,0.),0.,1.)).r,texture2D(screen,p).g,texture2D(screen,clamp(p-vec2(rgb,.002*power),0.,1.)).b);
 float damage=power*step(.76,hash(cell+tick+39.));col=mix(col,1.-col,damage*.8);col=mix(col,col.brg,damage);col=mix(col,floor(col*4.)/4.,power*.55);gl_FragColor=vec4(col,1.);}`;
 function transition(){setBackground('ruins');const token=generation;const finish=()=>{if(token!==generation)return;stop();if(band==='ruins')setBackground('ruins');};
  timer=setTimeout(finish,Math.max(.1,config.duration)*1000);
  try{layer=document.createElement('canvas');layer.id='calendar-glitch';layer.setAttribute('aria-hidden','true');layer.width=window.innerWidth;layer.height=window.innerHeight;const gl=layer.getContext('webgl',{alpha:false,antialias:false});if(!gl)throw Error('WebGL unavailable');
   const compile=(type,source)=>{const s=gl.createShader(type);gl.shaderSource(s,source);gl.compileShader(s);if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(s));return s;};
   const program=gl.createProgram();gl.attachShader(program,compile(gl.VERTEX_SHADER,'attribute vec2 position;varying vec2 uv;void main(){uv=vec2((position.x+1.)*.5,1.-(position.y+1.)*.5);gl_Position=vec4(position,0.,1.);}'));gl.attachShader(program,compile(gl.FRAGMENT_SHADER,fragment));gl.linkProgram(program);if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(program));gl.useProgram(program);
   const b=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,b);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,1,-1,-1,1,-1,1,1,-1,1,1]),gl.STATIC_DRAW);const loc=gl.getAttribLocation(program,'position');gl.enableVertexAttribArray(loc);gl.vertexAttribPointer(loc,2,gl.FLOAT,false,0,0);
   const texture=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,texture);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.NEAREST);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.NEAREST);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
   const source=capture();gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,source);gl.uniform1i(gl.getUniformLocation(program,'screen'),0);gl.uniform2f(gl.getUniformLocation(program,'resolution'),layer.width,layer.height);
   for(const [k,v] of Object.entries({intensity:config.intensity,frequency:config.frequency,rangeAmount:config.range}))gl.uniform1f(gl.getUniformLocation(program,k),v);
   document.body.append(layer);const start=performance.now();let lastCapture=start;const frame=now=>{if(token!==generation)return;if(now-lastCapture>100){gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,capture());lastCapture=now;}gl.uniform1f(gl.getUniformLocation(program,'time'),(now-start)/1000);gl.drawArrays(gl.TRIANGLES,0,6);animation=requestAnimationFrame(frame);};animation=requestAnimationFrame(frame);
  }catch(error){if(layer){layer.remove();layer=null;}console.warn('달력 WebGL 효과를 실행할 수 없습니다.',error);}
 }
 function previewYear(value){year=clampYear(value);render();}
 function stopEdgeDrag(){if(edgeAnimation)cancelAnimationFrame(edgeAnimation);edgeAnimation=0;}
 function edgeFrame(now){edgeAnimation=0;if(!drag||!drag.edge)return;const elapsed=Math.max(0,Math.min(64,now-drag.edgeAt));drag.edgeAt=now;drag.offset+=drag.edge*1200*elapsed/1000;previewYear(drag.year+dragYears(drag.lastX-drag.x)+drag.offset);edgeAnimation=requestAnimationFrame(edgeFrame);}
 function updateEdgeDrag(x){if(!drag)return;drag.lastX=x;drag.edge=x<=3?-1:x>=window.innerWidth-3?1:0;if(!drag.edge)stopEdgeDrag();else if(!edgeAnimation){drag.edgeAt=performance.now();edgeAnimation=requestAnimationFrame(edgeFrame);}}
 function cancelDrag(){if(!drag)return;year=drag.year;drag=null;stopEdgeDrag();render();}
 function renderSettings(root){const d=document.createElement('details'),s=document.createElement('summary');s.textContent='달력 글리치';d.append(s);for(const [key,label,max,step]of[['intensity','강도',1,.05],['frequency','빈도',60,1],['duration','지속 시간 (초)',10,.1],['range','왜곡 범위',1,.01]]){const row=document.createElement('label'),input=document.createElement('input'),out=document.createElement('output');row.textContent=label+' ';input.type='range';input.min=key==='duration'?.1:0;input.max=max;input.step=step;input.value=config[key];out.textContent=String(config[key]);input.addEventListener('input',()=>{config[key]=Number(input.value);out.textContent=input.value;try{localStorage.setItem('distortio-title-glitch',JSON.stringify(config));}catch{}});row.append(input,out);d.append(row,document.createElement('br'));}root.append(d);}
 function init(){if(typeof Image==='undefined'||typeof requestAnimationFrame==='undefined')return;for(const [name,src] of Object.entries(TITLE_CALENDAR_IMAGES)){const img=new Image();img.src=src;images[name]=img;}
  backdrop=document.createElement('img');backdrop.id='title-backdrop';backdrop.alt='';backdrop.setAttribute('aria-hidden','true');document.getElementById('world-backdrop').append(backdrop);
  art=document.createElement('div');art.id='calendar-art';art.setAttribute('aria-hidden','true');hit=document.createElement('div');hit.id='calendar-hit';hit.tabIndex=0;hit.setAttribute('role','slider');hit.setAttribute('aria-label','연도');hit.setAttribute('aria-valuemin','-9999');hit.setAttribute('aria-valuemax','9999');document.body.append(art,hit);
  hit.addEventListener('pointerdown',e=>{if(e.button!==0||drag)return;drag={x:e.clientX,lastX:e.clientX,year,id:e.pointerId,offset:0,edge:0,edgeAt:0};hit.setPointerCapture(e.pointerId);e.preventDefault();});hit.addEventListener('pointermove',e=>{if(drag&&e.pointerId===drag.id){updateEdgeDrag(e.clientX);previewYear(drag.year+dragYears(e.clientX-drag.x)+drag.offset);}});hit.addEventListener('pointerup',e=>{if(!drag||e.pointerId!==drag.id)return;drag=null;stopEdgeDrag();setYear(year);});hit.addEventListener('pointercancel',cancelDrag);hit.addEventListener('lostpointercapture',cancelDrag);hit.addEventListener('keydown',e=>{if(['ArrowLeft','ArrowRight','Home','End'].includes(e.key)){e.preventDefault();setYear(e.key==='Home'?-9999:e.key==='End'?9999:year+(e.key==='ArrowLeft'?-1:1)*(e.shiftKey?100:1));}});
  switcher=document.createElement('button');switcher.id='title-background-switch';switcher.type='button';switcher.textContent='배경 전환';switcher.setAttribute('aria-controls','title-background-picker');switcher.setAttribute('aria-expanded','false');picker=document.createElement('div');picker.id='title-background-picker';picker.hidden=true;picker.setAttribute('aria-label','발견한 배경');switcher.addEventListener('click',()=>{picker.hidden=!picker.hidden;switcher.setAttribute('aria-expanded',String(!picker.hidden));refreshPicker();});document.body.append(switcher,picker);
  const sync=()=>{const visible=!document.getElementById('title-screen').hidden;if(visible)syncTitle();backdrop.hidden=art.hidden=hit.hidden=switcher.hidden=!visible;if(!visible)picker.hidden=true;if(!visible){cancelDrag();stop();if(band==='ruins')setBackground('ruins');}};new MutationObserver(sync).observe(document.getElementById('title-screen'),{attributes:true,attributeFilter:['hidden']});window.addEventListener('blur',cancelDrag);window.addEventListener('resize',layout);setBackground(band);render();sync();
 }
 init();return {setYear,selectBackground,titleName,syncTitle,classify,clampYear,dragYears,renderSettings,get year(){return year;},get config(){return {...config};},get discovered(){return [...discovered];}};
})();
