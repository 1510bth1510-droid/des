'use strict';
// The loading surface contains no external art: it can paint before image decoding.
const ScreenLoading=(()=>{
 const tips=[
  '특성은 다음 모험의 출발 조건을 바꿉니다. 장점과 단점을 함께 살펴보세요.',
  '종족을 여러 개 고르면 혼혈로 시작할 수 있습니다. 아종도 함께 고를 수 있습니다.',
  '전투 중 물품을 사용하면 턴을 소모합니다.',
  '새로운 무기술과 마법은 기술서를 읽어 익힐 수 있습니다.',
  '여행을 떠나기 전에는 가방의 여유 공간을 확인하세요.',
  '설정의 인터페이스 편집에서 각 창의 위치와 가로·세로 크기를 바꿀 수 있습니다.'
 ];
 const supported=typeof document.addEventListener==='function';
 const cache=new Map();let active=false,root,previous=-1;
 const paint=()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));
 function preload(url){
  if(!url||url.startsWith('#'))return Promise.resolve();
  const absolute=new URL(url,document.baseURI).href;
  if(cache.has(absolute))return cache.get(absolute);
  const promise=new Promise(resolve=>{const image=new Image();let timer;const done=()=>{clearTimeout(timer);resolve();};timer=setTimeout(()=>{cache.delete(absolute);done();},8000);image.onerror=()=>{cache.delete(absolute);done();};image.onload=()=>{if(image.decode)image.decode().catch(()=>{}).then(done);else done();};image.src=absolute;});
  cache.set(absolute,promise);return promise;
 }
 function visibleAssets(){
  const urls=new Set();
  for(const el of document.querySelectorAll('body *')){
   if(el.closest('#screen-loading')||el.closest('[hidden]')||!el.getClientRects().length)continue;
   const style=getComputedStyle(el);if(style.display==='none'||style.visibility==='hidden')continue;
   if(el.matches('img')){const src=el.currentSrc||el.getAttribute('src');if(src)urls.add(src);}
   for(const match of style.backgroundImage.matchAll(/url\(["']?([^"')]+)["']?\)/g))urls.add(match[1]);
  }
  // SVG pattern images live in <defs>, which have no client rectangle.
  for(const el of document.querySelectorAll('.pixel-paper-art image'))if(!el.closest('[hidden]')){const href=el.getAttribute('href');if(href)urls.add(href);}
  return urls;
 }
 function show(){
  if(!root){root=document.createElement('section');root.id='screen-loading';root.setAttribute('role','status');root.setAttribute('aria-live','polite');root.innerHTML='<div class="loading-content"><p class="loading-label">다음 장을 준비하는 중</p><p id="loading-tip"></p><span class="loading-pixels" aria-hidden="true">···</span></div>';document.body.append(root);}
  let next=Math.floor(Math.random()*tips.length);if(next===previous)next=(next+1)%tips.length;previous=next;
  root.querySelector('#loading-tip').textContent=tips[next];root.hidden=false;document.body.setAttribute('aria-busy','true');
 }
 async function settle(){
  if(typeof UserButtons!=='undefined')await UserButtons.ready();
  if(typeof PixelPanels!=='undefined'){PixelPanels.update();await PixelPanels.ready?.();PixelPanels.update();if(typeof UserButtons!=='undefined')UserButtons.updateIntro();}
  const seen=new Set();
  for(let pass=0;pass<3;pass++){
   await paint();const fresh=[...visibleAssets()].filter(url=>!seen.has(url));
   if(!fresh.length)break;fresh.forEach(url=>seen.add(url));await Promise.allSettled(fresh.map(preload));
  }
 }
 async function run(action){
  if(!supported||active)return action();
  active=true;show();
  try{await paint();const result=await action();await settle();return result;}
  finally{root.hidden=true;document.body.removeAttribute('aria-busy');active=false;}
 }
 if(supported)document.addEventListener('DOMContentLoaded',()=>run(()=>{}));
 return {run,preload,visibleAssets,get active(){return !supported||active;}};
})();
