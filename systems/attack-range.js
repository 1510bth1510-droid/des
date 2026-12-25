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
  if(target&&actor.side!==target.side&&skill.area==='single'&&spellState(target,'도달할 수 없는 거리'))return false;
  if(target&&actor.side!==target.side&&!inFrontLine(target)&&!skill.element&&spellState(actor,'모래 뿌리기')&&skillAttackRange(actor,skill)==='ranged')return false;
  if(target&&spellState(target,'차원 격리'))return false;
  if(target?.statuses?.some(s=>s.id==='magicIsolation')&&skill.overhaulEffect!=='isolateBurst')return false;
  if (!target || !battle || skill.action!=='attack') return true;
  if (skill.targetParts && !skill.targetParts.some(part=>target.body?.parts[part]?.hp>0)) return false;
  if (target.side===actor.side || skillAttackRange(actor,skill)==='ranged') return true;
  if(spellState(actor,'거리 단축')||spellState(actor,'대공간 전이'))return true;
  return inFrontLine(actor) && (inFrontLine(target) || !living(target.side).some(inFrontLine));
}
function changeBattleFormation(actor,position) {
  const free=actor&&(spellState(actor,'굴착')||battle?.spellLedger?.[actor.id]?.freeMove);
  if (!battle || !actor || actor.swallowedBy || actor.current.hp<=0 || !free&&actor.ap<100 || actor.waitedRound===battle.round ||
      blocked(actor) || !['front','back'].includes(position) || (inFrontLine(actor)?'front':'back')===position) return false;
  if(position==='front'&&!phoenixCanAdvance(actor))return false;
  if(isPhoenix(actor)&&position==='back'&&!['leftWing','rightWing'].every(p=>phoenixHas(actor,p)))return false;
  const maze=spellState(actor,'미궁의 환각');
  if(maze){maze.left=0;actor.ap-=100;return true;}
  if(spellState(actor,'지반 고정')||spellState(actor,'진흙 생성')&&spellLedger(actor).attacked===battle.round&&!spellState(actor,'굳히기'))return false;
  if(!spellState(actor,'빙교')&&spellState(actor,'물의 감옥')){
    spellTargetStatus(actor,'wet',3);actor.current.sp=Math.max(0,actor.current.sp-Math.floor(effective(actor).sp*.1));return false;
  }
  const extra=spellLedger(actor).heavyMove===battle.round?100:0;
  if(!free&&actor.ap<100+extra)return false;
  if(spellState(actor,'설원'))actor.current.sp=Math.max(0,actor.current.sp-Math.floor(effective(actor).sp*.1));
  if(!free)actor.ap-=extra;
  const previous=spellRow(actor);
  actor.position=position;
  spellMovement(actor,previous,true);
  if(actor.side==='ally'){const index=actor.player?0:Number(actor.id.replace('ally-',''))+1;if(Number.isInteger(index)&&index>=0&&index<=MAX_COMPANIONS)player.positions[index]=position;}
  if(free){spellLedger(actor).freeMove=false;const dig=spellState(actor,'굴착');if(dig)dig.left=0;}
  else{actor.ap-=100;actor.waitedRound=battle.round;}
  actor.guarding=!!spellState(actor,'석교')&&spellGroup(actor).length===1;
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
