const {create,assert,fs}=require('./harness.cjs');
const g=create();
for(const width of [192,320,450,767,1024,1152]){
 const m=g.run(`PixelPanels.paperMetrics(${width})`);
 assert.equal(m.size%64,0);assert(m.size<=width);assert.equal(m.size/64,m.scale);assert.equal(m.cap,16*m.scale);
}
for(const width of [144,256,320,900])for(const h of [32,56,64,101,320]){
 const m=g.run(`PixelPanels.choiceMetrics(${h},${width})`);
 assert.equal(m.scale,width<384?2:4);assert.equal(m.height%m.scale,0);assert.equal(m.tile/m.scale,18);
}
g.run(`
 globalThis.getComputedStyle=el=>({paddingLeft:'0',paddingRight:'0',gridTemplateColumns:el.columns||'none'});
 const layout=$('creator-layout');layout.clientWidth=1400;layout.columns='288px 1072px 0px';
 const creator=$('creator-screen');creator.id='creator-screen';creator.parentElement=layout;creator.getClientRects=()=>[{}];
 const column=$('test-content-column');column.clientWidth=450;
 const story=$('test-story-panel');story.parentElement=column;story.getClientRects=()=>[{}];
 const choice=button('선택지를 고른다.',()=>{});choice.getClientRects=()=>[{}];choice.getBoundingClientRect=()=>({height:101,width:512});choice.querySelector=()=>choice.children.find(n=>n.className==='pixel-button-art');
 document.querySelectorAll=selector=>selector.startsWith('#creator-screen')?[creator,story]:[choice];
 PixelPanels.update();PixelPanels.update();
 assert.equal(creator.style['--paper-size'],'1152px');assert.equal(story.style['--paper-size'],'448px');
 assert.equal(choice.style['--choice-height'],'104px');assert.equal(choice.children.filter(n=>n.className==='pixel-button-art').length,1);
 assert.equal(choice.textContent,'선택지를 고른다.');
 assert.equal(choice.children.at(-1).children.length,3);
 assert.equal(creator.style['background-color'],'transparent');
 assert.equal(creator.style['background-image'],'url("assets/background_middle.webp")');
 assert.equal(layout.style['--creator-paper-width'],'1152px');
 // Toggling either dock changes neither the paper width nor its center.
 for(const columns of ['0px 1400px 0px','288px 1072px 0px','0px 1040px 320px']){
  layout.columns=columns;PixelPanels.update();assert.equal(creator.style['--paper-size'],'1152px');
 }
 layout.clientWidth=900;PixelPanels.update();assert.equal(creator.style['--paper-size'],'896px');

`);
g.run(`
 const calls=[],ctx={save(){},restore(){},beginPath(){},rect(){},clip(){},drawImage(...a){calls.push(a);}};
 const images=Object.fromEntries(['left','middle','right'].map(k=>['title_option_'+k+'.webp',{complete:true,naturalWidth:18,id:k}]));
 PixelPanels.paintButton(ctx,{left:0,top:0,right:200,width:200,height:80},images);
 const right=calls.filter(a=>a[0].id==='right');assert(right.length>0);assert.equal(Math.min(...right.map(a=>a[5])),164);
`);
const css=fs.readFileSync(__dirname+'/../theme-parchment.css','utf8');
const block=css.slice(css.indexOf('/* Scale complete'));
assert(block.includes('body #game-screen .story-panel'));assert(block.includes('background-repeat:repeat-y!important'));
assert(!block.includes('border-image:url("assets/background_'));
assert(block.includes('background-size:var(--paper-size) var(--paper-size)'));
console.log('PASS: integer paper scaling, vertical-only body tiling, main narrative target, fixed 2x/4x button pixels, multiline heights and nonduplicated art preserving labels');
