const {create}=require('./harness.cjs');
function game(random=.5){
  const h=create(undefined,random);
  h.run("draft=newTestDraft();commitCharacter();assert(hasRun);");
  return h;
}

game().run(`
  assert.equal(draft.handedness,'rightHanded');
  assert.equal(HOURS_PER_YEAR,2880);
  assert.equal(HOURS_PER_MONTH,240);
  player.elapsedHours=HOURS_PER_YEAR;
  assert.equal(age(),19);
  assert.deepEqual([timeInfo().year,timeInfo().month,timeInfo().monthDay],[2,1,1]);
  assert(raceHasAncestor('beast_bear','beast') && raceHasAncestor('demihuman_bear','demihuman'));
  assert(criticalChance(5)<criticalChance(30));
  assert(criticalChance(10000)<=.12);
  assert.equal(SIDE_GOALS.firstBlood.conditions.kills.min*2,GOALS.slayer.conditions.kills.min);
`);

game(.99).run(`
  startBattle('goblin',{enemyTemplate:{stats:{...ENEMIES.goblin.stats,str:1000},arts:['basic']}});
  let enemy=battle.actors[1];
  ARTS.basic={...ARTS.basic,sureHit:true};
  Math.random=()=>0;
  enemy.ap=100;
  const untouched=player.body.parts.torso.hp;
  doAction(enemy,battle.actors[0],'art','basic');
  assert.equal(battle.interruption,'survive');
  assert(battleResult());
  assert.equal(currentEvent,'lastBreath');
  assert(player.firstAttackSurvived && !player.dead);
  assert.equal(player.body.parts.head.hp,1);
  assert.equal(player.body.parts.torso.hp,untouched);
  startBattle('goblin',{enemyTemplate:{stats:{...ENEMIES.goblin.stats,str:1000}}});
  enemy=battle.actors[1];enemy.ap=100;
  doAction(enemy,battle.actors[0],'art','basic');
  assert(!battle.interruption);
  battleResult();assert(player.dead);
`);

game().run(`
  player.region='poliden_capital';
  assert(arrive('lilyBeg'));assert.equal(lilyAge(),12);
  testSetMoney(20000);
  renderEvent();
  document.getElementById('choices').children.find(n=>n.textContent.includes('건네기')).fire('click');
  assert.equal(player.lily.donated,5);choiceResult=null;
  player.lily.donated=50;
  assert(!eventEligible(EVENTS.lilyBreadShop));
  player.elapsedHours=5*HOURS_PER_YEAR;
  player.region='east_town';
  assert(!eventEligible(EVENTS.lilyBeg));
  assert.equal(lilyAge(),17);assert(arrive('lilyBreadShop'));
  for (let i=0;i<30;i++) {
    renderEvent();document.getElementById('choices').children.find(n=>n.textContent.includes('구매하기')).fire('click');
  }
  assert.equal(player.inventory.lilyBread,30);
  player.current.mp=0;use('lilyBread');applyHealingItem('lilyBread','torso');
  assert.equal(player.current.mp,0); // 일반 빵의 섭취에는 마나 회복이 없습니다.
  assert(arrive('lilyRecruit'));renderEvent();
  document.getElementById('choices').children.find(n=>n.textContent.includes('함께 가기')).fire('click');
  assert(namedJoined('lily'));
  assert(companionActor(0).knownArts.includes('knuckle_g3_defense'));
  battle=null;startBattle('goblin');
  const hero=battle.actors[0],lily=battle.actors[1];
  damagePart(hero,'torso',5);hero.current.mp=0;lily.ap=100;
  assert(usable(lily,'art','lilyBreadArt'));
  const hp=hero.current.hp;
  doAction(lily,pickedTarget(lily,ARTS.lilyBreadArt),'art','lilyBreadArt');
  assert(hero.current.hp>hp && hero.current.mp>0);
`);

