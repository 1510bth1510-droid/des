'use strict';

const TOWER_CITY='buruksem_capital';
const TOWER_EVENTS=['towerGate','towerExam','towerExamWon','towerExamLost','towerGuardFight','towerFloor','towerFight','towerCeiling','towerScene'];
const TOWER_APEX=['bestiary_61','bestiary_88','bestiary_89'];
const TOWER_ROSTERS=[
  ['caughtHound','granaryEcho'],['granaryEcho','borrowedShadow','nerasFerryman'],
  ['borrowedShadow','nerasFerryman','pausedArchive'],['pausedArchive','nerasFerryman','caughtHound']
];
function towerTier(floor) {return floor<30?0:floor<80?1:floor<150?2:3;}
function towerOpponent(floor,strong=false) {
  const tier=towerTier(floor);
  const [min,max]=[[500,1000],[1000,3000],[3000,4000],[4000,5000]][tier];
  const id=floor===200?'dawnAfterimage':pick(TOWER_ROSTERS[tier]);
  const source=ENEMIES[id];
  const power=strong?combatPower():0;
  const low=strong?Math.ceil(power*1.1):min;
  const high=strong?Math.floor(power*1.5):max;
  const target=!strong && floor===200?5000:low+Math.floor(Math.random()*Math.max(1,high-low+1));
  const base = {...BASE_STATS};
  for (const [key,value] of Object.entries(source.stats)) base[key] = Array.isArray(value) ? (value[0]+value[1])/2 : value;
  const ratio=target/combatPower(base);
  const stats=Object.fromEntries(Object.entries(base).map(([key,n])=>[key,Math.max(DEATH_STATS.includes(key)?1:0,Math.floor(n*ratio))]));
  stats.cha+=target-combatPower(stats);
  return {id, template:{stats,reward:{gold:Math.floor(target/20),xp:Math.floor(target/4)}}};
}
function towerGo(event) {
  arrive(event,{keepLocation:true,keepChanges:true});
  render();
}
function towerExam() {
  if (battle || currentEvent!=='guildHall' || player.region!==TOWER_CITY || player.gold<100 || player.importantItems.towerPermit) return;
  player.gold-=100;
  player.travel=null;
  arrive('towerExam',{keepLocation:true});
  startBattle('towerExaminer',{solo:true,sparring:true,towerMode:'exam'});
  render();
}
function openTower() {
  if (battle || player.dead || player.region!==TOWER_CITY || !player.importantItems.towerPermit && !player.tower.guardsDefeated) return;
  player.travel=null;
  player.location='fallenTower';
  towerGo(player.tower.cleared>=200?'towerCeiling':'towerFloor');
}
const TOWER_ROOMS = {
  fight:[39,'기척이 들리는 방'], rest:[15,'바람이 잦아드는 방'], experiment:[10,'실험대'],
  explorer:[9,'탐사원의 흔적'], loot:[12,'버려진 보관함'], sacrifice:[4,'제단'],
  strong:[8,'강한 마력이 느껴지는 방'], graft:[3,'이식술사의 작업실']
};
function towerRoomRoll() {
  let roll=Math.random()*100;
  return Object.keys(TOWER_ROOMS).find(id=>(roll-=TOWER_ROOMS[id][0])<0) || 'fight';
}
function towerRoutes() {
  const tower=player.tower;
  tower.routes ||= Array.from({length:3},towerRoomRoll);
  return tower.routes;
}
function startTowerFloor(index=0) {
  if (currentEvent!=='towerFloor' || battle || pendingLoot.length || player.region!==TOWER_CITY || player.tower.cleared>=200) return;
  const tower=player.tower;
  const floor=tower.cleared+1;
  const room=tower.room ||= !player.importantItems.towerMap && ((tower.steps||0)>=4 || Math.random()<.18)
    ? 'map' : floor===200 && (tower.steps||0)===9 ? 'fight' : towerRoutes()[index];
  if (room==='fight' || room==='strong') {
    const {id,template}=tower.opponent ||= towerOpponent(floor,room==='strong');
    arrive('towerFight',{keepLocation:true});
    startBattle(id,{towerMode:'floor',enemyTemplate:template,notice:floor+"층 / "+ENEMIES[id].description});
    render();
  } else towerGo('towerScene');
}
function towerFloorLoot(floor,guaranteed=false) {
  const tier=towerTier(floor);
  if (guaranteed || floor%10===0 || Math.random()<.22) {
    const books=Object.keys(GOODS).filter(id=>GOODS[id].effects?.learnMagic?.length && GOODS[id].grade>=Math.max(1,4-tier));
    const equipment=Object.keys(CONTENT_DATA.tables.goods).filter(id=>GOODS[id].kind==='equipment' && GOODS[id].grade<=4-tier && !GOODS[id].uniqueKey && !GOODS[id].ucus);
    const talents=Object.keys(GOODS).filter(id=>id.startsWith('towerTalent_'));
    return [pick(['towerRelic','towerTreasure',pick(books)||'towerRelic',pick(equipment)||'towerTreasure',pick(talents)])];
  }
  return [];
}
function finishTowerCombat(mode) {
  if (mode==='guard') {
    player.tower.guardsDefeated=true;
    openTower();
    return;
  }
  if (mode==='apex') {
    arrive('towerCeiling',{keepLocation:true,keepChanges:true});
    pendingLoot=['towerTreasure'];
    lootOrigin='tower';
    render();
    return;
  }
  if (mode==='floor') completeTowerRoom();
}
function completeTowerRoom(loot=[]) {
  const tower=player.tower;
  tower.path=[...(tower.path||[]),tower.room];
  delete tower.room;
  delete tower.opponent;
  delete tower.routes;
  delete tower.offers;
  delete tower.aided;
  tower.steps=(tower.steps||0)+1;
  if (tower.steps===10) {
    tower.cleared++;
    tower.steps=0;
    delete tower.path;
  }
  arrive(tower.cleared===200?'towerCeiling':'towerFloor',{keepLocation:true,keepChanges:true});
  if (loot.length) {
    pendingLoot=[...pendingLoot,...loot];
    lootOrigin='tower';
  }
  render();
}
function claimTowerTeachings() {
  if (currentEvent!=='towerCeiling' || player.tower.rewarded || player.tower.cleared!==200) return;
  player.tower.rewarded=true;
  addImportant('towerManaReservoir');
  player.current.mp=getStats().mp;
  for (const id of ['towerStop','towerCurse']) if (!player.knownMagic.includes(id)) player.knownMagic.push(id);
  const weapon=equippedItems(heroBody()).map(id=>GOODS[id].weaponType).find(type=>ARTS['towerFinish_'+type]) || 'unarmed';
  const technique='towerFinish_'+weapon;
  if (!player.knownArts.includes(technique)) player.knownArts.push(technique);
  appendEventStory('response','멎어 있는 한순간, 쓰이지 못한 최후, '+ARTS[technique].name+'을 익혔습니다.');
  render();
}
function renderTower(root) {
  if (!TOWER_EVENTS.includes(currentEvent)) return false;
  disableWorldActions();
  const leave=()=>{if(player.location==='fallenTower')player.location='gate';towerGo('camp');};
  if (currentEvent==='towerGate') {
    root.append(button('입장 허가증 보여주기',openTower,!player.importantItems.towerPermit),
      button('봉쇄 기사 습격하기',()=>{
        if (currentEvent!=='towerGate' || battle || player.tower.guardsDefeated) return;
        player.travel=null;
        arrive('towerGuardFight',{keepLocation:true});
        startBattle(['towerKnight','towerKnight'],{towerMode:'guard'});
        render();
      },player.tower.guardsDefeated),
      button('마탑에 들어가기',openTower,!player.tower.guardsDefeated),
      button('입구 주변 기록 살피기',()=>towerGo('fallenTower')),
      button('물러나기',leave));
  } else if (currentEvent==='towerFloor') {
    const steps=player.tower.steps||0;
    root.append(paragraph((player.tower.cleared+1)+"층 / "+steps+'/10'));
    if (player.importantItems.towerMap && !player.tower.room && !(player.tower.cleared===199 && steps===9)) {
      const route=document.createElement('div');
      route.className='tower-nodes';
      const path=paragraph(['입구',...(traitOn('badDirection')?[]:player.tower.path||[]).map(id=>id==='map'?'지도 발견':TOWER_ROOMS[id]?.[1])].filter(Boolean).join(" -> "));
      route.append(path);
      (traitOn('badDirection')?towerRoutes().slice(0,1):towerRoutes()).forEach((id,index)=>route.append(button('경로 '+(index+1)+" / "+TOWER_ROOMS[id][1],()=>startTowerFloor(index))));
      root.append(route);
    } else root.append(button('다음 방으로 이동하기',()=>startTowerFloor()));
  } else if (currentEvent==='towerScene') {
    renderTowerRoom(root);
    return true;
  } else if (currentEvent==='towerCeiling') {
    if (player.tower.rewarded && player.importantItems.towerManaReservoir) root.append(button("마나 저장고 충전 / 2시간",()=>{
      if (currentEvent!=='towerCeiling' || battle || player.dead) return;
      spendTime(2);
      if (!player.dead) player.current.mp=getStats().mp;
      render();
    }));
    if (player.tower.rewarded) for (const id of TOWER_APEX) {
      root.append(button(ENEMIES[id].name+'의 봉인에 도전하기',()=>{
        if (battle || currentEvent!=='towerCeiling') return;
        arrive('towerFight',{keepLocation:true});
        startBattle(id,{towerMode:'apex',notice:ENEMIES[id].description});
        render();
      }));
    }
    root.append(button('첫 새벽의 기록 배우기',claimTowerTeachings,player.tower.rewarded));
  } else if (currentEvent==='towerExamWon' || currentEvent==='towerExamLost') {
    root.append(button('길드로 돌아가기',()=>towerGo('guildHall')));
    return true;
  }
  if (currentEvent!=='towerGate') root.append(button('마탑에서 나오기',()=>towerGo('towerGate')));
  return true;
}

