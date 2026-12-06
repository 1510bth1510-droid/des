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
  const edge=19*scale,cap=64*scale,base=64*scale,mid=26*scale;
  const xs=[0,edge,width-edge],ys=[0,cap,height-cap],ws=[edge,width-2*edge,edge],hs=[cap,height-2*cap,cap];
  // The supplied middle-left and middle-right files contain the opposite side.
  const files=[['top_left','top_middle','top_right'],['middle_right','middle_middle','middle_left'],['bottom_left','bottom_middle','bottom_right']];
  const sx=[0,19,45],defs=[],rects=[];
  for(let row=0;row<3;row++)for(let col=0;col<3;col++){
   const id='paper-'+row+'-'+col,tw=col===1?mid:edge,th=row===1?base:cap,sourceY=0;
   defs.push('<pattern id="'+id+'" patternUnits="userSpaceOnUse" x="'+xs[col]+'" y="'+ys[row]+'" width="'+tw+'" height="'+th+'" viewBox="0 0 '+tw+' '+th+'"><image href="assets/background_'+files[row][col]+'.png" x="'+(-sx[col]*scale)+'" y="'+(-sourceY*scale)+'" width="'+base+'" height="'+base+'" style="image-rendering:pixelated"/></pattern>');
   rects.push('<rect x="'+xs[col]+'" y="'+ys[row]+'" width="'+Math.max(0,ws[col])+'" height="'+Math.max(0,hs[row])+'" fill="url(#'+id+')" stroke="none" shape-rendering="crispEdges"/>');
  }
  return '<defs>'+defs.join('')+'</defs>'+rects.join('');
 }
 const paperImages=new Map();let paperReady=null;
 function ready(){
  if(paperReady)return paperReady;if(typeof Image==='undefined')return Promise.resolve();
  paperReady=new Promise(resolve=>{const img=new Image();paperImages.set('sheet',img);let finished=false;
   const finish=()=>{if(finished)return;finished=true;clearTimeout(timer);resolve();schedule();};
   const timer=setTimeout(finish,8000);img.onload=finish;img.onerror=finish;img.src='assets/guide/parchment.png';
  });return paperReady;
 }
 function paintPaper(ctx,width,height){
  ctx.clearRect(0,0,width,height);ctx.imageSmoothingEnabled=false;
  const img=paperImages.get('sheet');if(!img?.complete||!img.naturalWidth)return;
  const source=[0,16,48],sizes=[16,32,16],xs=[0,16,width-16],ys=[0,16,height-16],ws=[16,width-32,16],hs=[16,height-32,16];
  for(let row=0;row<3;row++)for(let col=0;col<3;col++)for(let y=0;y<hs[row];y+=sizes[row])for(let x=0;x<ws[col];x+=sizes[col]){
   const w=Math.min(sizes[col],ws[col]-x),h=Math.min(sizes[row],hs[row]-y);
   ctx.drawImage(img,source[col],source[row],w,h,xs[col]+x,ys[row]+y,w,h);
  }
 }
 function renderPaperArt(el,m){
  if(typeof document.createElementNS!=='function')return;
  ready();
  const loaded=[...paperImages.values()].filter(img=>img.complete&&img.naturalWidth).length;
  const height=el.getBoundingClientRect().height,nativeWidth=Math.round(m.size/m.pixelScale),nativeHeight=Math.max(32,Math.ceil(height/m.pixelScale));
  const signature=[nativeWidth,nativeHeight,loaded].join(':');let canvas=el.querySelector(':scope > .pixel-paper-art');
  if(canvas?.dataset.signature===signature)return;
  if(canvas?.tagName!=='CANVAS'){canvas?.remove();canvas=document.createElement('canvas');canvas.classList.add('pixel-paper-art');canvas.setAttribute('aria-hidden','true');el.prepend(canvas);}
  canvas.width=nativeWidth;canvas.height=nativeHeight;canvas.dataset.signature=signature;canvas.dataset.pixelScale=String(m.pixelScale);
  paintPaper(canvas.getContext('2d'),nativeWidth,nativeHeight);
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
  frame(images['title_option_left.png'],rect.left,rect.top,cap,rect.height);
  frame(images['title_option_middle.png'],rect.left+cap,rect.top,rect.width-2*cap,rect.height);
  frame(images['title_option_right.png'],rect.right-cap,rect.top,cap,rect.height);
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
 return {paperMetrics,paperMarkup,choiceMetrics,update,paintButton,paintPaper,ready};
})();
