const {create,assert}=require('./harness.cjs');
// 실제 타이핑 경로를 수동 타이머로 진행해 재렌더와 이벤트 전환을 검증합니다.
const h=create();let tick=null;
h.context.window.matchMedia=()=>({matches:false});
h.context.setInterval=fn=>{tick=fn;return 7;};
h.context.clearInterval=()=>{tick=null;};
h.run(`draft=newTestDraft();commitCharacter();currentEvent='helper';render();assert(document.getElementById('choices').hidden);`);
while(tick) tick();
h.run(`assert.equal(document.getElementById('event-text').textContent,typeFullText);assert(!document.getElementById('choices').hidden);arrive('road');render();assert(document.getElementById('choices').hidden);finishTypewriter();assert(!document.getElementById('choices').hidden);render();assert(!document.getElementById('choices').hidden);`);
h.run(`choiceResult={text:'선택한 뒤 출력되는 결과입니다.'};render();assert(document.getElementById('choices').hidden);`);
tick();h.run(`const partial=document.getElementById('event-text').textContent;render();assert.equal(document.getElementById('event-text').textContent,partial);assert(document.getElementById('choices').hidden);finishTypewriter();assert(!document.getElementById('choices').hidden);choiceResult=null;startBattle('goblin');render();assert(document.getElementById('choices').hidden);`);
tick();h.run(`const before=document.getElementById('event-text').textContent;render();assert.equal(document.getElementById('event-text').textContent,before);finishTypewriter();assert(!document.getElementById('choices').hidden);`);
console.log('PASS: choices wait for narration; completion/skip/re-render/result/precombat remain consistent');
for(const [random,count] of [[0,3],[.5,4],[.999999,5]]){
 const g=create(undefined,random);
 g.run(`draft=newTestDraft();commitCharacter();for(const id of ['bandit','banditGroup']){const ids=eventEnemyIds(EVENTS[id]);assert.equal(ids.length,${count});assert(ids.every(x=>x==='bandit'));}developer.forcing=true;arrive('bandit');assert.equal(battle.actors.filter(a=>a.side==='enemy').length,${count});`);
}
console.log('PASS: both bandit events spawn 3–5 actual bandits, including both endpoints');
const d=create();d.run(`RACES.elf.description='테스트 엘프 설명\\n두 번째 줄';HYBRIDS['elf+human'].description='테스트 혼혈 설명';GOODS.smallHealingPotion.description='테스트 물약 설명';GOODS.armor.description='테스트 갑옷 설명';draft=newTestDraft();draft.races=['elf'];renderCreator();assert(document.getElementById('race-description').textContent.includes(RACES.elf.description));commitCharacter();renderCharacterNotes();assert(document.getElementById('goals-info').textContent.includes(RACES.elf.description));assert(goodCard('smallHealingPotion',false).textContent.includes(GOODS.smallHealingPotion.description));player.equipped=['armor'];renderEquipment();assert(document.getElementById('equipment').textContent.includes(GOODS.armor.description));assert(equipmentSpec('armor').includes(GOODS.armor.description));assert.equal(raceInfo({races:['elf','human']}).description,'테스트 혼혈 설명');delete HYBRIDS['elf+human'].description;assert(raceInfo({races:['elf','human']}).description.includes(RACES.elf.description));`);
console.log('PASS: editable race/hybrid and goods descriptions reach creation, character information, cards and equipment');