function towerPatternOf(actor) {
  return battle && ENEMIES[actor?.templateId]?.towerPattern;
}
function towerEnemyTurn(actor) {
  const pattern=towerPatternOf(actor);
  if (!pattern || actor.side!=='enemy') return false;
  const target=living('ally').find(a=>a.player) || living('ally')[0];
  if (!target) return false;
  const stage=actor.towerStage || 0;
  actor.ap-=100;
  actor.waitedRound=battle.round;
  if (!actor.towerWindup) {
    delete actor.towerOpening;
    const clue=pattern==='guard' || ['mix','final','apex'].includes(pattern) && stage%2===0 ? 'guard':'interrupt';
    actor.towerWindup={clue,hit:false};
    const text=clue==='guard'?'몸통 쪽으로 시간이 겹칩니다. 다음 턴에 방어해야 합니다.':'머리의 마나가 모입니다. 발동 전에 머리를 공격해야 합니다.';
    actionNotice(actor,'예고');
    log(actorName(actor)+" / "+text);
  } else {
    const {clue,hit}=actor.towerWindup;
    delete actor.towerWindup;
    actor.towerStage=stage+1;
    if (clue==='guard' ? target.guarding : hit) {
      actor.towerOpening=true;
      log(actorName(actor)+" / 패턴이 무너져 빈틈이 열렸습니다.");
    } else {
      log(actorName(actor)+" / 예고한 공격이 몸통을 덮칩니다.");
      damagePart(target,'torso',Math.ceil(target.body.parts.torso.max*(pattern==='apex'?1.2:.75)));
    }
  }
  return true;
}
function towerAdjustedDamage(actor,target,skill,part,damage,preview=false) {
  const pattern=towerPatternOf(target);
  if (!pattern || actor.side===target.side || !damage) return damage;
  if (!target.towerOpening && target.towerWindup?.clue==='interrupt' && part==='head') {
    if (!preview) target.towerWindup.hit=true;
    return pattern==='apex'?0:1;
  }
  if (!target.towerOpening) return 0;
  if (pattern==='apex' && !(skill.towerFinisher && target.towerCursed && towerFrozen(target))) return 0;
  if (pattern==='apex') {
    const vital=vitalParts(target).includes(part);
    if (!preview) target.towerFinisherHit=vital;
    return vital ? Math.max(damage,target.body.parts[part].hp) : 0;
  }
  return damage;
}
function towerFrozen(actor) {
  const owner=battle?.actors.find(a=>a.id===battle.towerTimeOwner && a.current.hp>0);
  return !!owner && actor.side!==owner.side;
}
function towerTimeRound() {
  if (!battle.towerTimeOwner) return;
  const actor=battle.actors.find(a=>a.id===battle.towerTimeOwner && a.current.hp>0);
  if (!actor || actor.current.mp<400) {
    delete battle.towerTimeOwner;
    log('붙들었던 시간이 다시 흐릅니다.');
  } else actor.current.mp-=400;
}
function applyTowerSpell(actor,id) {
  if (id==='towerStop') {
    if (battle.towerTimeOwner===actor.id) {
      delete battle.towerTimeOwner;
      log('붙들었던 시간이 다시 흐릅니다.');
      return;
    }
    battle.towerTimeOwner=actor.id;
    for (const target of living(actor.side==='ally'?'enemy':'ally')) delete target.pendingCast;
    log(actorName(actor)+" / 적의 시간이 멎었습니다.");
  } else {
    for (const target of living(actor.side==='ally'?'enemy':'ally')) {
      target.towerCursed=true;
      for (const [id,status] of Object.entries(BATTLE_STATUSES)) {
        if (status.beneficial || id==='magicIsolation' || id==='stat' || id.startsWith('spellMark_')) continue;
        const stacks=status.stackable===false?1:(status.maxStacks || 999);
        const part=id==='frozen' || id==='bleeding'?'torso':undefined;
        if (thomasTakeStatus(target,{id,part,stacks,turns:status.duration||3},actor)) continue;
        const existing=target.statuses.find(s=>s.id===id && s.part===part);
        if (existing) Object.assign(existing,{stacks,turns:Math.max(existing.turns,3),addedRound:battle.round});
        else target.statuses.push({id,part,stacks,turns:status.duration||3,addedRound:battle.round});
      }
      for (const key of ['str','agi','dex','def','wis']) {
        const existing=target.statuses.find(s=>s.id==='stat' && s.key===key && s.amount===-2);
        const effect={id:'stat',key,amount:-2,stacks:BATTLE_STATUSES.stat.maxStacks,turns:3,addedRound:battle.round};
        if (thomasTakeStatus(target,effect,actor)) continue;
        if (existing) Object.assign(existing,effect);
        else target.statuses.push(effect);
      }
    }
    log(actorName(actor)+" / 모든 적에게 최후의 저주를 겁니다.");
  }
}

