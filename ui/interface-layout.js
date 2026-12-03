'use strict';
const InterfaceLayout=(()=>{
 const key='distortio-interface-layout-v1';
 const targets=[
  ['title','게임 제목','#game-title'],['subtitle','부제','#title-screen .subtitle'],['intro','타이틀 소개','#title-screen .intro'],['menu','타이틀 메뉴','#title-screen .menu'],['background','배경 전환','#title-background-switch'],
  ['paper','인트로 양피지','#creator-screen:not([data-book="true"])'],['sono','소노','#creator-sono-outside'],['book','캐릭터 설정 책','#creator-book'],['mirror','외형 거울','#creator-mirror'],['summary','특성 합계','#trait-summary-dock'],['creatorHeader','인물 설정 상단','#creator-header'],['creatorToolbar','인물 설정 메뉴','.creation-book-toolbar'],
  ['gameHeader','게임 상단','#game-screen .game-header'],['character','캐릭터 정보','#game-screen .character-panel'],['utility','정보 메뉴','#game-screen .utility-panel'],['story','이벤트 본문과 선택지','#game-screen .story-panel'],['battle','전투','#battle-panel'],['shop','상점','#shop-panel'],['craft','제작','#craft-panel'],['runes','룬 대장간','#rune-panel'],['settings','설정 메뉴','.settings-tab'],['cooking','조리대','#cooking-dock']
 ];
 const clone=v=>JSON.parse(JSON.stringify(v));
 const defaults=()=>({x:0,y:0,sx:1,sy:1});
 const limit=(v,min,max)=>Math.max(min,Math.min(max,v));
 function validate(data){
  if(!data||data.version!==1||!data.elements||typeof data.elements!=='object'||Array.isArray(data.elements))throw Error('지원하지 않는 배치 파일입니다.');
  const clean={};for(const[id]of targets){const v=data.elements[id];if(v===undefined)continue;if(!v||!['x','y','sx','sy'].every(k=>typeof v[k]==='number'&&Number.isFinite(v[k])))throw Error('위치나 크기 값이 올바르지 않습니다.');if(Math.abs(v.x)>10000||Math.abs(v.y)>10000||v.sx<.1||v.sx>4||v.sy<.1||v.sy>4)throw Error('위치는 -10000부터 10000, 크기는 10부터 400퍼센트까지 가능합니다.');clean[id]={x:v.x,y:v.y,sx:v.sx,sy:v.sy};}return clean;
 }
 function resizeFrom(start,dx,dy,w,h,locked){const sx=limit(start.sx*(w+dx)/Math.max(1,w),.1,4),sy=limit(start.sy*(h+dy)/Math.max(1,h),.1,4);if(!locked)return {...start,sx,sy};const factor=Math.abs(dx/Math.max(w,1))>=Math.abs(dy/Math.max(h,1))?sx/start.sx:sy/start.sy;const safe=limit(factor,Math.max(.1/start.sx,.1/start.sy),Math.min(4/start.sx,4/start.sy));return {...start,sx:start.sx*safe,sy:start.sy*safe};}
 let layout={},saved={},editing=false,selected='',drag=null,frame=0,root,style,select,status,fields={},boxes=new Map(),locked=true;
 try{layout=validate(JSON.parse(localStorage.getItem(key)||'{"version":1,"elements":{}}'));}catch{}
 saved=clone(layout);
 function apply(){if(!style){style=document.createElement('style');style.id='interface-layout-style';document.head.append(style);}style.textContent=targets.filter(([id])=>layout[id]).map(([id,,selector])=>{const v=layout[id];return 'body '+selector+'{translate:'+v.x+'px '+v.y+'px!important;scale:'+v.sx+' '+v.sy+'!important;transform-origin:0 0!important;}';}).join('\n');}
 function visible(el){return !!el&&el.getClientRects().length>0&&getComputedStyle(el).visibility!=='hidden';}
 function element(id){return document.querySelector(targets.find(t=>t[0]===id)?.[2]||':not(*)');}
 function message(text){status.textContent=text;}
 function sync(){const v=layout[selected]||defaults();for(const[k,f]of Object.entries(fields))f.value=String(k==='sx'||k==='sy'?Math.round(v[k]*10000)/100:Math.round(v[k]));select.value=selected;}
 function choose(id){selected=id;sync();}
 function save(){try{localStorage.setItem(key,JSON.stringify({version:1,elements:layout}));saved=clone(layout);message('저장했습니다. 다음 실행에도 이 배치를 사용합니다.');return true;}catch{message('브라우저에 저장하지 못했습니다. JSON 내보내기로 보관하세요.');return false;}}
 function end(commit){if(commit&&!save())return;layout=clone(saved);apply();editing=false;cancelAnimationFrame(frame);root.remove();boxes.clear();document.body.classList.remove('interface-layout-editing');for(const id of ['title-screen','creator-screen','game-screen'])document.getElementById(id).hidden=true;document.getElementById('settings-screen').hidden=false;renderSettings();}
 function btn(text,action){const b=document.createElement('button');b.type='button';b.textContent=text;b.addEventListener('click',action);return b;}
 function field(label,k){const l=document.createElement('label'),input=document.createElement('input');l.textContent=label;input.type='number';input.step=k==='sx'||k==='sy'?'1':'1';input.min=k==='sx'||k==='sy'?'10':'-10000';input.max=k==='sx'||k==='sy'?'400':'10000';input.addEventListener('input',()=>{if(!selected||!Number.isFinite(input.valueAsNumber))return;const before=layout[selected]||defaults(),v={...before};if(k==='sx'||k==='sy'){const next=limit(input.valueAsNumber/100,.1,4);if(locked){const factor=limit(next/before[k],Math.max(.1/before.sx,.1/before.sy),Math.min(4/before.sx,4/before.sy));v.sx*=factor;v.sy*=factor;}else v[k]=next;}else v[k]=limit(input.valueAsNumber,-10000,10000);layout[selected]=v;apply();for(const other of ['sx','sy'])if(other!==k)fields[other].value=String(Math.round(v[other]*10000)/100);});fields[k]=input;l.append(input);return l;}
 function exportFile(){const blob=new Blob([JSON.stringify({version:1,elements:layout},null,2)],{type:'application/json'}),url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download='distortio-interface-layout.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);message('현재 배치를 JSON 파일로 내보냈습니다.');}
 async function importFile(file){try{if(!file)return;if(file.size>1000000)throw Error('배치 파일이 너무 큽니다.');const next=validate(JSON.parse(await file.text()));layout=next;apply();sync();message('파일을 적용했습니다. 저장을 누르면 유지됩니다.');}catch(e){message('불러오기 실패: '+e.message);}}
 function start(){
  if(editing)return;editing=true;saved=clone(layout);selected='';fields={};document.getElementById('settings-screen').hidden=true;document.getElementById(settingsReturn||'title-screen').hidden=false;if(settingsReturn==='creator-screen')renderCreator();document.body.classList.add('interface-layout-editing');
  root=document.createElement('div');root.id='interface-layout-editor';root.setAttribute('aria-label','인터페이스 편집');
  const shield=document.createElement('div');shield.className='layout-shield';root.append(shield);
  const panel=document.createElement('section');panel.className='layout-tools';panel.setAttribute('aria-label','배치 편집 도구');const heading=document.createElement('h2');heading.textContent='인터페이스 편집';panel.append(heading);
  const help=document.createElement('p');help.textContent='테두리를 끌어 이동하고 오른쪽 아래 손잡이로 크기를 바꾸세요. 편집 중에는 게임 입력과 전투가 멈춥니다.';panel.append(help);
  select=document.createElement('select');select.setAttribute('aria-label','편집할 인터페이스');select.addEventListener('change',()=>{choose(select.value);element(selected)?.scrollIntoView({block:'center',inline:'center'});});panel.append(select);
  const grid=document.createElement('div');grid.className='layout-fields';grid.append(field('가로 위치', 'x'),field('세로 위치','y'),field('가로 크기 (%)','sx'),field('세로 크기 (%)','sy'));panel.append(grid);
  const lock=document.createElement('label'),checkbox=document.createElement('input');checkbox.type='checkbox';checkbox.checked=locked;checkbox.addEventListener('change',()=>locked=checkbox.checked);lock.append(checkbox,document.createTextNode(' 비율 유지'));panel.append(lock);
  const actions=document.createElement('div');actions.className='layout-actions';actions.append(btn('선택 초기화',()=>{delete layout[selected];apply();sync();message('선택한 요소를 초기화했습니다.');}),btn('전체 초기화',()=>{layout={};apply();sync();message('기본 배치를 적용했습니다. 저장 전에는 취소할 수 있습니다.');}),btn('저장',save),btn('JSON 내보내기',exportFile));
  const input=document.createElement('input');input.type='file';input.accept='.json,application/json';input.hidden=true;input.addEventListener('change',()=>{importFile(input.files?.[0]);input.value='';});actions.append(btn('JSON 불러오기',()=>input.click()),input,btn('저장하고 닫기',()=>end(true)),btn('취소 / 닫기',()=>end(false)));panel.append(actions);
  status=document.createElement('p');status.setAttribute('role','status');panel.append(status);const fold=btn('도구 접기',()=>{panel.classList.toggle('folded');fold.textContent=panel.classList.contains('folded')?'도구 펼치기':'도구 접기';});panel.append(fold);root.append(panel);document.body.append(root);
  for(const[id,label]of targets){const box=document.createElement('div');box.className='layout-box';box.dataset.target=id;const title=document.createElement('span');title.textContent=label;box.append(title);const handle=document.createElement('span');handle.className='layout-resize';handle.setAttribute('aria-hidden','true');box.append(handle);
   box.addEventListener('pointerdown',e=>{if(e.button!==0)return;e.preventDefault();choose(id);const r=element(id).getBoundingClientRect();drag={id,pointer:e.pointerId,x:e.clientX,y:e.clientY,initial:{...(layout[id]||defaults())},w:r.width,h:r.height,resize:e.target===handle};box.setPointerCapture(e.pointerId);});
   box.addEventListener('pointermove',e=>{if(!drag||drag.id!==id||drag.pointer!==e.pointerId)return;const dx=e.clientX-drag.x,dy=e.clientY-drag.y;layout[id]=drag.resize?resizeFrom(drag.initial,dx,dy,drag.w,drag.h,locked):{...drag.initial,x:limit(drag.initial.x+dx,-10000,10000),y:limit(drag.initial.y+dy,-10000,10000)};apply();sync();});
   const release=()=>{drag=null;};box.addEventListener('pointerup',release);box.addEventListener('pointercancel',release);boxes.set(id,box);root.append(box);
  }
  function tick(){if(!editing)return;const current=targets.filter(([id])=>visible(element(id)));const ids=current.map(t=>t[0]);if(select.dataset.ids!==ids.join(',')){select.replaceChildren(...current.map(([id,label])=>{const o=document.createElement('option');o.value=id;o.textContent=label;return o;}));select.dataset.ids=ids.join(',');if(!ids.includes(selected))choose(ids[0]||'');select.value=selected;}
   for(const[id,box]of boxes){const el=element(id);box.hidden=!visible(el);if(box.hidden)continue;const r=el.getBoundingClientRect();Object.assign(box.style,{left:r.left+'px',top:r.top+'px',width:r.width+'px',height:r.height+'px'});box.dataset.selected=String(id===selected);}
   frame=requestAnimationFrame(tick);
  }apply();tick();message('배치는 저장 버튼으로 보관합니다. Esc는 취소, Ctrl+Alt+I는 편집 열기입니다.');
 }
 function renderSettingsButton(root){root.append(btn('인터페이스 위치 / 크기 편집',start));}
 if(typeof document.addEventListener==='function'){document.addEventListener('DOMContentLoaded',apply);document.addEventListener('keydown',e=>{if(editing&&e.key==='Escape'){e.preventDefault();end(false);}else if(e.ctrlKey&&e.altKey&&e.key.toLowerCase()==='i'){e.preventDefault();if(!editing){if(!settingsOpen)toggleSettings();start();}}});}
 return {validate,resizeFrom,renderSettingsButton,start};
})();
