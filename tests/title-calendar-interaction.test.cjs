const assert=require('assert'),create=require('./title-scene-harness.cjs');
const g=create(),preventDefault=()=>{};
assert.equal(g.bg.dataset.file,'library.png');assert.equal(g.nodes['game-title'].textContent,'디스토르티오');
g.hit.fire('pointerdown',{button:0,pointerId:1,clientX:1500,preventDefault});g.hit.fire('pointermove',{pointerId:1,clientX:0});
assert(g.run('TitleCalendar.year')<0);assert.equal(g.bg.dataset.file,'library.png');assert.equal(g.nodes['game-title'].textContent,'디스토르티오');assert.equal(g.state.uploads,0);
g.hit.fire('pointerup',{pointerId:1});assert.equal(g.bg.dataset.file,'theater_ruins.png');assert.equal(g.nodes['game-title'].textContent,'?');assert.equal(g.art.children.length,0);assert.equal(g.state.uploads,1);g.frames();assert(g.state.draws>0);g.advance(3000);assert(!g.body.children.some(x=>x.id==='calendar-glitch'&&!x.removed));
g.run('TitleCalendar.setYear(-5000)');assert.equal(g.bg.dataset.file,'theater_ruins.png');g.run('TitleCalendar.setYear(-5001)');assert.equal(g.bg.dataset.file,'theater.png');assert.equal(g.nodes['game-title'].textContent,'페르페투아');assert.equal(g.state.alerts.length,0);g.frames();g.frames();assert.deepEqual(g.state.alerts,['씨발 너 뭐야?']);assert.equal(g.state.closed,1);g.advance(0);assert.equal(g.state.redirect,'about:blank');assert(!g.body.children.some(x=>x.tagName==='DIALOG'));
console.log('PASS: drag previews year only; pointer release commits background/title/glitch; numbers removed; native alert and exit still work');
