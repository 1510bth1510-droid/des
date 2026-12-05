const fs=require('fs'),vm=require('vm'),assert=require('assert');
const {create}=require('./harness.cjs');
const game=create();
game.run(`draft=newTestDraft();commitCharacter();showGame();renderCharacter();
 const fields=['adventure','smith','chef','baker','pastryChef','brewer','preserver','restaurateur'];
 for(const field of fields){
  const select=$('fame-text').children[0];assert.equal(select.children.length,8);
  select.value=field;select.fire('change');assert.equal(player.displayedLevel,field);
  assert.equal($('fame-text').children[0].value,field);assert($('fame-text').textContent.includes('경험치'));
 }
`);
(async()=>{
 const context={Math,Promise,setTimeout,clearTimeout,requestAnimationFrame(){},document:{addEventListener(){}},Image:class{
  set src(value){this.complete=true;this.naturalWidth=64;queueMicrotask(()=>this.onload());}
 }};
 vm.createContext(context);vm.runInContext(fs.readFileSync(__dirname+'/../ui/pixel-panels.js','utf8')+';this.panels=PixelPanels;',context);
 await context.panels.ready();
 for(const height of [128,129,193,264]){
  const width=128,cells=new Uint8Array(width*height);let smoothing=true;
  const ctx={clearRect(){},set imageSmoothingEnabled(value){smoothing=value;},drawImage(img,sx,sy,sw,sh,x,y,w,h){
   for(const n of [sx,sy,sw,sh,x,y,w,h])assert(Number.isInteger(n));
   assert(x>=0&&y>=0&&x+w<=width&&y+h<=height);
   for(let yy=y;yy<y+h;yy++)for(let xx=x;xx<x+w;xx++)cells[yy*width+xx]++;
  }};
  context.panels.paintPaper(ctx,width,height);
  assert(!smoothing);assert(cells.every(n=>n===1),'Each native pixel must be drawn exactly once without seams');
 }
 console.log('PASS: all eight level selections and seamless native-pixel paper coverage');
})().catch(e=>{console.error(e);process.exitCode=1;});
