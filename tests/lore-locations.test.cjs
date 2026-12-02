const {create}=require('./harness.cjs');
const locations={
  poliden_city_3:['nerasEastRuins'], buruksem_city_1:['nerasWestRuins','seowenPress'],
  central_town:['raodenCommonGranary','accordFerry'], poliden_city_2:['terimenSmelter','steamTestMine'],
  meso_city_1:['idiaPilgrimLodge'], meso_city_4:['kashidOldCaravanRoad'], bon_city_1:['samryeongClosedPass'],
  bon_portCity_1:['yamateunYard'], meso_portCity_3:['birtSearchOffice'], demon_gate:['southExpeditionCamp'],
  heartland_savanna:['baobabOasis'], meso_city_3:['ashirmaHeadwaters'], meso_city_2:['akanidIrrigation'],
  heartland_city:['vivrenWatermill'], buruksem_portCity_1:['buklisaConvoyOffice']
};
create().run(`
draft=newTestDraft();commitCharacter();
const destinations=${JSON.stringify(locations)};
for (const [region,areas] of Object.entries(destinations)) {
  if (player.region!==region) assert(!eventEligible(EVENTS[areas[0]]));
  movePlayerToRegion(region);
  for (const id of areas) {
    assert(areaKnown(region,id));
    assert(travelCost(region,region,'gate',id)>0);
    assert(enterFacility(id));assert.equal(currentEvent,id);
    const visit=EVENTS[id].choices[0], proof=Object.keys(visit.effects.important)[0];
    assert(choiceAllowed(visit));choose(0);assert.equal(player.importantItems[proof],1);
    assert(!choiceAllowed(visit));continueEventChoice();assert.equal(currentEvent,id);
  }
}
movePlayerToRegion('poliden_city_3');enterFacility('nerasEastRuins');
assert(choiceAllowed(EVENTS.nerasEastRuins.choices[1]));
choose(1);assert(choiceResult.text.includes('물길'));continueEventChoice();
movePlayerToRegion('demon_gate');enterFacility('southExpeditionCamp');
assert(choiceAllowed(EVENTS.southExpeditionCamp.choices[1]));
const save=JSON.stringify(createGameSave());loadGameSave(save);
assert.equal(player.location,'southExpeditionCamp');assert.equal(player.importantItems.southCampManifest,1);
`);
console.log('PASS: 18 lore destinations, event entry, one-time records, cross-location clues, and save restoration');
