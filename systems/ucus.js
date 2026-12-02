'use strict';

const UCUS_CONDITIONS={
  limb:['전투 중 결손 부위 증가',5,3,1], loss:['동료 사망',2,1,null],
  vital:['중요 부위 체력 이하 (%)',1,5,10], power:['적 전투력 합계 배율 이상',5,3,2],
  debuff:['부정적 상태이상 스택 합계 이상',20,15,10]
};
const UCUS_EFFECTS={heal:'회복',revive:'동료 보호',damage:'적 전체 피해',buff:'한 턴의 축복',delay:'행동력 억제'};
function ucusNegative(s) {
  if (s.id==='stat') return s.amount<0;
  const def=BATTLE_STATUSES[s.id];
  return !!def && !def.beneficial && !s.id.startsWith('spellMark_');
}
function ucusLoss(actor) {
  return Object.values(actor.body.parts).filter(part=>part.hp<=0).length;
}
function ucusBattlePower(actor) {return combatPower(effective(actor),actor);}
function ucusSnapshot() {
  battle.ucusOpening={limbs:Object.fromEntries(battle.actors.filter(a=>a.side==='ally').map(a=>[a.id,ucusLoss(a)])),
    enemies:living('enemy').reduce((sum,a)=>sum+ucusBattlePower(a),0)};
}
function ucusReady(actor,item) {
  if (!battle?.ucusOpening || battle.ucusUsed?.[actor.id] || actor.current.hp<=0 ||
      (actor.states||[]).includes('curse') || hasStatus(actor,'battleCurse')) return false;
  const {condition,conditionGrade}=item.ucus;
  const limit=UCUS_CONDITIONS[condition][conditionGrade];
  const values={
    limb:Math.max(battle.ucusOpening.losses?.[actor.id]||0,ucusLoss(actor)-(battle.ucusOpening.limbs[actor.id]||0)),
    loss:battle.actors.filter(a=>a.side==='ally' && !a.player && a.id!==actor.id && a.current.hp<=0).length,
    vital:Math.min(...vitalParts(actor).map(id=>{const part=actor.body.parts[id];return part?.max>0 ? 100*part.hp/part.max : Infinity;})),
    power:battle.ucusOpening.enemies/Math.max(1,ucusBattlePower(actor)),
    debuff:(actor.statuses||[]).filter(ucusNegative).reduce((sum,s)=>sum+s.stacks,0)
  };
  return condition==='vital' ? values[condition]<=limit : values[condition]>=limit;
}
function ucusProtect(actor,part) {
  const grade=actor.ucusWard;
  if (!grade || grade!==3 && !vitalParts(actor).includes(part)) return false;
  delete actor.ucusWard;
  if (grade===1) phoenixRecoverPart(actor,part);
  else actor.body.parts[part].hp=1;
  log(actorName(actor)+" / 소노의 가호로 "+BODY_PARTS[part]+' 보존');
  return true;
}
function useUcus(actor,id,target=null,status=null) {
  const item=GOODS[id];
  if (!actor || !battle?.waiting || battle.activeId!==actor.id || !item?.ucus || !equippedItems(actor).includes(id) || !ucusReady(actor,item)) return false;
  const {effect,effectGrade:grade}=item.ucus;
  const blessings=Object.entries(BATTLE_STATUSES).filter(([,s])=>s.beneficial);
  if (effect==='revive' && (!living('ally').includes(target) || target.player || target.ucusWard)) return false;
  if (effect==='delay' && !living('enemy').includes(target)) return false;
  if (effect==='buff' && grade!==1 && !blessings.some(([key])=>key===status)) return false;
  (battle.ucusUsed ||= {})[actor.id]=true;
  if (effect==='heal') {
    const stats=effective(actor);
    healBody(actor,stats.hp*(grade===3?.5:1));
    if (grade===1) {actor.current.mp=stats.mp;actor.current.sp=stats.sp;}
  } else if (effect==='revive') target.ucusWard=grade;
  else if (effect==='damage') {
    const ratio={1:.3,2:.15,3:.1}[grade];
    for (const enemy of living('enemy')) {
      if (towerPatternOf(enemy)==='apex') continue;
      let damage=Math.min(enemy.current.hp-1,Math.floor((grade===2?enemy.current.hp:effective(enemy).hp)*ratio));
      for (const part of Object.values(enemy.body.parts)) {
        const amount=Math.min(Math.max(0,part.hp-1),damage);
        part.hp-=amount;
        damage-=amount;
        if (!damage) break;
      }
    }
  } else if (effect==='buff') {
    for (const [key,def] of blessings.filter(([key])=>grade===1 || key===status)) {
      const previous=actor.statuses.find(s=>s.id===key && !s.ucusUntil);
      const stacks=grade===3?1:def.maxStacks||1;
      if (previous) actor.statuses.splice(actor.statuses.indexOf(previous),1);
      actor.statuses.push({id:key,stacks,turns:1,addedRound:battle.round,ucusUntil:battle.round,...(previous?{ucusPrevious:previous}:{})});
    }
  } else target.ap={1:-500,2:-300,3:-100}[grade];
  log(actorName(actor)+" / 소노상 / "+UCUS_EFFECTS[effect]);
  render();
  return true;
}
function expireUcusBlessings(actor) {
  const expired=actor.statuses.filter(s=>s.ucusUntil!==undefined && s.ucusUntil<=battle.round);
  actor.statuses=actor.statuses.filter(s=>!expired.includes(s));
  for (const status of expired) if (status.ucusPrevious) actor.statuses.push(status.ucusPrevious);
}
function renderUcusActions(root,actor) {
  for (const id of new Set(equippedItems(actor).filter(id=>GOODS[id]?.ucus && ucusReady(actor,GOODS[id])))) {
    const {effect,effectGrade}=GOODS[id].ucus;
    const label="소노상 / "+effectGrade+'급 '+UCUS_EFFECTS[effect];
    const choices=effect==='revive'?living('ally').filter(a=>!a.player && !a.ucusWard)
      :effect==='delay'?living('enemy'):effect==='buff' && effectGrade!==1
      ?Object.entries(BATTLE_STATUSES).filter(([,s])=>s.beneficial).map(([key,s])=>({key,name:s.name})):[null];
    const group=document.createElement('details');
    const heading=document.createElement('summary');heading.textContent=label;group.append(heading);
    for (const target of choices) group.append(button(target?.name||'발동하기',()=>useUcus(actor,id,target,target?.key)));
    if (choices.length) root.append(group);
  }
}
const UCUS_SHOP='ucusSculptor';
