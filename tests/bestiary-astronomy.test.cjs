const {assert,create}=require('./harness.cjs');
const data=require('../data/content.json');
const {settings,tables}=data;
assert(!settings.astronomy.bodies);
assert(settings.astronomy.sky.includes('달과') || settings.astronomy.sky.includes('달 /'));
assert.equal(settings.astronomy.orbit,'counterclockwise');
assert.equal(settings.worldLore.creatures.length,181);
for (const record of settings.worldLore.creatures) {
  const enemy=tables.enemies[record.enemyId];
  const encounters=Object.values(tables.events).filter(event=>
    event.enemy===record.enemyId || event.enemyGroups?.some(group=>group.id===record.enemyId));
  if(!enemy){assert.equal(encounters.length,0,record.name+' remains lore-only');continue;}
  const historical=/멸종|미확인/.test(record.category);
  assert(historical ? enemy.points===0 && encounters.every(event=>!event.weight) : enemy.attacksHumans===false || encounters.length>0,record.name);
  for (const event of encounters) for (const region of event.conditions?.regions || []) assert(tables.regions[region]);
}
create().run(`
draft=newTestDraft();commitCharacter();showGame();
for (const {enemyId} of CONTENT_DATA.settings.worldLore.creatures) {
  const enemy=ENEMIES[enemyId];if(!enemy)continue;
  const actor=makeActor({...enemy,templateId:enemyId},'enemy',0);
  assert(actor.current.hp>0,enemy.name);
  assert(actor.arts.every(id=>ARTS[id]),enemy.name);
}
journalTab='lore';renderJournal();
assert($('journal-content').textContent.includes('태양과 고리'));
assert($('journal-content').textContent.includes('반시계 방향'));
`);
console.log('PASS: retained setting entries preserve authored combat/lore separation, archive entries stay out of random encounters, and astronomy matches the journal');
