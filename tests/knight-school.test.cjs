const {create}=require('./harness.cjs');
create().run(`
draft=newTestDraft();commitCharacter();showGame();
movePlayerToRegion('lien_city_1');
assert(enterFacility('knightBoard'));render();
const click=label=>$('choices').children.find(child=>child.textContent===label).fire('click');
click('입학시험 보러 가기');
Object.assign(player.stats,KNIGHT_REQUIREMENTS);
player.social='commoner';takeKnightExam();assert(!player.knightSchool.enrolled);
player.social='baron';player.stats.def=4;takeKnightExam();assert(!player.knightSchool.enrolled);
player.stats.def=5;takeKnightExam();assert(player.knightSchool.enrolled);
const t=player.elapsedHours;
click('지능 수업 · 2시간');
assert.equal(player.stats.wis,KNIGHT_REQUIREMENTS.wis+1);assert.equal(player.elapsedHours,t+2);
click('기숙사로 간다');
player.fatigue=50;player.current.sp=1;player.current.mp=1;render();
click('쉬기 · 1시간');assert.equal(player.fatigue,40);assert.equal(player.current.sp,21);assert.equal(player.current.mp,11);
click('취침 · 1시간');assert.equal(player.fatigue,20);
testSetMoney(500);
advanceHours(player.knightSchool.nextTuition-player.elapsedHours);
assert.equal(player.gold,0);assert(player.knightSchool.enrolled);
loadGameSave(JSON.stringify(createGameSave()));
advanceHours(player.knightSchool.nextTuition-player.elapsedHours);
assert(!player.knightSchool.enrolled);assert(player.knightSchool.expelled);
render();assert(!$('choices').children.some(child=>child.textContent==='쉬기 · 1시간'));
`);
create().run(`
draft=newTestDraft();commitCharacter();
startBattle(['goblin','goblin']);
const [hero,foe,other]=battle.actors;
hero.ap=100;
assert(attackReachable(hero,foe,ARTS.basic));
assert(changeBattleFormation(hero,'back'));
assert.equal(hero.ap,0);
assert(!attackReachable(hero,foe,ARTS.basic));
assert(attackReachable(foe,hero,ARTS.basic)); // 전열에 아군이 남아 있지 않으면 후열도 노출됩니다.
assert(attackReachable(hero,foe,ARTS.shortbow_g5_strike));
assert(!attackReachable(hero,other,ARTS.basic));
battle.round++;hero.ap=100;
assert(changeBattleFormation(hero,'front'));
assert(attackReachable(hero,foe,ARTS.basic));
assert(attackReachable(hero,foe,ARTS.shortbow_g5_strike));
`);
console.log('PASS: combat formation, school exam, lessons, double dorm recovery, tuition, expulsion and save restoration');

create().run(`
draft=newTestDraft();commitCharacter();showGame();
movePlayerToRegion('lien_city_1');
testSetMoney(10000);
Object.assign(player.stats,KNIGHT_REQUIREMENTS);
player.social='baron';arrive('knightExam');takeKnightExam();
player.equipped=['weapon_longsword'];player.inventory.weapon_rapier=1;
const before=player.knownArts.length;
for(let i=0;i<10;i++) teachAcademyTechnique(false,player.knightSchool,'dex');
assert.equal(player.knownArts.length,before+1);
assert.equal(ARTS[player.knownArts.at(-1)].requiredWeaponType,'longsword');
player.elapsedHours=HOURS_PER_YEAR-8;
player.knightSchool.nextTuition=player.elapsedHours+HOURS_PER_MONTH;
assert(knightTournamentAvailable());
chooseKnightTournament(false);assert(!knightTournamentAvailable());
player.elapsedHours+=HOURS_PER_YEAR;
player.knightSchool.nextTuition=player.elapsedHours+HOURS_PER_MONTH;
chooseKnightTournament(true);
const weapon=player.arena.weapon;
assert(KNIGHT_WEAPONS.includes(weapon));
for (const [round,[,min,max]] of ARENA_ROUNDS.entries()) {
  const power=combatPower(arenaOpponent(round,weapon).stats);
  assert(power>=min/2 && power<=max/2);
}
startArenaBout();
assert.equal(battle.arenaWeapon,weapon);
assert.deepEqual(equippedItems(battle.actors[0]).filter(id=>GOODS[id].weaponType).map(id=>GOODS[id].weaponType),[weapon]);
assert(!weaponAllowed(battle.actors[0],ARTS.knuckle_g5_strike));
loadGameSave(JSON.stringify(createGameSave()));
assert.equal(player.arena.weapon,weapon);
for (let i=0;i<6;i++) {
  if (!battle) {advanceHours(24);startArenaBout();}
  finishArenaBout(true);
}
assert(player.importantItems.knightTournamentMedal);
assert.equal(currentEvent,'knightTournamentFinished');
`);

create().run(`
draft=newTestDraft();commitCharacter();showGame();
movePlayerToRegion('lien_city_2');player.social='commoner';
Object.assign(player.stats,MAGIC_REQUIREMENTS);
arrive('magicSchoolExam');takeAcademyExam(true);
assert(player.magicSchool.enrolled && !player.knightSchool.enrolled);
Math.random=()=>0;
for (const prefix of ['magicSchool']) {
  rollAcademyIncident(true,player.magicSchool);
  assert.equal(currentEvent,prefix+'Errand');choose(0);assert.equal(currentEvent,'magicSchoolIndex');choose(0);continueEventChoice();
  assert.equal(currentEvent,prefix+'Campus');
}
testSetMoney(400);advanceHours(HOURS_PER_MONTH);
assert(player.magicSchool.enrolled && !player.gold);
`);
console.log('PASS: annual tournament choice and six rounds, half-power foes, loaned weapon, equipment-first lesson reward, and Harion enrollment and incidents');
