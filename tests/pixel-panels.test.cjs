const {create,assert,fs}=require('./harness.cjs');
const g=create();
for(const width of [192,320,450,767,1024,1152]){
 const m=g.run(`PixelPanels.paperMetrics(${width})`);
 assert(Number.isInteger(m.pixelScale));assert.equal(m.size%m.pixelScale,0);assert(m.size<=width);assert(width-m.size<m.pixelScale);assert.equal(m.scale,m.pixelScale*2);assert.equal(m.cap,16*m.pixelScale);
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
 assert.equal(choice.style['--choice-height'],'104px');assert.equal(choice.children.filter(n=>n.className==='pixel-button-art').length,0);
 assert.equal(choice.textContent,'선택지를 고른다.');
 assert.equal(creator.style['background-color'],'transparent');
 assert.equal(creator.style['background-image'],'none');
 assert.equal(layout.style['--creator-paper-width'],'1152px');
 // Toggling either dock changes neither the paper width nor its center.
 for(const columns of ['0px 1400px 0px','288px 1072px 0px','0px 1040px 320px']){
  layout.columns=columns;PixelPanels.update();assert.equal(creator.style['--paper-size'],'1152px');
 }
 layout.clientWidth=900;PixelPanels.update();assert.equal(creator.style['--paper-size'],'896px');

`);
const css=fs.readFileSync(__dirname+'/../theme-parchment.css','utf8');
const block=css.slice(css.indexOf('/* Paper geometry'));
assert(block.includes('body #game-screen .story-panel'));assert(block.includes('background-repeat:repeat-y!important'));
assert(!block.includes('border-image:url("assets/background_'));
assert(block.includes('background-size:var(--paper-size) var(--paper-size)'));
console.log('PASS: integer paper scaling, vertical-only body tiling, main narrative target, multiline button dimensions preserved without generating legacy button art');