function releaseTowerCompanion(index) {
  const actor=companionActor(index);
  if (actor?.namedId) killNamed(actor);
  player.allies.splice(index,1);
  for (let i=index;i<player.allies.length;i++) {
    if (player.allyData[i+1]) player.allyData[i]=player.allyData[i+1];
    else delete player.allyData[i];
  }
  delete player.allyData[player.allies.length];
  player.positions.splice(index+1,1);
}
function towerLootItems() {
  return Object.keys(GOODS).filter(id=>id==='towerRelic' || id==='towerTreasure' || id.startsWith('towerTalent_'));
}
function renderTowerRoom(root) {
  const room=player.tower.room;
  const finish=(action,loot=[])=>()=>{
    if (currentEvent!=='towerScene' || player.dead || player.tower.room!==room) return;
    action?.();
    if (!player.dead) completeTowerRoom(loot);
  };
  const add=(label,action,disabled=false)=>root.append(button(label,action,disabled));
  if (room==='map') {
    root.append(paragraph('벽의 홈에 계단과 갈림길이 새겨진 접이식 지도가 끼어 있습니다.'));
    add('마탑 지도 챙기기',finish(()=>addImportant('towerMap')));
    return;
  }
  if (room==='rest') {
    root.append(paragraph('돌문을 닫으면 복도의 소음이 멎습니다.'));
    add('두 시간 쉬기',finish(()=>{spendTime(2,0,'rest');healBody(player,Math.ceil(getStats().hp*.12));}));
  } else if (room==='experiment') {
    root.append(paragraph('실험대의 유리관에는 능력치를 마나로 옮긴 기록이 남아 있습니다. 일부 기록에는 손실만 적혀 있습니다.'));
    for (const [key,stat] of Object.entries(STAT_DEFS)) if(key!=='mp' && key!=='up') {
      add(stat.label+' 10을 마나로 바꾸기',finish(()=>{
        if (player.stats[key]<=10) return;
        player.stats[key]-=10;
        const success=Math.random()>=.12;
        if(success)player.stats.mp+=10;
        checkDeath('마탑의 실험으로 생존 능력치를 잃었습니다.');
        notify(success?stat.label+" -10 / 최대 마나 +10":stat.label+" -10 / 마나 변화 없음");
      }),!(player.stats[key]>10));
    }
  } else if (room==='explorer') {
    root.append(paragraph('벽에 기대 누운 탐사원이 떨리는 손으로 자기 보따리를 가리킵니다.'));
    if (!player.tower.aided) {
      for (const id of Object.keys(player.inventory).filter(id=>genuineCount(id) && GOODS[id]?.effects?.restore?.hp>0)) {
        add(GOODS[id].name+' 건네기',()=>{
          if (currentEvent!=='towerScene' || player.tower.room!=='explorer' || player.tower.aided || !genuineCount(id)) return;
          addGood(id,-1);
          player.tower.aided=true;
          render();
        });
      }
    } else {
      root.append(paragraph("\"살려 주셨군요. 여기서 주운 물건끼리라면 바꿀 수 있습니다.\""));
      const wares=towerLootItems();
      player.tower.offers ||= Array.from({length:2},()=>pick(wares));
      for (const id of [...new Set([...wares,...(player.tower.foundGoods||[])])].filter(id=>genuineCount(id) && GOODS[id])) {
        for (const offer of new Set(player.tower.offers.filter(offer=>offer!==id))) {
          add(GOODS[id].name+" -> "+GOODS[offer].name,()=>{if(genuineCount(id)) finish(()=>addGood(id,-1),[offer])();});
        }
      }
    }
  } else if (room==='loot') {
    root.append(paragraph('나무 상자의 뚜껑이 반쯤 열려 있습니다.'));
    add('상자 열기',()=>{
      if (currentEvent!=='towerScene' || player.tower.room!=='loot') return;
      completeTowerRoom(towerFloorLoot(player.tower.cleared+1,true));
    });
  } else if (room==='sacrifice') {
    root.append(paragraph('제단에 새겨진 문장에는 한 사람을 바치면 원하는 능력이 20 오른다고 적혀 있습니다.'));
    renderTowerPayment(root,Object.keys(STAT_DEFS).filter(key=>key!=='up').map(key=>[key,STAT_DEFS[key].label+' +20']),
      (index,key)=>{if(player.allies[index] && Object.hasOwn(STAT_DEFS,key) && key!=='up') finish(()=>{releaseTowerCompanion(index);player.stats[key]+=growthAmount(key,20);})();});
  } else if (room==='graft') {
    root.append(paragraph("이식술사가 말합니다. \"재료는 가져온 것을 쓰지. 대가는 네 곁의 사람 하나다.\""));
    renderTowerPayment(root,Object.keys(player.inventory).filter(eligibleDonor).map(id=>[id,GOODS[id].name]),(index,id)=>{
      if (performGraft(id,true,index) && !player.dead) completeTowerRoom();
    });
  }
  add('지나가기',finish());
}

function renderTowerPayment(root,options,pay) {
  if (!player.allies.length || !options.length) return;
  const select=(entries,label)=>{
    const control=document.createElement('select');
    control.setAttribute('aria-label',label);
    for(const [id,name] of entries){
      const option=document.createElement('option');
      option.value=String(id);
      option.textContent=name;
      control.append(option);
    }
    control.value=String(entries[0][0]);
    return control;
  };
  const person=select(player.allies.map((id,i)=>[i,companionActor(i)?.name||id]),'내어줄 동료');
  const reward=select(options,'받을 대가');
  root.append(person,reward,button('동료를 내어주고 진행하기',()=>pay(Number(person.value),reward.value)));
}
