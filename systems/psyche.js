'use strict';

let recoveringSanity=false;
function changeSanity(amount,source='event') {
  if (recoveringSanity || !amount || player.dead || traitOn('psychopath')) return;
  if(amount<0&&traitOn('masochist')&&(source==='coercion'||source==='pain')){amount=-amount;publicPleasurePenalty();}
  if (source==='social' && (amount>0 && traitOn('solitude') || amount<0 && traitOn('upright'))) return;
  if (amount>0) {
    if (traitOn('optimistic')) amount*=1.25;
    if (traitOn('emptiness')) amount-=3;
    if (traitOn('happinessAddiction')) {
      amount-=player.happyTolerance;
    }
    amount=Math.max(0,amount);
  } else {
    player.happyStreak=0;
    if (traitOn('philosophy')) amount*=.8;
    if (traitOn('positive')) amount*=.75;
    if (traitOn('optimistic')) amount*=.75;
    if (traitOn('fragileMind')) amount*=1.5;
    if (traitOn('selfLoathing') && Math.random()<.10) amount*=2;
  }
  if(typeof setPortraitEmotion==='function')setPortraitEmotion(amount>0?'안도':'슬픔');
  const previous=player.current.sanity;
  player.current.sanity=clamp(player.current.sanity+amount,0,getStats().sanity);
  if (player.current.sanity>previous && traitOn('happinessAddiction') && ++player.happyStreak%5===0) player.happyTolerance++;
  if (amount<0 && traitOn('selfHarm') && player.current.sanity>0) {
    damagePart(heroBody(),'torso',Math.ceil(-amount*.15));
    checkDeath();
  }
  if (player.current.sanity<=0 && !player.dead) loseSanity();
}
function loseSanity() {
  if (traitOn('selfHarm')) {die('정신력이 바닥났습니다.');return;}
  let years=0;
  const recovery=traitOn('hope')?.4:.2;
  while (Math.random()>=recovery) years++;
  battle=null;
  pendingLoot=[];
  lootOrigin=null;
  encounterShop=null;
  choiceResult=null;
  player.travel=null;
  player.mine=null;
  player.arena=null;
  player.prison=null;
  player.inventory={};
  player.importantItems={identityCard:1};
  player.equipped=[];
  player.accessorySlots={};
  player.clothPlacements={};
  if (namedJoined('thomas')) scheduleThomasDeparture();
  for (const id of Object.keys(player.namedState)) player.namedState[id].joined=false;
  player.allies=[];
  player.allyData={};
  player.positions=['front','front','front','front','front'];
  player.gold=0;
  player.current.sanity=Math.max(1,getStats().sanity*.35);
  recordJourney('기억이 흐린 동안 당신은 보호 시설에서 식사와 잠자리를 제공받았습니다.');
  recoveringSanity=true;
  try {advanceHours(years*HOURS_PER_YEAR);} finally {recoveringSanity=false;}
  if (!player.dead) {
    player.eventStory=null;
    arrive('sanityReturn',{keepLocation:true});
    appendEventStory('response',years+'년이 지나 정신을 되찾았습니다.');
  }
}
function smokeTobacco() {
  const hero=battle?.actors.find(a=>a.player);
  if (player.dead || !canUseCombatItem(hero) || !genuineCount('tobacco')) return;
  const day=timeInfo().day;
  if (player.smoking.day!==day) player.smoking={day,count:0};
  player.smoking.count++;
  addGood('tobacco',-1);
  if (player.smoking.count>=5 && !traitOn('smoker') && Math.random()<.15) player.traits.push('smoker');
  if (battle) {
    addStatus(hero,{id:'tobaccoFocus',turns:3});
    finishCombatItemTurn('담배 사용');
  } else changeSanity(2);
  render();
}
function growthCap() {
  const level=[6,5,4,3,2,1].find(n=>traitOn('growthLimit'+n));
  return level===6?0:level?600-level*100:Infinity;
}
const NAMED_AFFINITY = Object.freeze({recruit:50, romance:80, hostile:-50});
function affinity(id) {return player.namedState[id]?.affinity ?? (namedJoined(id)?NAMED_AFFINITY.recruit:initialAffinity());}
function changeAffinity(id,delta) {
  if (!NAMED[id]) return;
  const score=clamp(affinity(id)+Math.round(delta*(delta>0 && traitOn('sociable')?1.25:delta>0 && traitOn('outsider')?.75:1)),-100,100);
  namedRecord(id).affinity=score;
  if (score<=0 && namedJoined(id) && !battle) {
    const index=player.allies.indexOf('named:'+id);
    const actor=companionActor(index);
    if (actor) namedRecord(id).snapshot=packCompanion(actor);
    player.allies.splice(index,1);
    for(let i=index;i<player.allies.length;i++) {
      if(player.allyData[i+1]) player.allyData[i]=player.allyData[i+1];
      else delete player.allyData[i];
    }
    delete player.allyData[player.allies.length];
    player.positions.splice(index+1,1);
    namedRecord(id).joined=false;
    if (id==='thomas') scheduleThomasDeparture();
    recordJourney(NAMED[id].name+'이 일행을 떠났습니다.');
  }
}
function sceneCompanion(event=currentEvent) {
  if (event==='lukantaBeggar') return 'lukanta';
  if (event==='namedMeeting') return 'lyra';
  if (event==='doctorStein') return 'stein';
  if (EVENTS[event]?.shop==='moriel') return 'moriel';
  if (event.startsWith('lily')) return 'lily';
  return null;
}
function updateAffinityMilestones() {
  for (const [id,ready] of [['moriel',(player.morielTrade?.total||0)>=100000],
    ['lily',(player.lily?.purchased||0)>=30],['stein',steinRecruitReady()]]) {
    if (!ready || player.namedState[id]?.milestone) continue;
    namedRecord(id).milestone=true;
    changeAffinity(id,NAMED_AFFINITY.recruit);
  }
}
function encounterAffinity(id) {
  updateAffinityMilestones();
  if (affinity(id)<=NAMED_AFFINITY.hostile && !namedDead(id) && !namedJoined(id)) {
    startBattle('named:'+id,{notice:NAMED[id].name+'이 무기를 꺼냅니다.'});
    return;
  }
  if ((id!=='lily' || currentEvent!=='lilyBeg') && !namedDead(id) && !namedJoined(id) && player.namedState[id]?.lastGreeting!==timeInfo().day) {
    namedRecord(id).lastGreeting=timeInfo().day;
    changeAffinity(id,5);
    if (id==='lyra') changeSanity(1,'social');
  }
}
function affinityRecruit(id) {
  updateAffinityMilestones();
  if (affinity(id)<NAMED_AFFINITY.recruit || !joinNamed(id)) return;
  arrive('camp');
  render();
}
function attackMemoryKey(actor) {return actor.namedId?'named:'+actor.namedId:actor.templateId || actor.id;}
function rememberedAttacks(actor,target) {
  return actor.player ? player.attackMemory[attackMemoryKey(target)]||0 : 0;
}
function actionCrit(actor,target,stats) {
  const chance=criticalChance(stats.dex,actor.arenaStyle);
  return actor.player && traitOn('findWeakness') && (actor.fightAttacks?.[target.id]||0)>=10 ? chance*1.5:chance;
}
function applySpecialBodySplit(entity,part) {
  if (!(entity.player && traitOn('teratoma')) || part!=='waist') return;
  const lower=/Leg$|Foot$|^groin$|^tail$/;
  const sides=[[],[]];
  for(const [id,value] of Object.entries(entity.body.parts)) if(id!==part && value.hp>0) sides[Number(lower.test(id))].push(id);
  const volume=ids=>ids.reduce((sum,id)=>sum+entity.body.parts[id].max,0);
  const lost=volume(sides[0])>=volume(sides[1])?sides[1]:sides[0];
  for(const id of lost) {
    entity.body.parts[id].hp=0;
    if(!entity.missing.includes(id)) entity.missing.push(id);
  }
}

