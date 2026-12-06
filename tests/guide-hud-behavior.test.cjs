const {create,assert,fs}=require('./harness.cjs');
const layout=require('../ui/guide-layout.json');
assert.deepEqual(layout.size,[240,118]);
for(const [id,[x,y,w,h]]of Object.entries(layout.slots)){
 assert([x,y,w,h].every(Number.isInteger),id);assert(x>=0&&y>=0&&w>0&&h>0&&x+w<=240&&y+h<=118,id);
}
create().run(`
draft=newTestDraft();commitCharacter();showGame();
assert.equal(climateSeason('central_town',0).name,'겨울');
assert.equal(climateSeason('central_town',30*24).name,'봄');
assert.equal(climateSeason('central_town',60*24).name,'여름');
assert.equal(climateSeason('central_town',90*24).name,'가을');
assert(climateLatitude('central_town')>0);assert(climateLatitude('demon_gate')<0);
const baseline=weatherAt('central_town',0);assert(baseline.temperature<12);
player.statPoints=2;renderCharacter();const row=$('stats').children.find(n=>n.dataset.stat==='str');
const strength=player.stats.str;row.fire('click');assert(player.stats.str>strength);assert.equal(player.statPoints,1);
renderCharacter();assert.equal($('stat-points').dataset.available,'true');player.statPoints=0;renderCharacter();assert.equal($('stat-points').dataset.available,'false');
assert($('stats').children.every(n=>n.disabled));
for(const n of [0,1,19,39,40,41,100]){const b=resourceBar('시험',n,100).children[1];assert.equal(b.max,40);assert.equal(b.value,Math.round(n/100*40));}
for(const steps of [40,48]){assert.equal(GuideHUD.quantize(-1,100,steps),0);assert.equal(GuideHUD.quantize(1000,100,steps),steps);assert.equal(GuideHUD.quantize(50,100,steps),steps/2);}
setTextSpeed(0);typeText('speed-test','한 번에 출력');assert.equal($('event-text').textContent,'한 번에 출력');assert(!$('choices').hidden);
setTextSpeed(80);assert.equal(textSpeed,80);setTextSpeed(-1);assert.equal(textSpeed,80);
libraryScene=LIBRARY_NAME_SCENE;renderLibraryCreatorStage();assert($('library-skip-controls').hidden);
`);
function escort(roll,skip,lethal=false){const g=create(undefined,roll);return g.run(`
draft=newTestDraft();commitCharacter();showGame();player.environment={seed:.123};environmentCache.clear();player.thermalExposure={hour:-1,cold:0,hot:0,humidity:0};player.stats.up=1;player.current.sanity=10000;player.stats.sanity=10000;arrestPlayer();
assert.equal(currentEvent,'prisonEscort');
${lethal?"for(const p of Object.values(player.body.parts))p.hp=1;player.current.hp=Object.values(player.body.parts).reduce((n,p)=>n+p.hp,0);":''}
${skip?'skipPrisonEscort();':"let budget=player.prison.escort.remaining+1;while(budget-->0&&player.prison?.escort&&!player.dead)advancePrisonEscort();"}
JSON.stringify({hours:player.elapsedHours,sanity:player.current.sanity,hp:player.current.hp,body:player.body,dead:player.dead,prison:player.prison,event:currentEvent})
`);}
for(const roll of [.05,.30,.60,.90])for(const lethal of [false,true])assert.equal(escort(roll,true,lethal),escort(roll,false,lethal),'Skipping must apply every time/damage/death/sentence step');
console.log('PASS: measured guide bounds, calendar seasons, clickable stats, 40/48-step bars, text speed, name skip visibility and escort skip equivalence including fatal damage');
