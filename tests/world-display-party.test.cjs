const {create}=require('./harness.cjs');
create().run(`
draft=newTestDraft();commitCharacter();showGame();
const rawWeather=weatherAt;weatherAt=()=>({...rawWeather(),temperature:12.34567,humidity:63.12345,pressure:1013.45678,windSpeed:1.23456,cloud:.123456,radiation:321.98765,sunshine:.876543,daylight:12.34567});
assert(weatherText().includes('12.35도'));const detail=weatherDetailsText();
for(const expected of ['63.12%','1013.46hPa','1.23m/s','12.35%','321.99W/m²','87.65%','12.35시간'])assert(detail.includes(expected),expected);
assert(!/\\d+\\.\\d{3}/.test(thermalComfortText()));weatherAt=rawWeather;
for(const enabled of [false,true,false]){developer.enabled=enabled;renderWorld();renderMap();assert.equal($('region-text').textContent.includes('난이도'),enabled);assert.equal($('map-content').textContent.includes('난이도'),enabled);}
renderCharacter();assert(!$('elapsed-text').textContent.includes('수명'));
player.allies=['guard','healer','guard','healer'];
assert(canPay({ally:'guard'}));assert(joinNamed('lyra'));assert.equal(player.allies.length,5);
assert(!canPay({ally:'guard'}));assert(!joinNamed('bard'));
loadGameSave(JSON.stringify(createGameSave()));assert.equal(player.allies.length,5);
startBattle('goblin');assert.equal(battle.actors.filter(a=>a.side==='ally').length,6);
const fifth=battle.actors.find(a=>a.id==='ally-4');fifth.ap=100;fifth.position='front';fifth.waitedRound=-1;
assert(changeBattleFormation(fifth,'back'));assert.equal(player.positions[5],'back');
battle=null;
player.journal.enemies.goblin={name:'고블린',description:'기존 설명',detail:'기존 전투 기록',day:3,region:player.region};
const before=JSON.stringify(player.journal.enemies);journalTab='enemies';renderJournal();assert.equal(journalTab,'creatures');
assert(!$('journal-tabs').textContent.includes('적 도감'));assert($('journal-tabs').textContent.includes('생물 도감'));
const root=$('journal-content'),races=root.children[0],creatures=root.children[1];
for(const r of Object.values(RACES)){assert(races.textContent.includes(r.name));assert(races.textContent.includes('기본 수명 / '+r.life+'년'));}
assert(creatures.textContent.includes('기존 전투 기록'));assert.equal(JSON.stringify(player.journal.enemies),before);
assert.equal(creatures.children.filter(c=>c.children[0]?.textContent===ENEMIES.goblin.name).length,1);
`);
console.log('PASS: weather rounding, developer-only difficulty, six-person party/save/formation, hidden lifespan and merged race/creature/encounter records');
