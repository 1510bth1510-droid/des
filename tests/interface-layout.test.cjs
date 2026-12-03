const {create,assert}=require('./harness.cjs');const g=create();
g.run(`
 const valid=InterfaceLayout.validate({version:1,elements:{book:{x:140,y:-25,sx:1.25,sy:.75},injected:{x:0,y:0,sx:1,sy:1}}});
 assert.equal(valid.book.x,140);assert.equal(valid.book.sy,.75);assert(!Object.hasOwn(valid,'injected'));
 for(const bad of [null,{version:2,elements:{}},{version:1,elements:[]},{version:1,elements:{book:{x:Infinity,y:0,sx:1,sy:1}}},{version:1,elements:{book:{x:0,y:0,sx:0,sy:1}}},{version:1,elements:{book:{x:'0',y:0,sx:1,sy:1}}}])assert.throws(()=>InterfaceLayout.validate(bad));
 const original={x:10,y:20,sx:2,sy:1};
 const free=InterfaceLayout.resizeFrom(original,100,100,200,100,false);assert.equal(free.sx,3);assert.equal(free.sy,2);assert.equal(original.sx,2);
 const locked=InterfaceLayout.resizeFrom(original,100,0,200,100,true);assert.equal(locked.sx,3);assert.equal(locked.sy,1.5);assert.equal(locked.sx/locked.sy,2);
 const capped=InterfaceLayout.resizeFrom(original,10000,10000,200,100,true);assert(capped.sx<=4&&capped.sy<=4);assert.equal(capped.sx/capped.sy,2);
 const nested=InterfaceLayout.moveFrom({x:10,y:20,sx:1,sy:1},60,45,{x:2,y:1.5});assert.equal(nested.x,40);assert.equal(nested.y,50);
 const expanded=InterfaceLayout.validate({version:1,elements:{skip:{x:30,y:40,sx:1,sy:1},introChoice2:{x:10,y:5,sx:1.2,sy:.8},eventText:{x:0,y:10,sx:1,sy:1},fallText2:{x:0,y:0,sx:1,sy:1}}});assert.equal(Object.keys(expanded).length,4);
 const tiny=InterfaceLayout.resizeFrom(original,-10000,-10000,200,100,false);assert.equal(tiny.sx,.1);assert.equal(tiny.sy,.1);
`);
console.log('PASS: layout import validation and limits, unknown element rejection, independent resize, preserved aspect ratio and bounds');
