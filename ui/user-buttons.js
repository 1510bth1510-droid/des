'use strict';
// Every decorative control uses a rectangle from the user's original sprite sheets.
const UserButtons=(()=>{
 const selector='button,summary,[role="button"],a.button';
 let imagePromise=null,introQueued=false;
 const introImages={};
 const introSelector='#library-scene-choices button,#library-open-book';
 function ready(){
  if(imagePromise)return imagePromise;if(typeof ScreenLoading==='undefined')return Promise.resolve();
  const script=document.querySelector('script[src*="ui/user-buttons.js"]');if(!script)return Promise.resolve();
  const base=new URL('../assets/guide/',script.src),names=['button-normal','button-hover','button-active','button2-normal','button2-hover','button2-active','choice-normal','choice-hover','choice-active','card-normal','card-active','list-button','settings','background-switch'];
  for(const state of ['normal','hover','active']){const image=new Image();introImages[state]=image;image.onload=scheduleIntro;image.src=new URL('choice-'+state+'.png?v=user-buttons-v2-20261206',base).href;}
  imagePromise=Promise.allSettled(names.map(name=>ScreenLoading.preload(new URL(name+'.png?v=user-buttons-v2-20261206',base).href)));return imagePromise;
 }
 function introMetrics(width,height,pixelScale){
  const scale=Math.max(1,Math.min(Math.floor(pixelScale),Math.floor(width/28)));
  return {scale,width:Math.max(28,Math.floor(width/scale)),height:Math.max(16,Math.ceil(64/scale),Math.ceil(height/scale))};
 }
 function paintIntro(ctx,image,width,height){
  ctx.clearRect(0,0,width,height);ctx.imageSmoothingEnabled=false;
  if(!image?.complete||!image.naturalWidth)return;
  const sourceX=[0,14,21],sourceY=[0,8,9],sourceSize=[7,1,7],xs=[0,7,width-7],ys=[0,7,height-7],ws=[7,width-14,7],hs=[7,height-14,7];
  for(let y=0;y<3;y++)for(let x=0;x<3;x++)ctx.drawImage(image,sourceX[x],sourceY[y],sourceSize[x],sourceSize[y],xs[x],ys[y],ws[x],hs[y]);
 }
 function updateIntro(){
  introQueued=false;if(typeof document.querySelector!=='function')return;
  const paper=document.getElementById('creator-screen');if(!paper||!paper.getClientRects().length)return;
  const buttons=[...document.querySelectorAll(introSelector)].filter(el=>el.getClientRects().length&&el.dataset.introPixelChoice==='true');if(!buttons.length)return;
  const paperScale=Number(getComputedStyle(paper).getPropertyValue('--paper-pixel-scale'))||1;
  const shared=Math.max(1,Math.min(Math.floor(paperScale),...buttons.map(el=>Math.floor(el.getBoundingClientRect().width/28))));
  for(const el of buttons){
   el.style.setProperty('--intro-choice-pixel',shared+'px');el.style.setProperty('min-height',Math.max(64,16*shared)+'px','important');el.style.setProperty('height','auto','important');
   const rect=el.getBoundingClientRect(),m=introMetrics(rect.width,rect.height,shared);el.style.setProperty('height',m.height*m.scale+'px','important');el.dataset.pixelScale=String(m.scale);
   const signature=[m.width,m.height,m.scale,...Object.values(introImages).map(img=>Number(img.complete&&!!img.naturalWidth))].join(':');
   for(const canvas of el.querySelectorAll(':scope > .user-button-art > canvas')){
    canvas.style.width=m.width*m.scale+'px';canvas.style.height=m.height*m.scale+'px';canvas.style.left=Math.floor((rect.width-m.width*m.scale)/2)+'px';
    if(canvas.dataset.signature===signature)continue;canvas.width=m.width;canvas.height=m.height;canvas.dataset.signature=signature;paintIntro(canvas.getContext('2d'),introImages[canvas.dataset.state],m.width,m.height);
   }
  }
 }
 function scheduleIntro(){if(introQueued||typeof requestAnimationFrame!=='function')return;introQueued=true;requestAnimationFrame(updateIntro);}
 let introObserver=null;
 function mountIntro(el,art){
  if(!el.matches(introSelector))return;el.dataset.introPixelChoice='true';
  for(const state of ['normal','hover','active']){const canvas=document.createElement('canvas');canvas.dataset.state=state;canvas.setAttribute('aria-hidden','true');art.append(canvas);}
  if(typeof ResizeObserver==='function'){introObserver||=new ResizeObserver(scheduleIntro);introObserver.observe(el);}
  scheduleIntro();
 }
 const textOnly=new Set(['library-skip','creator-book-prev','creator-book-next']);
 function classify(el){
  if(el.matches('.body-part,.atlas-pin'))return 'hit-area';
  if(el.matches('.creator-book-mark'))return 'supplied-image';
  if(textOnly.has(el.id))return 'text';
  if(el.id==='settings-button'||el.id==='guide-settings')return 'settings';
  if(el.id==='title-background-switch')return 'background-switch';
  if(el.id==='guide-level'||el.tagName==='SUMMARY')return 'list';
  if(el.matches('.cyoa-card,.fighter-card,[role="button"].trait-card'))return 'card';
  if(el.matches('#choices button,#library-scene-choices button,#library-open-book'))return 'choice';
  if(el.matches('#guide-board .guide-slot'))return document.body.classList.contains('guide-mobile')?'compact':'frame';
  if(el.matches('.small-button,dialog button,#settings-screen button,#interface-layout-editor button,#cooking-dock button')||el.closest('header,.creation-book-toolbar'))return 'compact';
  return 'standard';
 }
 function apply(el){
  const kind=classify(el),plain=['hit-area','text','frame','supplied-image'].includes(kind);if(el.dataset.userButton===kind&&(plain||el.querySelector(':scope > .user-button-art')))return;
  el.dataset.userButton=kind;
  // Old CSS, including inline editor styles, cannot draw a second button skin.
  if(kind==='hit-area')return;
  if(['settings','background-switch'].includes(kind))el.style.setProperty('font-size','0','important');
  for(const [name,value]of Object.entries({'border':'0','border-image':'none','border-radius':'0','background-color':'transparent','background-image':'none','box-shadow':'none','filter':'none','text-shadow':'none','outline':'none','opacity':'1'}))el.style.setProperty(name,value,'important');
  el.querySelectorAll(':scope > .pixel-button-art,:scope > .user-button-art').forEach(n=>n.remove());
  if(['text','frame','supplied-image'].includes(kind))return;
  if(getComputedStyle(el).position==='static')el.style.setProperty('position','relative','important');
  const art=document.createElement('span');art.className='user-button-art';art.setAttribute('aria-hidden','true');el.append(art);mountIntro(el,art);
 }
 function refresh(root=document){
  if(root.nodeType===1&&root.matches(selector))apply(root);
  root.querySelectorAll?.(selector).forEach(apply);
 }
 function init(){
  if(typeof document.querySelectorAll!=='function'||typeof MutationObserver!=='function')return;
  refresh();ready();window.addEventListener('resize',scheduleIntro);
  new MutationObserver(records=>{
   for(const record of records){
    if(record.type==='attributes'){scheduleIntro();if(record.target===document.body)refresh();else if(record.target.matches(selector))apply(record.target);}
    else {if(record.target.nodeType===1&&record.target.matches(selector))apply(record.target);for(const node of record.addedNodes)if(node.nodeType===1)refresh(node);scheduleIntro();}
   }
  }).observe(document.body,{childList:true,subtree:true,attributes:true,attributeFilter:['class','role','hidden','data-stage']});
 }
 if(typeof document.addEventListener==='function')document.addEventListener('DOMContentLoaded',init);
 return {classify,refresh,ready,introMetrics,paintIntro,updateIntro};
})();
