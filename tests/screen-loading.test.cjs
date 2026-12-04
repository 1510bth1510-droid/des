const fs=require('fs'),vm=require('vm'),assert=require('assert');
(async()=>{
 const images=[],timers=new Map();let nextTimer=0,tip='',shown=0;
 const overlay={hidden:true,setAttribute(){},querySelector(){return {set textContent(v){tip=v;shown++;}};}};
 const body={append(){},setAttribute(){},removeAttribute(){}};
 const context={URL,Math,Promise,Image:class{constructor(){images.push(this);}set src(v){this.url=v;}decode(){return Promise.resolve();}},document:{body,baseURI:'https://example.test/game/',addEventListener(){},createElement(){return overlay;},querySelectorAll(){return []; }},getComputedStyle:()=>({}),requestAnimationFrame:fn=>queueMicrotask(fn),setTimeout:fn=>{timers.set(++nextTimer,fn);return nextTimer;},clearTimeout:id=>timers.delete(id)};
 vm.createContext(context);vm.runInContext(fs.readFileSync(__dirname+'/../ui/screen-loading.js','utf8')+';this.loader=ScreenLoading;',context);
 const l=context.loader;
 let finished=false;const p=l.run(()=>l.preload('portrait.png')).then(()=>finished=true);
 await new Promise(setImmediate);assert(l.active);assert(!overlay.hidden);assert(!finished);assert(tip.length>0);
 const duplicate=l.preload('portrait.png');assert.equal(images.length,1);images[0].onload();await duplicate;await p;assert(finished&&overlay.hidden&&!l.active);
 const firstTip=tip;await l.run(()=>{});assert.notEqual(tip,firstTip);assert.equal(shown,2);
 const failed=l.preload('broken.png');images.at(-1).onerror();await failed;const retried=l.preload('broken.png');assert.equal(images.length,3);images.at(-1).onload();await retried;
 const stalled=l.run(()=>l.preload('stalled.png'));await new Promise(setImmediate);for(const fn of [...timers.values()])fn();await stalled;assert(overlay.hidden&&!l.active);
 await assert.rejects(l.run(()=>{throw Error('render error');}),/render error/);assert(overlay.hidden&&!l.active);
 console.log('PASS: tips stay visible through async decoding; cache, failure retry, timeout and render-error recovery');
})().catch(e=>{console.error(e);process.exitCode=1;});
