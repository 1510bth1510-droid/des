const {create,assert}=require('./harness.cjs'),d=require('../data/content.json');
const setup=`draft=newTestDraft();commitCharacter();showGame();player.firstAttackSurvived=true;`;
create().run(setup+`
assert.equal(currencyText('동화 200을 지불합니다.'),'동화 200개를 지불합니다.');assert.equal(currencyText('200동화 지불'),'동화 200개 지불');assert.equal(currencyText('은화 20개'),'은화 20개');assert(!currencyText('200동화').includes('은화'));
arrive('intro');assert.equal(sceneNpcRole(EVENTS.intro),'문지기');arrive('inn');assert.equal(player.npcScene.role,'여관 주인');assert(!currentEventNarration().includes(player.npcScene.people[0].name));
arrive('residentMeeting');const person=player.roadPerson.identity;assert(person.name);assert(!currentEventNarration().includes(person.name));revealNpcIdentity(person,'행인');assert(currentEventNarration().includes(person.name));loadGameSave(JSON.stringify(createGameSave()));assert(identityBook().people[npcKey(player.roadPerson.identity)]);
for(const id of Object.keys(CONTENT_DATA.settings.npcProfessions.weights)){assert(!id.toLowerCase().startsWith('grand'));assert(!JOBS[id].highestNamed);}
assert(CONTENT_DATA.settings.npcProfessions.weights.swordMaster>0);assert(CONTENT_DATA.settings.npcProfessions.weights.monk>0);assert(CONTENT_DATA.settings.npcProfessions.weights.farmer>CONTENT_DATA.settings.npcProfessions.weights.swordMaster);
const wizard=npcCombatProfession({kind:'traveler',job:'wizard'});assert(wizard.magic.length);assert(wizard.magic.every(id=>MAGIC[id]));
`);
create().run(setup+`
for(const[id,template]of Object.entries(ENEMIES).filter(([id,e])=>e.anatomy)){
 const a=makeActor({...template,templateId:id},'enemy',0);
 if(!template.anatomy.hands)assert(!weaponAllowed(a,ARTS.basic),id);
 const valid=(a.arts||[]).filter(id=>ARTS[id]?.action==='attack'&&weaponAllowed(a,ARTS[id]));assert(valid.length||a.magic?.length,id+' lacks an anatomical attack');
}
const slime=makeActor({...ENEMIES.slime,templateId:'slime'},'enemy',0);assert(!slime.body.parts.leftHand&&!slime.body.parts.head);assert(weaponAllowed(slime,ARTS.bodyRush));assert(!weaponAllowed(slime,ARTS.kick));assert(!weaponAllowed(slime,ARTS.basic));
const hero=heroBody();assert(player.knownArts.includes('bodyRush')&&player.knownArts.includes('kick'));assert(weaponAllowed(hero,ARTS.kick));assert(ARTS.kick.damage>ARTS.basic.damage&&ARTS.kick.accuracyPenalty>0);hero.body.parts.leftFoot.hp=0;hero.body.parts.rightFoot.hp=0;assert(!weaponAllowed(hero,ARTS.kick));
`);
create().run(setup+`
startBattle('goblin');const hero=battle.actors.find(a=>a.player),foe=battle.actors.find(a=>a.side==='enemy');damageWithCause({kind:'attack',attacker:'고블린',skill:'거친 가르기'},()=>damagePart(hero,'neck',999999));checkDeath();assert(player.dead);assert(player.deathReason.includes('고블린')&&player.deathReason.includes('거친 가르기')&&player.deathReason.includes('목'));assert(meta.lastDeath.reason===player.deathReason);
`);
create().run(setup+`
startBattle('goblin');const hero=battle.actors.find(a=>a.player);addStatus(hero,{id:'poison',stacks:9999,turns:4,sourceName:'고블린'});battle.started=true;beginRound();if(!player.dead)checkDeath();assert(player.dead);assert(player.deathReason.includes(STATE_LABELS.poison));assert(player.deathReason.includes('스택'));assert(player.deathReason.includes('몸통'));
`);
console.log('PASS: literal coin units, contextual gatekeeper/shop roles, identity disclosure and saved knowledge, weighted non-apex NPC careers, anatomical enemy skill audit, innate body/kick attacks and exact attack/status death causes');