function canEatKinPart(id) {
  const donor=GOODS[id]?.donor;
  return !player.dead && traitOn('cannibal') && donor?.race===actorRaceInfo(player).id && genuineCount(id)>0;
}
function prepareKinPart(id) {
  if (battle || !canEatKinPart(id) || GOODS[id].donor.processed) return;
  addGood(id,-1);
  addGood(id+'|prepared',1);
  render();
}
function consumeKinPart(id) {
  if (!canEatKinPart(id) || !canUseCombatItem(battle?.actors.find(a=>a.player))) return;
  addGood(id,-1);
  healBody(heroBody(),GOODS[id].donor.processed?5:10);
  consumeFoodEnergy(id);
  finishCombatItemTurn();
  render();
}
function outcomeSentiment(outcome) {
  const positive=outcome.sentiment ? outcome.sentiment==='positive' : !!(outcome.effects?.gold>0 || outcome.effects?.sanity>0 || outcome.effects?.fame>0 ||
    Object.values(outcome.effects?.goods||{}).some(n=>n>0));
  const negative=outcome.sentiment==='negative' || outcome.effects?.gold<0 || outcome.effects?.sanity<0 || outcome.effects?.fame<0 || !!outcome.effects?.loseAllGold || !!outcome.effects?.partDamage;
  return Number(positive)-Number(negative);
}
function outcomeWeight(choice,outcome) {
  const sentiment=outcomeSentiment(outcome);
  let weight=outcome.weight??1;
  const bias=traitOn('protagonist')?.2:traitOn('extra')?-.2:0;
  weight*=1+sentiment*bias;
  const dialog=/대화|설득|부탁|협상/.test(choice.text||'');
  if (dialog) weight*=1+sentiment*(traitOn('sociable')?.2:traitOn('outsider')?-.2:0);
  if (/거짓말|속이기/.test(choice.text||'') && traitOn('liar') && sentiment<0) weight*=.1;
  return weight;
}

