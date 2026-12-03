'use strict';
// Uniform integer scaling keeps the source pixel grid and both endcaps aligned.
const PixelPanels=(()=>{
 const papers='#creator-screen, #game-screen .story-panel';
 const choices='#title-screen .menu button, #title-background-switch, #title-background-picker button, #choices button, #library-scene-choices button, #library-open-book';
 let queued=false;
 function paperMetrics(available){const scale=Math.max(1,Math.floor(available/64));return {scale,size:scale*64,cap:scale*8,pixelScale:scale/2};}
 function choiceMetrics(height,width=Infinity){const scale=width<384?2:4;return {scale,height:Math.max(16*scale,Math.ceil(height/scale)*scale),tile:18*scale};}
 function visible(el){return el.getClientRects().length>0;}
 function update(){
  queued=false;
  for(const el of document.querySelectorAll(papers)){
   if(!visible(el))continue;
   const parent=el.parentElement,style=getComputedStyle(parent);
   let available=parent.clientWidth-parseFloat(style.paddingLeft||0)-parseFloat(style.paddingRight||0);
   if(el.id==='creator-screen'){
    available=Math.min(el.dataset.book==='true'?1664:1152,available);
   }
   if(available<=0)continue;
   const m=paperMetrics(available);
   el.style.setProperty('--paper-scale',String(m.scale));
   el.style.setProperty('--paper-pixel-scale',String(m.pixelScale));
   el.style.setProperty('--paper-size',m.size+'px');
   el.style.setProperty('--paper-cap',m.cap+'px');
   // The image replaces the sheet itself; old CSS shorthands cannot clear it.
   el.style.setProperty('background-color','transparent','important');
   el.style.setProperty('background-image','none','important');
   if(el.dataset.book!=='true')renderPaperArt(el,m);
   if(el.id==='creator-screen'){parent.style.setProperty('--creator-paper-width',m.size+'px');if(el.dataset.book==='true'&&typeof CreatorBook!=='undefined')CreatorBook.resize();}
  }
  for(const el of document.querySelectorAll(choices)){
   if(!visible(el))continue;
   if(!el.querySelector(':scope > .pixel-button-art')){
    const art=document.createElement('span');art.className='pixel-button-art';art.setAttribute('aria-hidden','true');
    for(const side of ['left','middle','right']){const tile=document.createElement('span');tile.className='pixel-button-'+side;art.append(tile);}
    el.append(art);
   }
   const scale=el.getBoundingClientRect().width<384?2:4;
   el.style.setProperty('--choice-height',16*scale+'px');
   el.style.setProperty('--choice-cap',18*scale+'px');
   el.style.setProperty('--choice-border',7*scale+'px');
   const m=choiceMetrics(el.getBoundingClientRect().height,el.getBoundingClientRect().width);
   el.style.setProperty('--choice-height',m.height+'px');
  }
  if(typeof alignLibraryPortrait==='function')alignLibraryPortrait();
 }
 function paperMarkup(width,height,scale){
  const edge=19*scale,cap=16*scale,base=64*scale,mid=26*scale;
  const xs=[0,edge,width-edge],ys=[0,cap,height-cap],ws=[edge,width-2*edge,edge],hs=[cap,height-2*cap,cap];
  // The supplied middle-left and middle-right files contain the opposite side.
  const files=[['top_left','top_middle','top_right'],['middle_right','middle_middle','middle_left'],['bottom_left','bottom_middle','bottom_right']];
  const sx=[0,19,45],defs=[],rects=['<rect width="'+width+'" height="'+height+'" fill="#e8ddbf" stroke="none"/>'];
  for(let row=0;row<3;row++)for(let col=0;col<3;col++){
   const id='paper-'+row+'-'+col,tw=col===1?mid:edge,th=row===1?base:cap,sourceY=row===2?48:0;
   defs.push('<pattern id="'+id+'" patternUnits="userSpaceOnUse" x="'+xs[col]+'" y="'+ys[row]+'" width="'+tw+'" height="'+th+'" viewBox="0 0 '+tw+' '+th+'"><image href="assets/background_'+files[row][col]+'.webp" x="'+(-sx[col]*scale)+'" y="'+(-sourceY*scale)+'" width="'+base+'" height="'+base+'" style="image-rendering:pixelated"/></pattern>');
   rects.push('<rect x="'+xs[col]+'" y="'+ys[row]+'" width="'+Math.max(0,ws[col])+'" height="'+Math.max(0,hs[row])+'" fill="url(#'+id+')" stroke="none" shape-rendering="crispEdges"/>');
  }
  return '<defs>'+defs.join('')+'</defs>'+rects.join('');
 }
 let paperSequence=0;
 function renderPaperArt(el,m){
  if(typeof document.createElementNS!=='function')return;
  const height=el.getBoundingClientRect().height,signature=[m.size,height,m.pixelScale].join(':');
  let svg=el.querySelector(':scope > .pixel-paper-art');
  if(svg?.dataset.signature===signature)return;
  if(!svg){svg=document.createElementNS('http://www.w3.org/2000/svg','svg');svg.classList.add('pixel-paper-art');svg.setAttribute('aria-hidden','true');svg.dataset.paperId=String(++paperSequence);el.prepend(svg);}
  svg.dataset.signature=signature;svg.setAttribute('viewBox','0 0 '+m.size+' '+height);svg.setAttribute('preserveAspectRatio','none');
  const prefix='paper-'+svg.dataset.paperId+'-';svg.innerHTML=paperMarkup(m.size,height,m.pixelScale).replaceAll('paper-',prefix);
 }
 function schedule(){if(queued)return;queued=true;requestAnimationFrame(update);}
 function paintButton(ctx,rect,images){
  const scale=rect.width<384?2:4,cap=18*scale,edge=7*scale;
  const frame=(img,x,y,width,height)=>{
   if(!img?.complete||!img.naturalWidth||width<=0||height<=0)return;
   const sw=[7,4,7],sh=[7,2,7],dw=[edge,Math.max(0,width-2*edge),edge],dh=[edge,Math.max(0,height-2*edge),edge];
   let sy=0,dy=y;
   for(let row=0;row<3;row++){let sx=0,dx=x;for(let col=0;col<3;col++){
    const stepX=col===1?4*scale:dw[col],stepY=row===1?2*scale:dh[row];
    if(dw[col]>0&&dh[row]>0){ctx.save();ctx.beginPath();ctx.rect(dx,dy,dw[col],dh[row]);ctx.clip();for(let yy=0;yy<dh[row];yy+=stepY)for(let xx=0;xx<dw[col];xx+=stepX)ctx.drawImage(img,sx,sy,sw[col],sh[row],dx+xx,dy+yy,stepX,stepY);ctx.restore();}
    sx+=sw[col];dx+=dw[col];
   }sy+=sh[row];dy+=dh[row];}
  };
  frame(images['title_option_left.webp'],rect.left,rect.top,cap,rect.height);
  frame(images['title_option_middle.webp'],rect.left+cap,rect.top,rect.width-2*cap,rect.height);
  frame(images['title_option_right.webp'],rect.right-cap,rect.top,cap,rect.height);
 }
 function init(){
  if(typeof requestAnimationFrame!=='function'||typeof MutationObserver!=='function')return;
  new MutationObserver(records=>{if(records.some(r=>r.type!=='attributes'||['hidden','data-stage'].includes(r.attributeName)))schedule();}).observe(document.body,{childList:true,subtree:true,characterData:true,attributes:true,attributeFilter:['hidden','data-stage']});
  window.addEventListener('resize',schedule);
  if(typeof ResizeObserver==='function'&&document.querySelector('.content-column')){
   const widths=new WeakMap();new ResizeObserver(entries=>{for(const e of entries){const w=e.contentRect.width;if(widths.get(e.target)!==w){widths.set(e.target,w);schedule();}}}).observe(document.querySelector('.content-column'));
  }
  document.fonts?.ready.then(schedule);schedule();
 }
 if(typeof document.addEventListener==='function')document.addEventListener('DOMContentLoaded',init);
 return {paperMetrics,paperMarkup,choiceMetrics,update,paintButton};
})();