game().run(`
  player.stats.up=30;testSetMoney(500);const climate=weatherAt;weatherAt=(...args)=>({...climate(...args),temperature:20,windSpeed:0,humidity:55});
  recordCrime('bounty');
  assert.equal(lawRecord().bounty,150);
  assert.equal(lawRecord().fine,300);
  const home=jurisdiction();player.region='poliden_capital';syncLocalWarrants(home);
  assert(!player.states.includes('bounty'));
  const abroad=jurisdiction();player.region='central_town';syncLocalWarrants(abroad);
  assert(player.states.includes('bounty'));
  currentEvent='guildHall';payLawAmount('bounty',50);assert.equal(lawRecord().bounty,100);
  payLawAmount('bounty',100);assert(player.states.includes('wanted'));
  currentEvent='cityHall';payLawAmount('fine',300);assert(!player.states.includes('wanted'));
  player.inventory={...testCoinBag(),travelBread:1};player.equipped=['weapon_longsword'];
  startBattle('gatekeeper');damagePart(battle.actors[0],'torso',9999);battleResult();
  assert.equal(player.body.parts.torso.hp,1);assert(!player.dead && player.prison);
  assert(!Object.keys(player.inventory).length && !player.equipped.length);if(player.prison?.escort){const randomBefore=Math.random;Math.random=()=>.6;for(let steps=player.prison.escort.remaining+1;player.prison?.escort&&steps>0;steps--)advancePrisonEscort();assert(!player.prison?.escort,JSON.stringify([player.deathReason,currentEvent,player.dead,player.prison?.escort,!!battle]));Math.random=randomBefore;}
  assert.equal(player.prison.releaseAt-player.elapsedHours,240);
  developer.enabled=true;assert(devRestore(devCapture()));
  assert(player.prison.stash.inventory.travelBread===1);
  const strength=player.stats.str;trainAtLodging('str',4);assert.equal(player.stats.str,strength);
  player.stats.dex=20;renderEvent();
  {let rolls=[0,.8];Math.random=()=>rolls.shift()??.8;}attemptPrisonEscape();
  Math.random=()=>.8;prisonAdvance();assert.equal(player.prison.encounters,3);
  for(let i=0;i<3;i++){
    damagePart(battle.actors[1],'head',9999);battleResult();
    if(player.prison.encounters)prisonAdvance();
  }
  prisonExit(true,true);assert(!player.prison && player.states.includes('bounty'));
  assert.equal(player.inventory.travelBread,1);assert(player.equipped.includes('weapon_longsword'));
`);

game().run(`
  player.region='east_town';testSetMoney(50);
  assert(arrive('arenaVisit'));arenaBet(10);assert.equal(player.gold,40);
  continueEventChoice();enterArenaTournament();
  player.equipped=['weapon_longsword'];
  for(let i=0;i<6;i++){
    startArenaBout();
    assert(battle.arena);
    const enemy=battle.actors[1], range=ARENA_ROUNDS[i];
    assert(combatPower(enemy.stats)>=range[1] && combatPower(enemy.stats)<=range[2]);
    assert(!equippedItems(battle.actors[0]).includes('weapon_longsword'));
    assert.equal(Math.min(...enemy.knownArts.filter(id=>id.startsWith('knuckle')).map(id=>ARTS[id].grade)),range[3]);
    damagePart(enemy,'head',99999);battleResult();
    if(i<5) {
      assert.equal(currentEvent,'arenaLodging');
      assert.equal(player.arena.readyAt-player.elapsedHours,24);
      trainAtLodging('dex',3);spendTime(21);
    }
  }
  assert.equal(currentEvent,'arenaFinished');
  assert(player.importantItems.arenaMedal_east_town);
  assert(!player.arena && !player.dead);
`);

game().run(`
  testSetMoney(50);arrive('peddlerTrap');const hp=player.body.parts.torso.hp;
  choose(1);assert.equal(player.gold,0);assert(player.body.parts.torso.hp<hp);
  choiceResult=null;player.traits.push('poisonProof');testSetMoney(50);
  arrive('peddlerTrap');choose(1);assert(battle && player.gold===50);
  battle=null;player.region='central_forest';
  assert(arrive('forestFeast'));const prey=player.forestPrey;
  choose(1);assert.equal(battle.actors[1].templateId,prey);assert.equal(battle.actors[0].ap,100);
`);
game().run(`
  player.region='lien_village_1';player.stats.cha=2;player.stats.up=10;
  const partner=borderPartner();assert(partner);
  assert(arrive('borderNegotiation'));mediateBorder();choiceResult=null;
  assert(player.states.includes('wanted'));
  assert(lawRecord(jurisdiction(partner)).wanted);
  const origin=player.region;player.region=partner;
  assert(checkTownGate(origin));assert.equal(currentEvent,'lawGate');
  player.traits.push('unnoticed');passTownGate(true);assert(!battle && !player.gateEntry);
  recordCrime('bounty');
  assert(arrive('bountyAmbush'));const weak=battle.actors[1].stats.str;
  battle=null;lawRecord().bounty=300;
  assert(arrive('bountyAmbush'));assert(battle.actors[1].stats.str>weak);
`);

console.log('PASS: calendar, critical scaling, one-time survival, Lily, warrants, prison recovery, six arena rounds, and new encounters');
