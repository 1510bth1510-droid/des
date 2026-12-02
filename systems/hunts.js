'use strict';

const HUNT_SCENES=new Set(['huntShepherd','huntShepherdHill','huntGriffinNest','huntGriffinFight','huntShepherdReturn','huntGranary','huntRatFight','huntBeeFight']);
const HUNT_VILLAGE_QUESTS=['lostSheep','granaryBurrow'];
const BLEED_HOURS=48;

function huntVillage(region=player.region) {
  return ['village','portVillage'].includes(REGIONS[region]?.settlementType);
}
function huntTerrain(forest) {
  const region=currentRegion();
  if (travelAtSea() || player.mine || (player.location!=='gate' && !player.travel)) return false;
  const description=[region.name,region.description].join(' ');
  const roads=forest ? ['lien_village_1','lien_village_2','poliden_city_3','buruksem_city_1'] : ['poliden_city_2','bon_capital','hwan_village_5','lien_village_4','buruksem_city_3'];
  return roads.includes(player.region) || (forest ? /숲|삼림|수림/ : /산맥|산길|산기슭|등성이|골짜기|협곡|절벽|고개|비탈|산지/).test(description);
}
function huntEventAvailable(event) {
  if ([EVENTS.huntOgre,EVENTS.huntHob,EVENTS.huntHound].includes(event)) {
    return huntTerrain(true) && (event!==EVENTS.huntHound || Object.values(player.bleedingWounds).some(at=>at>player.elapsedHours));
  }
  if ([EVENTS.huntBear,EVENTS.huntBasilisk].includes(event)) return huntTerrain(false);
  if (event===EVENTS.huntShepherd) return huntVillage() && !player.shepherdHunts[player.region]?.victory && !travelAtSea();
  if (event===EVENTS.huntGranary) return huntVillage() && !player.granaryHunts[player.region] && !travelAtSea();
  return true;
}
function startHuntEvent(id) {
  if (id==='huntOgre') startBattle('ogre',{notice:currentEventNarration()});
  if (id==='huntBear') startBattle('rollingBear',{huntFirst:getStats().agi<65?'bearRollGrab':null,notice:currentEventNarration()});
  if (id==='huntHob') startBattle('bestiary_15',{huntReinforcements:1+Math.floor(Math.random()*2),notice:currentEventNarration()});
  if (id==='huntHound') startBattle('bestiary_22',{notice:currentEventNarration()});
  if (id==='huntBasilisk') {
    const keen=traitOn('keenEye');
    const warning=keen ? '석상들이 모두 같은 바위틈을 바라보고 있습니다. 당신은 일행에게 그쪽을 똑바로 보지 말라고 경고합니다.\n\n' : '';
    startBattle('basilisk',{huntPetrify:!keen,notice:warning+currentEventNarration()});
  }
}
function configureHuntBattle(options,enemies,allies) {
  if (options.huntFirst) battle.huntFirst=options.huntFirst;
  if (options.huntReinforcements) battle.huntReinforcements=options.huntReinforcements;
  if (options.huntPetrify && allies.length) {
    const target=pick(allies.filter(a=>a.current.hp>0));
    if (target) {
      if (!thomasTakeStatus(target,{id:'petrified',stacks:1,turns:2})) {
        target.statuses.push({id:'petrified',stacks:1,turns:2,addedRound:0});
        log(actorName(target)+" / 석화");
      }
    }
  }
  if (options.huntVengeance) {
    enemies[0].statuses.push({id:'lukantaVengeance',stacks:1,turns:1,addedRound:0,permanent:true});
    log(actorName(enemies[0])+" / 복수심");
  }
}
function advanceHuntCombat() {
  if (battle.round===1 && battle.huntFirst) {
    const enemy=living('enemy')[0];
    const allies=living('ally');
    const target=allies.find(a=>a.player && inFrontLine(a)) || allies.find(inFrontLine) || allies[0];
    const id=battle.huntFirst;
    delete battle.huntFirst;
    if (enemy && target && ARTS[id]) {
      enemy.ap=Math.max(enemy.ap,artAPCost(ARTS[id]));
      enemy.waitedRound=battle.round;
      enemy.position='front';
      log(actorName(enemy)+'의 선제 공격');
      doAction(enemy,target,'art',id);
    }
  }
  if (battle && battle.round===2 && battle.huntReinforcements) {
    const count=battle.huntReinforcements;
    delete battle.huntReinforcements;
    const id='bestiary_15';
    const offset=battle.actors.filter(a=>a.side==='enemy').length;
    for (let i=0;i<count;i++) {
      const enemy=makeActor({...ENEMIES[id],templateId:id},'enemy',offset+i);
      battle.actors.push(enemy);
      battle.encounterPower+=combatPower(enemy.stats);
    }
    if (!living('enemy').some(a=>a.id===battle.targetId)) battle.targetId=living('enemy')[0]?.id;
    log('울음소리를 듣고 홉고블린 '+count+'마리가 합류했습니다.');
  }
}
function huntQuestRegion(id) {
  if (!HUNT_VILLAGE_QUESTS.includes(id)) return null;
  const resolved=region=>id==='lostSheep' ? player.shepherdHunts[region]?.victory : player.granaryHunts[region];
  return Object.keys(REGIONS).filter(region=>huntVillage(region) && !resolved(region) && regionKnown(region) &&
    journeyRoute(player.region,region))
    .sort((a,b)=>travelCost(player.region,a,player.location,'gate')-travelCost(player.region,b,player.location,'gate'))[0] || null;
}
function huntGo(id) {
  if (battle || player.dead || pendingLoot.length) return false;
  if (!arrive(id,{keepLocation:true}) || currentEvent!==id) return false;
  render();
  return true;
}
function huntQuest(id) {
  const active=player.guild.active;
  return active?.templateId===id && !active.proof && active.region===player.region ? active : null;
}
function startHuntFight(scene,ids,options={}) {
  if (!huntGo(scene)) return;
  const quest=options.templateId && huntQuest(options.templateId);
  if (quest) quest.stage='combat';
  startBattle(ids,{...options,questId:quest?.instanceId,notice:currentEventNarration()});
  render();
}
function startHuntQuest(active) {
  if (active.templateId==='lostSheep') huntGo('huntShepherd');
  else if (active.templateId==='granaryBurrow') huntGo('huntGranary');
  else if (active.templateId==='killerBeeHoney') startHuntFight('huntBeeFight',active.quest.enemies,{templateId:'killerBeeHoney'});
  else return false;
  return true;
}
function discoverShepherdReturn() {
  const hunt=player.shepherdHunts[player.region];
  if (!hunt?.due || !hunt.left || hunt.returned || player.elapsedHours<hunt.due || travelAtSea() || eventBlocked('huntShepherdReturn')) return false;
  if (!huntGo('huntShepherdReturn')) return false;
  hunt.returned=true;
  changeFame(-18);
  unlockAchievement('notMyFault');
  render();
  return true;
}
function finishHuntVictory(encounter) {
  if (currentEvent==='huntGriffinFight') {
    const hunt=player.shepherdHunts[player.region];
    if (!hunt || hunt.victory) return;
    hunt.victory=true;
    player.gold+=120;
    encounter.dropLoot.push('sheepMilk','sheepMilk');
    appendEventStory('response','마을로 돌아오자 목동이 우리 문을 열고 달려 나옵니다. 그는 그리핀의 이야기를 듣고 120동화와 양젖 두 병을 건넵니다.');
  } else if (currentEvent==='huntRatFight') {
    if (player.granaryHunts[player.region]) return;
    player.granaryHunts[player.region]=true;
    if (!encounter.questId) player.gold+=90;
    appendEventStory('response',encounter.questId?'이장이 길드에 낼 조사 확인서를 써 줍니다.':'소식을 들은 이장이 창고 입구에서 90동화를 건넵니다.');
  } else if (currentEvent==='huntBeeFight') {
    encounter.dropLoot.push('killerBeeHoney','killerBeeHoney');
    appendEventStory('response','벌 떼가 물러나자 고목 안에서 킬러비 꿀을 채집합니다.');
  }
}
function leaveHunt() {arrive('camp');render();}
function releaseShepherdQuest() {
  const active=huntQuest('lostSheep');
  if (!active) return;
  const board=guildBoard(active.originRegion);
  if (board[active.slot]?.instanceId===active.instanceId) board[active.slot]=drawQuest(active.originRegion,active.slot,active.templateId);
  player.guild.active=null;
  addImportant('questLetter',-1);
}
function renderHuntEvent(root) {
  if (!HUNT_SCENES.has(currentEvent)) return false;
  const add=(text,fn)=>root.append(button(text,fn));
  const leave=()=>add('길을 떠난다',leaveHunt);
  if (currentEvent==='huntShepherd') {
    add('부탁을 받아 산에 오른다',()=>huntGo('huntShepherdHill'));
    add('부탁을 거절한다',()=>{releaseShepherdQuest();leaveHunt();});
  } else if (currentEvent==='huntShepherdHill') {
    if (traitOn('keenEye')) add('절벽 위의 흔적을 살핀다',()=>huntGo('huntGriffinNest'));
    else {
      root.append(paragraph('산비탈을 두루 돌아보아도 양이 어디로 갔는지 알아낼 만한 흔적을 찾지 못했습니다.'));
      add('발길을 돌린다',()=>{releaseShepherdQuest();leaveHunt();});
    }
  } else if (currentEvent==='huntGriffinNest') {
    const chooseNest=killed=>{
      const hunt=player.shepherdHunts[player.region] ||= {};
      if (!hunt.choice) {
        hunt.choice=killed?'kill':'spare';
        changeFame(killed?12:8);
        if (killed) player.stats.up+=8;
        else hunt.due=player.elapsedHours+3*HOURS_PER_YEAR;
      }
      startHuntFight('huntGriffinFight',['griffin'],{huntVengeance:hunt.choice==='kill',templateId:'lostSheep'});
      if (battle) {
        battle.notice=(hunt.choice==='kill'?'새끼들의 울음이 끊깁니다. 돌아온 그리핀은 둥지 안을 보고 당신에게 달려듭니다.\n\n':'새끼들을 살려 두고 둥지 아래에서 기다립니다.\n\n')+battle.notice;
        render();
      }
    };
    const choice=player.shepherdHunts[player.region]?.choice;
    if (choice!=='spare') add('그리핀 새끼들을 죽인다',()=>chooseNest(true));
    if (choice!=='kill') add('새끼들을 살려 두고 기다린다',()=>chooseNest(false));
  } else if (currentEvent==='huntGranary') {
    add('창고 바닥 아래 굴로 들어간다',()=>startHuntFight('huntRatFight',['bestiary_19'],{templateId:'granaryBurrow'}));
    leave();
  } else {
    if (hasBattleAftermath() && hasQuestProof()) appendTravelChoice(root);
    if (hasBattleAftermath() && hasQuestProof()) add('길드에 증표를 제출하러 간다',routeToQuest);
    leave();
  }
  return true;
}

