const {create,assert}=require('./harness.cjs');
const start=`draft=newTestDraft();commitCharacter();showGame();player.stats.inventorySlots=100;player.location='gate';player.travel=null;`;
create().run(start+`
 assert(EVENTS.injuredTraveler.weight>0&&EVENTS.roadsideField.weight>0);
 assert(roadsideEncounterAllowed(EVENTS.injuredTraveler));
 const hoursFor=(region,season)=>{for(let h=0;h<HOURS_PER_YEAR;h+=24)if(climateSeason(region,h).name===season)return h;throw Error(region+' lacks '+season);};
 for(const [item,seasons]of Object.entries(CONTENT_DATA.settings.roadsideCrops)){
  assert(GOODS[item]?.production?.method==='재배 중심',item);
  const region=GOODS[item].production.primary;
  for(const season of REGIONS[region].climate.seasons){
   const pool=roadsideCropPool(region,hoursFor(region,season.name));
   assert.equal(pool.includes(item),seasons.includes(season.name),item+' / '+season.name);
  }
 }
 const winter=hoursFor('poliden_village_3','겨울'),summer=hoursFor('poliden_village_3','여름');
 assert(roadsideCropPool('poliden_village_3',winter).includes('plant_winterWheat'));
 assert(!roadsideCropPool('poliden_village_3',summer).includes('plant_winterWheat'));
 assert(!roadsideCropPool('central_town',winter).includes('plant_winterWheat'));
 player.region='poliden_village_3';player.elapsedHours=winter;arrive('roadsideField',{keepLocation:true});
 const snapshot={...player.newLife.roadsideField};assert(snapshot.item==='plant_winterWheat');
 loadGameSave(JSON.stringify(createGameSave()));assert.equal(player.newLife.roadsideField.item,snapshot.item);
 const count=genuineCount(snapshot.item),hours=player.elapsedHours;stealRoadsideCrop();
 assert.equal(genuineCount(snapshot.item),count+snapshot.amount);assert.equal(player.elapsedHours,hours+1);assert.equal(currentEvent,'lifeResult');
 stealRoadsideCrop();assert.equal(genuineCount(snapshot.item),count+snapshot.amount);
 player.location='inn';assert(!roadsideEncounterAllowed(EVENTS.injuredTraveler));assert(!roadsideEncounterAllowed(EVENTS.roadsideField));
`);
create().run(start+`
 player.inventory={};player.knownMagic=[];arrive('injuredTraveler',{keepLocation:true});
 const fame=player.fame;assert.equal(travelerTreatment(),null);treatInjuredTraveler();assert.equal(currentEvent,'injuredTraveler');assert.equal(player.fame,fame);
 addGood('medicalCloth',2);assert.equal(travelerTreatment().id,'medicalCloth');
 const hours=player.elapsedHours;treatInjuredTraveler();assert.equal(genuineCount('medicalCloth'),1);assert.equal(player.elapsedHours,hours+1);assert.equal(player.fame,fame+2);
 treatInjuredTraveler();assert.equal(genuineCount('medicalCloth'),1);assert.equal(player.fame,fame+2);
`);
create(undefined,.01).run(start+`
 player.region='poliden_village_3';for(let h=0;h<HOURS_PER_YEAR;h+=24)if(climateSeason(player.region,h).name==='겨울'){player.elapsedHours=h;break;}
 arrive('roadsideField',{keepLocation:true});stealRoadsideCrop();assert(player.states.includes('wanted'));assert(player.stats.up>=2);
`);
create().run(start+`
 arrive('injuredTraveler',{keepLocation:true});assert(canAttackEncounter());const fame=player.fame;attackInjuredTraveler();assert(battle);assert.equal(player.fame,fame-2);
 const enemy=battle.actors.find(a=>a.side==='enemy');assert(Object.values(enemy.body.parts).every(p=>p.hp<=Math.max(1,Math.floor(p.max*.4))));
`);
create().run(start+`
 player.inventory={};player.knownMagic=[];addGood('healthPotion_g5',2);arrive('injuredTraveler',{keepLocation:true});
 assert.equal(travelerTreatment().id,'healthPotion_g5');treatInjuredTraveler();assert.equal(genuineCount('healthPotion_g5'),1);
 player.inventory={};const heal=Object.keys(MAGIC).find(id=>MAGIC[id].action==='heal');assert(heal);
 player.knownMagic=[heal];player.current.mp=10000;hasElementTalent=()=>true;
 arrive('injuredTraveler',{keepLocation:true});const mp=player.current.mp;assert.equal(travelerTreatment().kind,'magic');treatInjuredTraveler();assert.equal(player.current.mp,mp-MAGIC[heal].cost);
 joinNamed('wanderingDoctor');player.inventory={};player.knownMagic=[];
 arrive('injuredTraveler',{keepLocation:true});assert.equal(travelerTreatment().kind,'doctor');treatInjuredTraveler();assert.equal(currentEvent,'lifeResult');
 player.newLife.roadsideField={item:'notAnItem',region:player.region,season:'겨울',amount:1};assert.throws(()=>validateRoadsideEncounterState(player));
`);
create().run(start+`
 arrive('injuredTraveler',{keepLocation:true});const root=document.createElement('div');assert(renderRoadsideEncounter(root));assert.equal(root.children.length,3);
 assert(root.children[0].textContent.includes('습격'));assert(root.children[1].textContent.includes('치료'));assert(root.children[2].textContent.includes('지나'));
 randomEvent=()=>{};const fame=player.fame,hours=player.elapsedHours;lifeLeave();assert.equal(currentEvent,'camp');assert.equal(player.fame,fame);assert.equal(player.elapsedHours,hours);
`);
console.log('PASS: local seasonal crops, winter exceptions, field save/reload, one-time rewards/costs, treatment requirements, witnessed theft, wounded traveler combat');
