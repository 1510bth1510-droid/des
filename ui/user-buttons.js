'use strict';
// Every decorative control uses a rectangle from the user's original sprite sheets.
const UserButtons=(()=>{
 const selector='button,summary,[role="button"],a.button';
 let imagePromise=null;
 function ready(){
  if(imagePromise)return imagePromise;if(typeof ScreenLoading==='undefined')return Promise.resolve();
  const script=document.querySelector('script[src*="ui/user-buttons.js"]');if(!script)return Promise.resolve();
  const base=new URL('../assets/guide/',script.src),names=['button-normal','button-hover','button-active','button2-normal','button2-hover','button2-active','choice-normal','choice-hover','choice-active','card-normal','card-active','list-button','settings','background-switch'];
  imagePromise=Promise.allSettled(names.map(name=>ScreenLoading.preload(new URL(name+'.png?v=user-buttons-v2-20261206',base).href)));return imagePromise;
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
  const kind=classify(el);if(el.dataset.userButton===kind)return;
  el.dataset.userButton=kind;
  // Old CSS, including inline editor styles, cannot draw a second button skin.
  if(kind==='hit-area')return;
  if(['settings','background-switch'].includes(kind))el.style.setProperty('font-size','0','important');
  for(const [name,value]of Object.entries({'border':'0','border-image':'none','border-radius':'0','background-color':'transparent','background-image':'none','box-shadow':'none','filter':'none','text-shadow':'none','outline':'none','opacity':'1'}))el.style.setProperty(name,value,'important');
  el.querySelectorAll(':scope > .pixel-button-art,:scope > .user-button-art').forEach(n=>n.remove());
  if(['text','frame','supplied-image'].includes(kind))return;
  if(getComputedStyle(el).position==='static')el.style.setProperty('position','relative','important');
  const art=document.createElement('span');art.className='user-button-art';art.setAttribute('aria-hidden','true');el.append(art);
 }
 function refresh(root=document){
  if(root.nodeType===1&&root.matches(selector))apply(root);
  root.querySelectorAll?.(selector).forEach(apply);
 }
 function init(){
  if(typeof document.querySelectorAll!=='function'||typeof MutationObserver!=='function')return;
  refresh();ready();
  new MutationObserver(records=>{
   for(const record of records){
    if(record.type==='attributes'){if(record.target===document.body)refresh();else if(record.target.matches(selector))apply(record.target);}
    else for(const node of record.addedNodes)if(node.nodeType===1)refresh(node);
   }
  }).observe(document.body,{childList:true,subtree:true,attributes:true,attributeFilter:['class','role']});
 }
 if(typeof document.addEventListener==='function')document.addEventListener('DOMContentLoaded',init);
 return {classify,refresh,ready};
})();
