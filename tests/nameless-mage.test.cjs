const {create}=require('./harness.cjs');
create().run(`
draft=newTestDraft();commitCharacter();showGame();
movePlayerToRegion('demon_gate');
player.elapsedHours=3*HOURS_PER_YEAR-1;
assert(!discoverMageHouse());
movePlayerToRegion('demon_depth');
assert.equal(player.southSince,0);
movePlayerToRegion('central_town');
assert.equal(player.southSince,null);
movePlayerToRegion('demon_gate');
assert(!discoverMageHouse());
const since=player.southSince;
loadGameSave(JSON.stringify(createGameSave()));
assert.equal(player.southSince,since);
player.elapsedHours=since+3*HOURS_PER_YEAR;
randomEvent({fromChoice:true});
assert.equal(currentEvent,'mageHouse');
choose(1);
assert.equal(currentEvent,'mageStudy');
const click=label=> $('choices').children.find(child=>child.textContent===label).fire('click');
click('책을 가져간다');assert.equal(player.importantItems.oldWorldBooks,1);
click('더 살펴본다');choose(0);
assert.equal(currentEvent,'namelessMage');
click(MAGE_QUESTIONS[0][0]);
loadGameSave(JSON.stringify(createGameSave()));
assert.deepEqual(player.mageVisit.asked,[0]);
assert(eventStoryText(player.eventStory).includes('신전에서 사제들이'));
for (const [question] of MAGE_QUESTIONS.slice(1)) click(question);
assert.equal(player.mageVisit.asked.length,9);
assert(eventStoryText(player.eventStory).includes('몇 권을 골라'));
for (const {items,label} of MAGE_EVIDENCE) {
  for(const id of items) addImportant(id);
  render();click(label);
}
assert.equal(player.mageVisit.shown.length,2);
click('위층으로 돌아간다');
for (const id of MAGE_BOOKS) click(IMPORTANT_GOODS[id].name+' 가져가기');
assert.equal(player.mageVisit.selected.length,3);
assert(!player.importantItems.oldHouseLedger);
assert(!discoverMageHouse());
`);
create().run(`
draft=newTestDraft();commitCharacter();showGame();
movePlayerToRegion('demon_gate');
player.elapsedHours=3*HOURS_PER_YEAR;
assert(discoverMageHouse());
choose(0);
assert.notEqual(currentEvent,'mageHouse');
assert(!discoverMageHouse());
`);
create().run(`
draft=newTestDraft();commitCharacter();showGame();
for(const [region,event,item] of [
  ['poliden_city_3','galionRecords','nerasEastRegister'],
  ['buruksem_city_1','seowenCopies','nerasWestRegister'],
  ['buruksem_capital','fallenTowerThreshold','nerasGrainJar']
]){
  movePlayerToRegion(region);assert(arrive(event));
  const index=currentEventChoices().findIndex(choice=>choice.effects?.important?.[item]);
  assert(index>=0);choose(index);assert.equal(player.importantItems[item],1);
  continueEventChoice();choose(index);assert.equal(player.importantItems[item],1);
}
`);
console.log('PASS: three continuous southern years, reset at departure, save and restore, discovery and skip, nine answers, evidence, and three selectable books');
