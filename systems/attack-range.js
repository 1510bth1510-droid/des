'use strict';

// 사거리 값은 무기·기술 데이터에 남기고 전투에서는 전열·후열만 판정합니다.
const ATTACK_RANGES = {melee:'전열 공격', ranged:"전열 / 후열 공격"};
function skillAttackRange(actor, skill) {
  if (ATTACK_RANGES[skill.attackRange]) return skill.attackRange;
  if (skill.element) return 'ranged';
  return equippedItems(actor).some(id=>GOODS[id]?.attackRange==='ranged' && !GOODS[id].slots.some(slot=>slotBlocked(slot,actor))) ? 'ranged' : 'melee';
}
function inFrontLine(actor) {return !actor.swallowedBy&&actor.position!=='back';}
function attackReachable(actor,target,skill) {
  if(battle&&(actor.swallowedBy||target?.swallowedBy))return skill.creatureAction==='escapeMouth'&&actor===target;
  if (!target || !battle || skill.action!=='attack') return true;
  if (skill.targetParts && !skill.targetParts.some(part=>target.body?.parts[part]?.hp>0)) return false;
  if (target.side===actor.side || skillAttackRange(actor,skill)==='ranged') return true;
  return inFrontLine(actor) && (inFrontLine(target) || !living(target.side).some(inFrontLine));
}
function changeBattleFormation(actor,position) {
  if (!battle || !actor || actor.swallowedBy || actor.current.hp<=0 || actor.ap<100 || actor.waitedRound===battle.round ||
      blocked(actor) || !['front','back'].includes(position) || (inFrontLine(actor)?'front':'back')===position) return false;
  if(position==='front'&&!phoenixCanAdvance(actor))return false;
  if(isPhoenix(actor)&&position==='back'&&!['leftWing','rightWing'].every(p=>phoenixHas(actor,p)))return false;
  actor.position=position;
  if(actor.side==='ally'){const index=actor.player?0:Number(actor.id.replace('ally-',''))+1;if(Number.isInteger(index)&&index>=0&&index<=MAX_COMPANIONS)player.positions[index]=position;}
  actor.ap-=100;
  actor.waitedRound=battle.round;
  actor.guarding=false;
  actor.guardProfile=null;
  const text=position==='front'?'전열로 이동':'후열로 이동';
  actionNotice(actor,text);
  log(actorName(actor)+" / "+text);
  return true;
}
function playerChangeBattleFormation(position) {
  if (!battle?.waiting || player.dead) return;
  const actor=battle.actors.find(a=>a.id===battle.activeId && a.side==='ally');
  if (!changeBattleFormation(actor,position)) return;
  battle.waiting=false;
  pumpBattle();
  render();
}