function forcedFlight() {
  if (!traitOn('flightHabit') || !battle.psycheLimbLost || Math.random()>=.2) return false;
  const allies=battle.actors.filter(a=>a.side==='ally'&&!a.player);
  const power=actors=>actors.reduce((sum,a)=>sum+combatPower(effective(a),a),0);
  const enemyPower=power(living('enemy')), allyPower=power(allies.filter(a=>a.current.hp>0));
  const defeat=allyPower<enemyPower;
  if (battle.sparring || battle.arena || battle.prisonGuard) return false;
  for (const ally of allies) {
    if (defeat) {
      ally.body.fatal=true;
      if(ally.namedId) killNamed(ally);
    } else if (allyPower<enemyPower*2 && ally.current.hp>0) {
      const leg=ally.body.parts.leftLeg || ally.body.parts.torso;
      damagePart(ally,ally.body.parts.leftLeg?'leftLeg':'torso',Math.ceil(leg.max*(Math.random()<.15?1.05:.8)),true);
    }
  }
  preserveBattleBleeding(battle);
  finishCompanions(allies);
  const encounter=battle;
  battle=null;
  finishDrugEffects(encounter);
  if (player.dead || currentEvent==='sanityReturn') return true;
  for (const ally of allies) if(ally.namedId) changeAffinity(ally.namedId,-35);
  player.travel=null;
  player.mine=null;
  arrive('camp');
  notify('공포를 견디지 못하고 전장에서 도망쳤습니다.');
  return true;
}

function inspiredChoices() {
  if (!traitOn('flashThought')) return [];
  if (player.inspiration?.eventCount!==player.eventCount) player.inspiration={eventCount:player.eventCount,available:Math.random()<.02};
  return player.inspiration.available ? currentEventChoices().filter(c=>c.outcomes?.some(o=>outcomeSentiment(o)>0) && c.outcomes.some(o=>outcomeSentiment(o)<0)) : [];
}
