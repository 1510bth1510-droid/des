const {create}=require('./harness.cjs');
const start='draft=newTestDraft();commitCharacter();showGame();currentEvent="camp";';

create().run(start+`
  arrive('maruTrading');assert.equal(encounterShop.id,'peddler');
  const hours=player.elapsedHours;
  for(let i=0;i<11;i++)refreshMaruStock();
  assert.equal(player.elapsedHours,hours);assert.equal(player.clockMinutes,55);
  loadGameSave(JSON.stringify(createGameSave()));
  refreshMaruStock();assert.equal(player.elapsedHours,hours+1);assert.equal(player.clockMinutes,0);
  assert.equal(currentEvent,'maruTrading');
`);
create().run(start+`
  arrive('lostChild');acceptLostChild();battle=null;
  assert(player.allies.includes('lostChild'));
  const child=player.childEscort;
  player.eventCount=child.due;
  assert(discoverChildParents());const gold=player.gold;
  battle=null;finishChildEscort(false);assert.equal(player.gold,gold+100);assert(!player.allies.includes('lostChild'));
  assert.equal(player.fame,12);assert(player.childResolved);
  assert(!eventEligible(EVENTS.lostChild));
`);
create().run(start+`
  arrive('lostChild');acceptLostChild();battle=null;
  startBattle('goblin');const child=battle.actors.find(a=>a.name===ALLIES.lostChild.name);
  damagePart(child,'head',999);battleResult();assert(player.childEscort.dead);
  battle=null;player.dead=false;player.travel=null;player.fatigue=0;
  assert(discoverChildParents());assert.equal(currentEvent,'childAftermath');takeChildRibbon();
  assert.equal(player.importantItems.childHairRibbon,1);
  player.eventCount=player.childEscort.due;assert(discoverChildParents());
  loadGameSave(JSON.stringify(createGameSave()));battle=null;finishChildEscort();
  assert.equal(player.gold,20);assert(!player.importantItems.childHairRibbon);
`);
create().run(start+`
  arrive('lostChild');acceptLostChild();battle=null;player.eventCount=player.childEscort.due;discoverChildParents();
  battle=null;finishChildEscort(true);assert.equal(player.gold,500);assert.equal(player.stats.up,35);assert.equal(player.fame,-45);
`);
create().run(start+`
  player.stats={...player.stats,hp:600,sp:600,wis:60,str:60,dex:60,agi:60,def:40};
  movePlayerToRegion('lien_city_1');player.social='baron';
  assert(arrive('teacherKnightNotice'));hireTemporaryTeacher(false);
  assert(player.teaching);assert.equal(player.teaching.students.length,10);assert.equal(player.job,'temporaryTeacher');
  const school=player.teaching,student=school.students[0],initial=student.stats.dex;
  teachClass('dex');assert.equal(school.period,1);assert.equal(school.phase,'break');assert(student.stats.dex>initial||student.growth.dex>0);
  const aptitude=student.aptitude,discipline=student.discipline;
  tutorStudent(0,'tutor');assert(student.aptitude>aptitude);
  tutorStudent(1,'counsel');assert(school.students[1].discipline>discipline-100);
  finishTeachingBreak();
  for(let i=1;i<7;i++){teachClass('dex');if(i<6)finishTeachingBreak();}
  assert.equal(school.period,7);assert.equal(school.phase,'after');assert.equal(school.workCredit,1);
  loadGameSave(JSON.stringify(createGameSave()));assert.equal(player.teaching.period,7);
  player.elapsedHours=player.teaching.tournamentAt;
  for(let i=0;i<5;i++)toggleTeacherTeam(i);
  startStudentTournament();assert.equal(currentEvent,'teacherTournament');
  const hp=player.current.hp;
  const entry=player.teaching.tournament;
  for(let steps=0;entry.index<5;steps++){
    assert(steps<500&&!player.dead&&currentEvent==='teacherTournament',JSON.stringify([player.deathReason,currentEvent,entry.index,entry.round]));
    if(!entry.duel){nextStudentBout();continue;}
    entry.duel.student.stats.str=10000;entry.duel.student.stats.dex=10000;entry.duel.student.hp=100000;
    coachStudent('basic');
  }
  nextStudentBout();assert.equal(currentEvent,'teacherOffer');assert.equal(player.current.hp,hp);
  loadGameSave(JSON.stringify(createGameSave()));acceptTeacherPost(true);assert(player.teaching.permanent);assert.equal(player.job,'schoolTeacher');
`);
create().run(start+`
  player.stats.hp=1000;player.stats.str=100;
  arrive('rescueAdventurer');startAdventurerRescue();assert(battle);
  assert(battle.actors.some(a=>a.autoRescue));
  loadGameSave(JSON.stringify(createGameSave()));
  for(const foe of battle.actors.filter(a=>a.side==='enemy'))damagePart(foe,'head',999999);
  battleResult();assert.equal(currentEvent,'rescueAdventurerAfter');
  assert(player.adventurerRescue.alive);
  pendingLoot=[];const gold=player.gold;const reward=player.adventurerRescue.reward;
  departRescueGuild(true);assert(player.travel||!player.adventurerRescue);
  if(player.travel){player.travel=null;arrive('guildHall');}
  assert(!player.adventurerRescue);assert.equal(player.gold,gold+Math.floor(reward/2));
`);
console.log('PASS: five-minute Maru refresh and save, child reunion/death/extortion, seven lessons and tutoring, student-only tournament and appointment, rescued guest battle and guild payout');
create().run(start+`
  player.stats.hp=1000;player.stats.str=100;
  arrive('rescueAdventurer');startAdventurerRescue();
  const guest=battle.actors.find(a=>a.autoRescue);
  damagePart(guest,'head',99999);
  for(const foe of battle.actors.filter(a=>a.side==='enemy'))damagePart(foe,'head',99999);
  battleResult();assert(!player.adventurerRescue.alive);
  pendingLoot=[];departRescueGuild(true);assert.equal(player.importantItems.rescuedAdventurerCard,1);
  if(player.travel)player.travel=null;
  arrive('guildHall');assert(!player.adventurerRescue);assert(!player.importantItems.rescuedAdventurerCard);
`);
create().run(start+`
  player.stats.hp=1000;player.stats.str=100;
  arrive('rescueAdventurer');startAdventurerRescue();
  damagePart(battle.actors.find(a=>a.autoRescue),'head',99999);
  for(const foe of battle.actors.filter(a=>a.side==='enemy'))damagePart(foe,'head',99999);
  battleResult();pendingLoot=[];departRescueGuild(false);assert(!player.adventurerRescue);assert(player.stats.up>=7);
`);
create().run(start+`
  movePlayerToRegion('lien_city_2');
  assert(arrive('teacherMagicNotice'));assert(!teacherAvailable(true));
  for(const [key,n]of Object.entries(MAGIC_REQUIREMENTS))player.stats[key]=n*5;
  assert(teacherAvailable(true));hireTemporaryTeacher(true);
  assert(player.teaching.magic);assert(player.teaching.students.every(s=>s.magic.length));
  const old=createGameSave(),seventh=old.state.player.teaching.students[6];
  seventh.element='none';seventh.magic=[];
  loadGameSave(JSON.stringify(old));
  const school=player.teaching;
  assert(school.students[6].magic.length===2&&school.students[6].magic.every(id=>MAGIC[id].element===school.students[6].element));
  school.phase='after';school.permanent=true;school.workCredit=10;
  const gold=player.gold;advanceHours(HOURS_PER_MONTH);
  assert(player.gold>=gold+450);assert.equal(school.workCredit,0);
  const paid=player.gold;advanceHours(HOURS_PER_MONTH);
  assert.equal(player.gold,paid);
  school.incident=0;resolveTeacherIncident(0);assert.equal(school.incident,null);
  school.days=10;teacherMonthlyEvaluation();const bonus=player.gold;
  teacherMonthlyEvaluation();assert.equal(player.gold,bonus);
  school.days=120;graduateClass();assert.equal(school.graduates,10);
  loadGameSave(JSON.stringify(createGameSave()));assert.equal(player.teaching.graduates,10);
`);
create().run(start+`
  player.stats.hp=1000;player.stats.str=100;
  arrive('rescueAdventurer');startAdventurerRescue();
  const guest=battle.actors.find(a=>a.autoRescue);guest.ap=100;
  battle.bodyTargets={};
  rescueGuestTurn(guest);assert(guest.ap<100);
`);
