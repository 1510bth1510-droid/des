const {create,assert,fs}=require('./harness.cjs');
const path=require('node:path');
const editor=require('../editor/model.js');
const data=require('../data/content.json');
const tables=data.tables;
const activeProject=editor.parse(fs.readFileSync(path.join(__dirname,'../data/content.js'),'utf8'));
assert.deepEqual(activeProject,data);
const backupPath=path.join(__dirname,'../data/content.backup.js');
if(fs.existsSync(backupPath)){const backupProject=editor.parse(fs.readFileSync(backupPath,'utf8'));assert.deepEqual(editor.validate(backupProject),[]);}else assert(fs.existsSync(path.join(__dirname,'../reference/uploaded-content-backup.zip')));
assert.deepEqual(editor.validate(data),[]);
const exported=editor.parse(editor.serialize(data));
assert.deepEqual(exported.settings.worldLore,data.settings.worldLore);
const dragons={blueDragon:'water',dragon:'fire',brownDragon:'earth',greenDragon:'wind',whiteDragon:'light',blackDragon:'dark'};
assert.equal(Object.values(tables.enemies).filter(enemy=>enemy.name.endsWith(' 드래곤')).length,6);
for (const [id,element] of Object.entries(dragons)) {
  const enemy=tables.enemies[id], event=tables.events['encounter_'+id];
  assert.equal(tables.arts[enemy.arts[1]].element,element);
  assert.equal(enemy.resist[element],.5);
  assert(event.conditions.regions.length);
}
assert.equal(tables.regions.buruksem_capital.areas.fallenTower.event,'towerGate');
assert.equal(tables.regions.poliden_city_3.areas.landmark.event,'galionGate');
assert.equal(tables.regions.buruksem_city_3.country,'buruksem');
assert(Object.values(tables.regions).filter(r=>r.continent==='south').every(r=>!r.country));
assert(Object.values(tables.regions).filter(r=>r.country==='lien').every(r=>r.residents.length===1 && r.residents[0]==='human'));
for (const [id,links] of Object.entries(data.settings.worldAtlas.routes)) for (const [to,edge] of Object.entries(links)) {
  if (tables.regions[id].continent!==tables.regions[to].continent) assert.equal(edge.mode,'ship');
}
assert(data.settings.worldLore.creatures.some(row=>row.record==='전승'));
assert(!Object.values(tables.races).some(row=>row.name==='오크'));

create().run(`
draft=newTestDraft();commitCharacter();showGame();
assert(formatEventText('{region}').includes('라오덴'));
assert(journeyRoute('min_portCity_1','bon_portCity_1','land').every(edge=>edge.mode==='land'));
assert.equal(journeyRoute('min_portCity_1','bon_portCity_1','ship')[0].mode,'ship');
journalTab='lore';renderJournal();assert($('journal-content').textContent.includes('첫 새벽'));
assert($('journal-content').textContent.includes('아다만티움 킬러 비틀'));
player.location='inn';arrive('inn',{keepLocation:true});
player.fatigue=70;testSetMoney(INN_STAY_PRICE);const hours=player.elapsedHours;
sleepAtInn();assert.equal(player.gold,0);assert.equal(player.elapsedHours,hours+8);
assert(player.fatigue<70);
player.region='buruksem_capital';player.stats.str=80;
assert(enterFacility('fallenTower'));assert.equal(player.location,'fallenTower');
arrive('fallenTower',{keepLocation:true});choose(0);assert.equal(currentEvent,'fallenTowerThreshold');
choose(0);assert.equal(currentEvent,'fallenTowerTwins');
assert.equal(battle.actors.filter(actor=>actor.templateId==='mudTwins').length,2);
const [first,second]=battle.actors.filter(actor=>actor.templateId==='mudTwins');
assert.equal(pickedTarget(first,ARTS.mudTwinMend),second);
const red=makeActor(ENEMIES.dragon,'enemy',4);
const art=ARTS.monster_breath;
const heat=attackDamageInputs(red,red,'art',art,'torso',effective(red),null);
assert.equal(heat.multiplier,.5);
`);
console.log('PASS: Distortio setting references, editor round trip, regional census and sea routes, dragon elements, tower encounters, lore and lodging');