function woundOwner(actor) {return actor.player ? player : actor;}
function worldBleedStacks(actor,part) {
  const until=woundOwner(actor).bleedingWounds?.[part] || 0;
  return Math.max(0,Math.ceil((until-player.elapsedHours)/BLEED_HOURS));
}
function syncBleeding(owner) {
  const wounds=owner.bleedingWounds;
  if (!wounds || !Object.keys(wounds).length && !owner.states?.includes('lingeringBleed')) return;
  let stacks=0;
  for (const [part,until] of Object.entries(wounds)) {
    if (until<=player.elapsedHours || !(owner.body?.parts[part]?.hp>0)) delete wounds[part];
    else stacks+=Math.ceil((until-player.elapsedHours)/BLEED_HOURS);
  }
  owner.states=(owner.states || []).filter(id=>id!=='lingeringBleed');
  if (stacks) owner.states.push('lingeringBleed');
  owner.worldStatusStacks ||= {};
  if (stacks) owner.worldStatusStacks.lingeringBleed=stacks;
  else delete owner.worldStatusStacks.lingeringBleed;
}
function expireBleeding() {
  syncBleeding(player);
  for (const saved of Object.values(player.allyData)) syncBleeding(saved);
  for (const record of Object.values(player.namedState)) if (record.snapshot) syncBleeding(record.snapshot);
}
function preserveBattleBleeding(encounter) {
  if (encounter.bleedingSettled) return;
  encounter.bleedingSettled=true;
  for (const actor of encounter.actors || []) {
    if (actor.side!=='ally' || actor.current.hp<=0) continue;
    const owner=woundOwner(actor);
    owner.bleedingWounds ||= {};
    for (const state of actor.statuses || []) {
      const part=state.part || 'torso';
      if (state.id!=='bleeding' || state.stacks<=0 || !state.permanent && state.turns<=0 || !(actor.body.parts[part]?.hp>0)) continue;
      owner.bleedingWounds[part]=Math.max(owner.bleedingWounds[part] || 0,player.elapsedHours)+BLEED_HOURS*state.stacks;
    }
    syncBleeding(owner);
    if (!actor.player) {
      const index=player.allies.indexOf('named:'+actor.namedId);
      if (index>=0) namedRecord(actor.namedId).snapshot=packCompanion(actor);
      const slot=Number(actor.id.split('-').at(-1));
      const saved=player.allyData[slot];
      if (saved && player.allies[slot] && (!actor.namedId || player.allies[slot]==='named:'+actor.namedId)) {
        saved.bleedingWounds=copy(actor.bleedingWounds);
        syncBleeding(saved);
      }
    }
  }
}
function battleBleed(actor,part) {
  return actor.statuses?.find(st=>st.id==='bleeding' && (st.part || 'torso')===part && st.stacks>0 && (st.permanent || st.turns>0));
}
function openBleedingTargets() {
  const active=battle?.actors.find(a=>a.id===battle.activeId && a.side==='ally');
  const actors=battle ? living('ally').map(a=>[null,a]) : [[null,heroBody()],...player.allies.map((_,index)=>[index,companionActor(index)])];
  const root=$('healing-parts');
  root.replaceChildren();
  for (const [index,actor] of actors) {
    if (!actor || actor.current.hp<=0) continue;
    for (const part of Object.keys(actor.body.parts)) {
      if (actor.body.parts[part].hp<=0 || !worldBleedStacks(actor,part) && !battleBleed(actor,part)) continue;
      root.append(button(actorName(actor)+" / "+BODY_PARTS[part]+' 지혈하기',()=>{
        if (!genuineCount('medicalCloth') || !canUseCombatItem(active) || battle && !battle.actors.includes(actor)) return;
        const st=battle && battleBleed(actor,part);
        const owner=woundOwner(actor);
        if (st) {
          if (!--st.stacks) actor.statuses=actor.statuses.filter(s=>s!==st);
        } else if (worldBleedStacks(actor,part)) {
          if (battle) owner.bleedingWounds[part]-=BLEED_HOURS;
          else delete owner.bleedingWounds[part];
        } else return;
        syncBleeding(owner);
        addGood('medicalCloth',-1);
        if (!battle && index!==null) {
          saveCompanion(index,actor);
          if (actor.namedId) namedRecord(actor.namedId).snapshot=packCompanion(actor);
        }
        $('healing-dialog').close();
        finishCombatItemTurn('의료용 천 사용');
        render();
      }));
    }
  }
  if (!root.children.length) return notify('지혈할 부위가 없습니다.');
  $('healing-dialog').showModal();
}

