'use strict';

function isZakd(actor) {
  return actor?.namedId==='zakd' && actor.side!=='enemy';
}
function zakdDisabled(actor) {
  return isZakd(actor) && !!actor.body && vitalParts(actor).some(part=>actor.body.parts[part]?.hp<=0);
}
function zakdRoundRecovery(actor) {
  const part=Object.entries(actor.body.parts).filter(([id,p])=>p.hp>0 && p.hp<p.max && !worldBleedStacks(actor,id)).map(([,p])=>p).sort((a,b)=>a.hp-b.hp)[0];
  if (part) part.hp=Math.min(part.max,part.hp+1);
}
function zakdStatusEffects(effects) {
  if (!effects) return null;
  const result={};
  for (const key of ['statModifiers','statPerTurn','statPercentPerTurn','statPerPeriod','statPercentPerPeriod','resourcePerTurn','resourcePercentPerTurn','resourcePerPeriod','resourcePercentPerPeriod']) {
    if (effects[key]) result[key]=Object.fromEntries(Object.entries(effects[key]).map(([stat,value])=>[stat,Math.abs(value)]));
  }
  for (const key of ['statMultipliers','statMultipliersPerTurn','statMultipliersPerPeriod','resourceMultipliersPerTurn','resourceMultipliersPerPeriod']) {
    if (effects[key]) result[key]=Object.fromEntries(Object.entries(effects[key]).map(([stat,value])=>[stat,1+Math.abs(1-value)]));
  }
  for (const key of ['apGainMultiplier','apMaxMultiplier']) if (effects[key]!==undefined) result[key]=1+Math.abs(1-effects[key]);
  for (const key of ['apGainAdd','apGainPercent','apMaxAdd','apPerTurn','apPercentPerTurn']) if (effects[key]!==undefined) result[key]=Math.abs(effects[key]);
  // 자크드의 HP는 자연 재생 및 결손 재생 물약만 바꿀 수 있습니다.
  return Object.keys(result).length ? result : null;
}
function zakdEffects(actor, effects) {
  return isZakd(actor) ? zakdStatusEffects(effects) || {} : effects;
}
function zakdPositiveStatus(spec) {
  if (spec.id==='stat') return spec.amount>0;
  const def=BATTLE_STATUSES[spec.id];
  const effects=def?.effects || {};
  return def?.beneficial || Object.values(effects.statModifiers || {}).some(n=>n>0) ||
    Object.values(effects.statMultipliers || {}).some(n=>n>1) || (effects.apGainMultiplier ?? 1)>1;
}
function zakdRetaliate(actor, source) {
  if (!battle || !source || source===actor || source.side!==actor.side || source.current.hp<=0 || zakdDisabled(actor)) return;
  const part=source.body.parts.torso?.hp>0 ? 'torso' : Object.keys(source.body.parts).find(key=>source.body.parts[key].hp>0);
  if (!part) return;
  const dealt=damagePart(source,part,Math.max(1,Math.floor(effective(actor).str*.6-partDefense(source,part)))) || 0;
  log(actorName(actor)+"의 반격 -> "+actorName(source)+' '+dealt+' 피해');
  actionNotice(actor,'반격');
}
function zakdHarmedByHealing(actor,source,amount,part) {
  part ||= 'torso';
  const struck=actor.body.parts[part]?.hp>0 ? part : Object.keys(actor.body.parts).find(key=>actor.body.parts[key].hp>0);
  zakdRetaliate(actor,source);
  const dealt=struck ? damagePart(actor,struck,amount) || 0 : 0;
  if (battle) log(actorName(actor)+" / 치유 반전 -> "+dealt+' 피해');
}
function zakdIsPotion(id) {
  return /^(?:healthPotion_g[1-5]|smallHealingPotion|healingPotion|largeHealingPotion)$/.test(id) && GOODS[id]?.effects?.restore?.hp>0;
}
function applyZakdPotion(actor,id,part,source) {
  if (zakdIsPotion(id) && canRestoreLimb(actor,part)) {
    if (!restoreBodyPart(actor,part)) return false;
    const p=actor.body.parts[part];
    p.hp=Math.min(p.max,GOODS[id].effects.restore.hp);
    if (battle) log(actorName(actor)+" / "+BODY_PARTS[part]+' 재생');
    return true;
  }
  if (!(actor.body.parts[part]?.hp>0)) return false;
  zakdHarmedByHealing(actor,source,GOODS[id].effects.restore.hp,part);
  return true;
}
function applySoulDebt(stats,owner) {
  if (owner?.soulDebt>0 && stats.hp>0) stats.hp=Math.max(1,stats.hp-owner.soulDebt);
  return stats;
}
function soulLoanMissingHP(actor) {
  return Object.values(actor.body.parts).reduce((sum,p)=>sum+(p.hp>0 ? p.max-p.hp : 0),0);
}
function performSoulLoan(caster,target) {
  const restored=bodyRecoveryBlocked(target) ? 0 : soulLoanMissingHP(target);
  if (!restored) {
    log(actorName(caster)+" / 영혼 대출 -> 회복 가능한 부위 없음");
    return;
  }
  const owner=target.player ? player : target;
  const before=effective(target).hp;
  owner.soulDebt=(owner.soulDebt||0)+Math.min(Math.max(0,before-1),Math.ceil(restored*.25));
  clampActor(target);
  for (const p of Object.values(target.body.parts)) if (p.hp>0) p.hp=p.max;
  log(actorName(caster)+" / 영혼 대출 -> "+actorName(target)+" 회복 / 최대 HP -"+(before-effective(target).hp));
}
function zakdReyEventAvailable(event) {
  if (event===EVENTS.corpseHeap || event===EVENTS.corpseHeapFight) {
    return currentRegion().continent==='south' && !travelAtSea() && !namedJoined('zakd') && !namedDead('zakd');
  }
  if (event===EVENTS.reyPyre || event===EVENTS.reyPyreFight) {
    const region=currentRegion();
    return region.country==='lien' && !!region.settlementType && !travelAtSea() && !namedJoined('rey') && !namedDead('rey');
  }
  return true;
}
function startRecruitmentFight(event,enemy,count) {
  if (battle || player.dead || !arrive(event,{keepLocation:true}) || currentEvent!==event) return;
  startBattle(Array(count).fill(enemy),{notice:currentEventNarration()});
  render();
}
function namedRescueCapacity() {
  return player.allies.length>=MAX_COMPANIONS || playerFlag('loneWalker',false);
}
function leaveRecruitmentScene() {
  arrive('camp');render();
}
function zakdReyVictory() {
  if (currentEvent==='corpseHeapFight') {
    recordNamedMeeting('zakd');
    if (!traitOn('keenEye')) {
      appendEventStory('response','시체 사이에서 사람의 얼굴 하나를 발견합니다. 얼굴 아래로는 남은 것이 없습니다. 눈을 돌리고도 그 얼굴이 머릿속에서 떠나지 않습니다.');
      changeSanity(-12);
    } else {
      const hasPotion=Object.keys(player.inventory).some(id=>zakdIsPotion(id) && genuineCount(id));
      appendEventStory('response',hasPotion
        ? '남은 것은 얼굴뿐입니다. 돌아서려는 순간 두 눈이 당신을 따라 움직입니다. 물약을 뿌리면 살릴 수 있을지도 모릅니다.'
        : '남은 것은 얼굴뿐인데도 두 눈이 당신을 따라 움직입니다. 상처에 써 볼 물약도 없습니다. 당신은 또 다른 언데드라고 생각하고 물러납니다.');
    }
  }
  if (currentEvent==='reyPyreFight') {
    recordNamedMeeting('rey');
    appendEventStory('response',"레이의 밧줄을 풉니다. 레이가 재가 날리는 계단에서 뛰어내려 당신을 따라 골목을 건넙니다. 지붕 아래에 숨을 곳을 찾고 나서야 레이가 입을 엽니다.\n\n\"그 귀족이 죽을 때 저는 그의 숨을 붙들고 있었어요. 살아난 뒤에 치를 대가까지 듣고도 그가 고개를 끄덕였죠. 그때 곁에 있던 사람은 저뿐이었습니다.\"\n\n레이는 밧줄 자국이 남은 손목을 매만집니다. \"당신이 제게 준 건 제가 빌려주는 것과는 다르군요. 괜찮다면 다음 마을까지 같이 가고 싶어요.\"");
  }
}
function renderZakdReyEvent(root) {
  if (currentEvent==='corpseHeap' || currentEvent==='reyPyre') {
    const corpse=currentEvent==='corpseHeap';
    root.append(button(corpse?'시체 더미에 다가가기':'화형대에서 레이 구하기',()=>corpse
      ? startRecruitmentFight('corpseHeapFight','corpseHeapUndead',4)
      : startRecruitmentFight('reyPyreFight','pyreGuard',2)));
    root.append(button('지나가기',leaveRecruitmentScene));
    return true;
  }
  if (!hasBattleAftermath()) return false;
  if (currentEvent==='corpseHeapFight') {
    if (traitOn('keenEye') && !namedJoined('zakd') && !namedDead('zakd')) {
      for (const id of Object.keys(player.inventory).filter(id=>zakdIsPotion(id) && genuineCount(id))) {
        root.append(button(GOODS[id].name+' 뿌리기',()=>{
          if (battle || currentEvent!=='corpseHeapFight' || !hasBattleAftermath() || !traitOn('keenEye') || !genuineCount(id) || !joinNamed('zakd')) return;
          withItemSource('event',()=>addGood(id,-1));
          appendEventStory('response',"물약이 닿자 뼈와 살이 서로를 찾아 붙습니다. 잠시 후 성기사는 제 손으로 몸을 일으킵니다.\n\n\"자크드라 합니다. 원정대를 이끌고 이곳에 왔지요. 수백 년이라니요? 제가 기억하는 마지막 보급선은 엿새 전에 떠났습니다.\"\n\n자크드는 한동안 바다 쪽을 바라봅니다. 이내 시체 아래 묻혀 있던 검을 찾아 들고 당신의 걸음에 맞춥니다.");
          render();
        },namedRescueCapacity()));
      }
    }
  } else if (currentEvent==='reyPyreFight') {
    if (!namedJoined('rey') && !namedDead('rey')) root.append(button('레이와 함께 가기',()=>{
      if (battle || currentEvent!=='reyPyreFight' || !hasBattleAftermath() || !joinNamed('rey')) return;
      appendEventStory('response','레이가 타다 만 밧줄을 바닥에 내려놓고 당신을 따라갑니다.');
      render();
    },namedRescueCapacity()));
  } else return false;
  root.append(button('길 이어 가기',leaveRecruitmentScene));
  return true;
}
