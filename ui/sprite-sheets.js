'use strict';
const SpriteSheets=(()=>{
 const names={buttons:'buttons.webp',choices:'choices.webp',book:'book.webp',coins:'coins.webp',parchment:'parchment.webp',bars:'bars.webp',frame:'frame.webp'};
 const buttons={
  'button-normal':[0,0,28,16],'button-hover':[0,16,28,16],'button-active':[0,32,28,16],
  'button2-normal':[72,0,28,16],'button2-hover':[72,16,28,16],'button2-active':[72,32,28,16],
  'card-normal':[28,0,22,32],'card-active':[52,0,20,32],
  'list-button':[44,32,28,16],settings:[0,48,16,16],'background-switch':[16,48,24,16]
 };
 const images=new Map(),promises=new Map(),subscribers=new Set();
 const script=typeof document.querySelector==='function'?document.querySelector('script[src*="ui/sprite-sheets.js"]'):null;
 function url(name){return script?new URL('../assets/sheets/'+names[name],script.src).href:'assets/sheets/'+names[name];}
 function load(name){
  if(promises.has(name))return promises.get(name);if(typeof Image==='undefined')return Promise.resolve(null);
  const image=new Image();images.set(name,image);
  const promise=new Promise(resolve=>{let settled=false;const finish=()=>{if(settled)return;settled=true;clearTimeout(timer);resolve(image);for(const listener of subscribers)listener();};const timer=setTimeout(finish,8000);image.onload=finish;image.onerror=finish;image.src=url(name);});promises.set(name,promise);return promise;
 }
 function choice(state){return [0,{normal:0,hover:16,active:32}[state]||0,28,16];}
 function paint(ctx,image,rect,width,height,slice=0){
  ctx.clearRect(0,0,width,height);ctx.imageSmoothingEnabled=false;if(!image?.complete||!image.naturalWidth)return;
  const [sx,sy,sw,sh]=rect;
  if(!slice){
   const scale=Math.min(width/sw,height/sh);
   const w=sw*scale,h=sh*scale;
   ctx.drawImage(image,sx,sy,sw,sh,(width-w)/2,(height-h)/2,w,h);
   return;
  }
  const edge=Math.min(slice,Math.floor(Math.min(sw,sh,width,height)/2));
  const xs=[0,edge,width-edge],ys=[0,edge,height-edge];
  const widths=[edge,width-2*edge,edge],heights=[edge,height-2*edge,edge];
  const sourceX=[sx,sx+edge,sx+sw-edge],sourceY=[sy,sy+edge,sy+sh-edge];
  const tileWidths=[edge,sw-2*edge,edge],tileHeights=[edge,sh-2*edge,edge];
  for(let row=0;row<3;row++)for(let col=0;col<3;col++){
   const tw=tileWidths[col],th=tileHeights[row];
   if(!tw||!th)continue;
   for(let y=0;y<heights[row];y+=th)for(let x=0;x<widths[col];x+=tw){
    const w=Math.min(tw,widths[col]-x),h=Math.min(th,heights[row]-y);
    ctx.drawImage(image,sourceX[col],sourceY[row],w,h,xs[col]+x,ys[row]+y,w,h);
   }
  }
 }
 function icon(name,rect,label=''){
  const canvas=document.createElement('canvas');canvas.width=rect[2];canvas.height=rect[3];canvas.setAttribute('role','img');canvas.setAttribute('aria-label',label);canvas.title=label;
  const draw=()=>{if(typeof canvas.getContext==='function')paint(canvas.getContext('2d'),images.get(name),rect,rect[2],rect[3]);};load(name).then(draw);return canvas;
 }
 return {url,load,image:name=>images.get(name),ready:()=>Promise.allSettled(Object.keys(names).map(load)),subscribe:fn=>subscribers.add(fn),buttons,choice,paint,icon};
})();
