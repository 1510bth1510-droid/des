const {create,assert}=require('./harness.cjs');
const g=create();
g.run(`
for(const width of [256,320,375,450,704,1152]){
 const p=PixelPanels.paperMetrics(width);assert(Number.isInteger(p.pixelScale));assert.equal(p.size%p.pixelScale,0);
 for(const height of [32,64,101,180]){
  const m=UserButtons.introMetrics(p.size,height,p.pixelScale);
  assert.equal(m.scale,p.pixelScale);assert.equal(m.width*m.scale,p.size);
  assert(m.height>=16);assert(m.height*m.scale>=height);
 }
}
assert.equal(UserButtons.introMetrics(768,64,9).height*9,144);
assert.equal(UserButtons.introMetrics(768,64,9).scale,9);
const coverage=new Uint8Array(85*16),image={complete:true,naturalWidth:28};
const ctx={clearRect(){},set imageSmoothingEnabled(v){assert.equal(v,false);},drawImage(img,sx,sy,sw,sh,x,y,w,h){
 assert.equal(img,image);for(const n of [sx,sy,sw,sh,x,y,w,h])assert(Number.isInteger(n));
 assert.equal(w,sw);assert.equal(h,sh);
 assert(sx>=0&&sy>=0&&sx+sw<=28&&sy+sh<=16);
 for(let yy=y;yy<y+h;yy++)for(let xx=x;xx<x+w;xx++)coverage[yy*85+xx]++;
}};
UserButtons.paintIntro(ctx,image,85,16);assert(coverage.every(n=>n===1));
let placement;
SpriteSheets.paint({clearRect(){},drawImage(...args){placement=args.slice(5)}},image,[0,0,24,16],48,48);
assert.deepEqual(placement,[0,8,48,32]);
`);
console.log('PASS: parchment and choices share integer pixels, source-height minimum, quantized multiline heights and gap-free original-sprite rendering');
