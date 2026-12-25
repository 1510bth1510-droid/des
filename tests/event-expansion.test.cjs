const {create,assert,fs}=require('./harness.cjs'),path=require('path');
const h=create();
h.run(`draft=newTestDraft();commitCharacter();const eventExpansionBase=copy(player);const eventExpansionRender=render;
function resetExpansion(id){Object.assign(player,copy(eventExpansionBase));for(const key of Object.keys(player))if(!Object.hasOwn(eventExpansionBase,key)&&key!=='gold')delete player[key];player.eventApproaches={used:{},flags:{}};player.stats.inventorySlots=500;currentEvent=id;choiceResult=null;battle=null;encounterShop=null;pendingLoot=[];lootOrigin=null;developer.enabled=false;developer.forcing=true;developer.forceChoice=false;developer.forcedOutcome=null;developer.freezeRandom=false;player.eventStory=null;}
function satisfyExpansion(c){
 if(c.stats)for(const [key,r]of Object.entries(c.stats))player.stats[key]=r.min!==undefined?r.min+20:r.max-1;
 for(const key of ['traits','statesAll'])for(const id of c[key]||[])if(!player[key==='traits'?'traits':'states'].includes(id))player[key==='traits'?'traits':'states'].push(id);
 for(const [key,r]of Object.entries(c.current||{}))player.current[key]=r.min!==undefined?r.min+1:r.max-1;
 if(c.height)player.appearance.height=c.height.min??c.height.max;
 if(c.age){player.startingAge=c.age.min??c.age.max;player.lifespan=500;}
 if(c.fame)player.fame=c.fame.min??c.fame.max;
 if(c.up)player.stats.up=c.up.min??c.up.max;
 if(c.ecologyKnowledge!==undefined)player.ecologyKnowledge=c.ecologyKnowledge;
 if(c.races)player.appearance.races=[c.races[0]];
 for(const id of c.magic||[])if(!player.knownMagic.includes(id))player.knownMagic.push(id);
 for(const id of c.arts||[])if(!player.knownArts.includes(id))player.knownArts.push(id);
 if(c.abilities){const map={fly:'celestial',phase:'undead_ghost',nightVision:'elf',swim:'beast_shark'};player.appearance.races=c.abilities.map(id=>map[id]);}
 for(const [id,n]of Object.entries(c.goods||{}))player.inventory[id]=n;
 for(const id of c.usableParts||[]){if(id==='tail'&&!player.body.parts.tail){player.appearance.races=['beast'];player.appearance.subrace='beast_cat';player.body.parts.tail={hp:10,max:10};}if(player.body.parts[id])player.body.parts[id].hp=player.body.parts[id].max;}
 for(const id of c.missingParts||[]){if(player.body.parts[id])player.body.parts[id].hp=0;player.missing.push(id);}
 if(c.hasCongenital){player.congenitalMissing=['leftHand'];player.missing.push('leftHand');player.body.parts.leftHand.hp=0;}
 for(const [key,values]of Object.entries(c.appearance||{})){
  if(key==='fur'){player.appearance.races=['beast'];player.appearance.subrace='beast_cat';}
  else if(key==='animal'){player.appearance.races=['beast'];player.appearance.subrace='beast_'+values[0];}
  else if(key==='accessory'){player.appearance.faceAccessories=[values[0]];if(/Horn|Hron|Scale/.test(values[0]))player.appearance.races=['dragonkin'];}
  else player.appearance[key]=values[0];
 }
 for(const id of c.eventFlagsAll||[])approachState().flags[id]={region:player.region,eventCount:player.eventCount};
 for(const id of c.eventFlagsLocal||[])approachState().flags[id]={region:player.region,eventCount:player.eventCount};
 for(const id of c.eventFlagsNone||[])delete approachState().flags[id];
}
const expansionReport={entries:[],actions:[],followups:[]};
// Exercise actual event entry and its normal renderer, resetting the runtime for every event.
for(const [id,e]of Object.entries(EVENTS)){
 resetExpansion('road');let result;
 try{if(['rest','sleep'].includes(id))player.fatigue=50;if(id==='shop_runeForge')player.runeForges[player.region]={discovered:true,grade:5,permanent:[],temporary:[]};if(id==='shop_blackMarket'){player.region='central_town';player.location='blackMarket';player.visitedServices.push('central_town:blackMarket');}if(id==='borderNegotiation')for(const region of Object.keys(REGIONS)){player.region=region;if(borderPartner())break;}const entered=arrive(id);render();assert(entered,'event did not enter');assert(id==='camp'||currentEvent===id,'unexpected event redirect');if(!battle&&!choiceResult&&!pendingLoot.length&&!hasLooseGoods()&&!encounterShop?.refused&&!hasBattleAftermath()&&(e.approaches||[]).some(approachAvailable))assert($('choices').children.some(n=>n.className==='event-approaches'),'conditional choices missing from renderer');result={id,entered:!!entered,actual:currentEvent,battle:!!battle};}catch(error){result={id,error:error.stack};}
 expansionReport.entries.push(result);
}
// Exercise every new choice through the live payment/effect/result pipeline.
render=()=>{};
for(const [id,e]of Object.entries(EVENTS))for(const [index,c]of (e.approaches||[]).entries()){
 resetExpansion(id);player.current.sp=200;player.current.mp=200;player.stats.sp=220;player.stats.mp=220;
 satisfyExpansion(c.conditions||{});if(c.anyConditions?.length)satisfyExpansion(c.anyConditions[0]);
 let result;try{
  assert(branchConditionsMet(c),'condition not satisfied');assert(approachAvailable(c),'choice not available');const expectedNext=c.nextEvent;
  chooseEventApproach(index);assert(choiceResult,'no result screen');assert(approachState().used[id+':'+c.id],'usage not recorded');
  for(const flag of c.effects?.eventFlags||[])assert(eventFlag(flag),'flag not recorded');
  const after=JSON.stringify({gold:player.gold,current:player.current,used:approachState().used});chooseEventApproach(index);assert.equal(JSON.stringify({gold:player.gold,current:player.current,used:approachState().used}),after,'duplicate payment/effect');
  if(c.random)assert(choiceResult.random&&!choiceResult.returnToEvent);
  continueEventChoice();if(c.random)assert(EVENTS[currentEvent]);else if(!expectedNext)assert.equal(currentEvent,id,'dynamic scene was lost');else assert.equal(currentEvent,expectedNext,'linked event not entered');
  assert(approachState().used[id+':'+c.id]);if(!expectedNext&&!c.random)assert(!approachAvailable(c),'choice can repeat');result={event:id,id:c.id,ok:true};
 }catch(error){result={event:id,id:c.id,error:error.stack};}expansionReport.actions.push(result);
}
for(const [id,e]of Object.entries(EVENTS))if(e.conditions?.eventFlagsLocal){
 for(const index of [0,1]){resetExpansion('road');satisfyExpansion(e.conditions);player.eventCount=10;for(const flag of e.conditions.eventFlagsLocal)approachState().flags[flag].eventCount=10;assert(!discoverApproachFollowup());player.eventCount=13;assert(discoverApproachFollowup());assert.equal(currentEvent,id);assert(eventEligible(e));try{choose(index);assert(choiceResult);continueEventChoice();assert(!eventEligible(e),'followup can be farmed');expansionReport.followups.push({id,index,ok:true});}catch(error){expansionReport.followups.push({id,index,error:error.stack});}}
}

expansionReport.combat=[];
for(const c of CONTENT_DATA.settings.eventExpansion.combatApproaches){resetExpansion('goblin');satisfyExpansion(c.conditions||{});if(c.anyConditions?.length)satisfyExpansion(c.anyConditions[0]);player.stats.sp=250;player.current.sp=200;startBattle(['goblin']);const hero=battle.actors.find(a=>a.player),before=hero.current.sp;const root=document.createElement('div');renderBattleApproaches(root);const action=root.children.find(n=>n.textContent===c.text);assert(action,'combat prep missing');action.fire('click');assert(battle.eventApproachPrepared);assert.equal(hero.current.sp,before-2);assert(hero.statuses.some(st=>st.id==='stat'&&st.key===c.stat&&st.amount===2&&st.turns===3));const once=hero.current.sp;action.fire('click');assert.equal(hero.current.sp,once);expansionReport.combat.push({id:c.id,ok:true});}
resetExpansion('road');approachState().flags.workshopContact={region:player.region,eventCount:1};const follow=EVENTS.wheelwrightReturn;assert(meets(follow.conditions));const sourceRegion=player.region;player.region=Object.keys(REGIONS).find(id=>id!==sourceRegion);assert(!meets(follow.conditions));player.region=sourceRegion;approachState().flags.wheelwrightReturnDone={region:player.region,eventCount:1};assert(!meets(follow.conditions));
// Point totals, natural racial features, saved gates and resource rechecks.
hasRun=false;libraryScene=null;meta.bank=1000;showCreator();draft.races=['human'];renderCreator();draft.pupil='별';draft.hair='보라';draft.hairStyle='장발';draft.faceAccessories=['acc_Tattoo1'];draft.faceAccessoriesAuto=false;assert.equal(appearancePointCost(draft),6);meta.bank=draftCost()-1;renderCreator();assert($('create-button').disabled);assert(!$('creator-points').textContent.includes('외형'));assert($('creator-points').textContent.includes('잔여 인과'));assert.equal(appearancePointCost({...newTestDraft(),races:['automaton'],pupil:'십자가'}),0);
resetExpansion('swamp');assert(!meets({traits:['immune_disease']}));assert(!meets({usableParts:['tail']}));player.appearance.pupil='원';assert(!meets({appearance:{pupil:['별']}}));player.current.mp=0;assert(!canPay({restore:{mp:-3}}));assert(!meets({ecologyKnowledge:true}));player.ecologyKnowledge=true;assert(meets({ecologyKnowledge:true}));

resetExpansion('road');currentEvent='helper';player.stats.dex=20;chooseEventApproach(EVENTS.helper.approaches.findIndex(c=>c.id==='cartRig'));const progress=createGameSave();loadGameSave(JSON.stringify(progress));assert(eventFlag('workshopContact'));assert(approachState().used['helper:cartRig']);assert(choiceResult);continueEventChoice();assert.equal(currentEvent,'thanks');

resetExpansion('goblin');player.stats.sp=250;player.current.sp=200;player.stats.wis=20;startBattle(['goblin']);const prepRoot=document.createElement('div');renderBattleApproaches(prepRoot);prepRoot.children[0].fire('click');const battleSaved=createGameSave();loadGameSave(JSON.stringify(battleSaved));assert(battle.eventApproachPrepared);const prepAgain=document.createElement('div');renderBattleApproaches(prepAgain);assert.equal(prepAgain.children.length,0);
resetExpansion('goblin');player.traits.push('ascension');player.fame=250;player.battleAftermath={eventId:'goblin',eventCount:player.eventCount};const noteIndex=currentEventChoices().findIndex(c=>c.id==='ascensionWitness');assert(noteIndex>=0);choose(noteIndex);assert(eventFlag('ascensionWitness'));assert(choiceResult);continueEventChoice();assert.equal(currentEvent,'road');assert(!branchConditionsMet(CONTENT_DATA.settings.combatAftermath.choices.find(c=>c.id==='ascensionWitness')));
resetExpansion('mageStudy');player.traits.push('impatient');assert(!choiceAllowed(EVENTS.mageStudy.approaches.find(c=>c.requiresPatience)));
const bad=copy(createGameSave());bad.state.player.eventApproaches.used.bad='yes';assert.throws(()=>loadGameSave(JSON.stringify(bad)));
render=eventExpansionRender;
`);
const report=JSON.parse(h.run('JSON.stringify(expansionReport)'));
fs.writeFileSync(path.resolve(__dirname,'../reference/event-expansion-test-results.json'),JSON.stringify(report,null,2)+'\n');
const failures=[...report.entries,...report.actions,...report.followups].filter(x=>x.error);
console.log('EVENT ENTRY',report.entries.length,'ACTIONS',report.actions.length,'FOLLOWUP PATHS',report.followups.length,'COMBAT PREPARATIONS',report.combat.length,'FAILURES',failures.length);
for(const f of failures.slice(0,12))console.log(f.id||f.event,f.event||'',f.error.split('\n').slice(0,5).join('\n'));
assert.equal(failures.length,0);