function validateHuntState(snapshot) {
  const p=snapshot.player;
  const checkWounds=owner=>{
    const w=owner?.bleedingWounds;
    if (w!==undefined && (!w || typeof w!=='object' || Array.isArray(w) ||
        Object.entries(w).some(([part,until])=>!BODY_PARTS[part] || typeof until!=='number' || !Number.isFinite(until) || until<0))) throw Error('출혈 기록 오류');
  };
  for (const owner of [p,...Object.values(p.allyData || {}),...Object.values(p.namedState || {}).map(r=>r.snapshot),
    ...(snapshot.battle?.actors || [])]) checkWounds(owner);
  if (p.shepherdHunts!==undefined && (!p.shepherdHunts || Array.isArray(p.shepherdHunts) || typeof p.shepherdHunts!=='object' ||
      Object.entries(p.shepherdHunts).some(([region,record])=>!huntVillage(region) || !record || typeof record!=='object' ||
        (record.choice && !['kill','spare'].includes(record.choice)) ||
        (record.due!==undefined && (!Number.isFinite(record.due) || record.due<0))))) throw Error('목동 의뢰 기록 오류');
  if (p.granaryHunts!==undefined && (!p.granaryHunts || Array.isArray(p.granaryHunts) || typeof p.granaryHunts!=='object' ||
      Object.entries(p.granaryHunts).some(([region,done])=>!huntVillage(region) || done!==true))) throw Error('창고 의뢰 기록 오류');
}
