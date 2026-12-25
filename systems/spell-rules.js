'use strict';
function spellActionCost(a,s,kind){
 let n=artAPCost(s);
 if(kind==='art'&&s.action==='attack'){
  if(spellState(a,'순풍'))n*=.8;
  if(spellState(a,'역풍')&&skillAttackRange(a,s)==='ranged')n*=1.25;
 }
 if(kind==='art'&&s.action==='guard'){
  if(spellState(a,'마비독')&&stateStacks(a,'poison')>=3)n*=2;
  if(battle?.spellLedger?.[a.id]?.guardTax)n*=1.5;
 }
 if(battle?.spellLedger?.[a.id]?.chargePenalty&&(s.castTurns||['열핵 폭발','폭화구','신체 재구성'].includes(s.name)))n*=1.25;
 return Math.max(1,Math.ceil(n));
}
function spellStaminaCost(a,s){
 if(!battle||!s?.cost)return s?.cost;
 let n=s.cost;
 if(spellState(a,'중석 압착'))n*=1+Math.min(.5,equippedItems(a).reduce((sum,id)=>sum+Number(GOODS[id].weight??1),0)*.05);
 if(battle.spellLedger?.[a.id]?.chainPenalty)n*=1.3;
 return Math.ceil(n);
}
function spellResourceDelta(a,k,n){
 if(!battle||!a?.id||n<=0)return n;
 if(spellState(a,'빙옥'))return 0;
 const l=spellLedger(a);
 if(l.borrowUntil>battle.round&&l.borrowStart<battle.round){
  l.debt[k]=Math.max(0,l.debt[k]-n);return 0;
 }
 if(k==='sp'){
  if(spellState(a,'무풍의 감옥')||spellState(a,'진공 구역'))return 0;
  if(spellState(a,'모래 구속')&&l.guarded!==battle.round)n*=.5;
  if(spellState(a,'활력'))n*=1.3;
 }else if(k==='mp'&&spellState(a,'마력독')&&hasStatus(a,'poison')){
  if(n<2){const p=a.statuses.find(x=>x.id==='poison');p.turns=Math.min(3,p.turns+1);}
  n*=.5;
 }
 return Math.floor(n);
}
function spellCanFollow(a,t){
 const sound=spellState(a,'환청'),l=spellLedger(a);
 if(sound){sound.left=0;return false;}
 if(l.noFollow){l.noFollow=false;return false;}
 if(spellState(a,'신경 정지')||spellState(t,'밤의 사슬')||spellState(a,'효과 박탈'))return false;
 return !spellState(a,'백색 폭풍')||spellMarks(t,/표식|낙인|추적/).length>0;
}
function spellExtraAction(a){
 const nerve=spellState(a,'신경독');
 if(nerve&&stateStacks(a,'poison')>=4){nerve.left=0;const p=a.statuses.find(x=>x.id==='poison');p.stacks--;return false;}
 return true;
}
function spellPreAction(a,t,s,kind){
 const l=spellLedger(a);
 if(!l.actedThisRound){
  l.actedThisRound=true;
  l.order=battle.spellOrder=(battle.spellOrder||0)+1;
 }
 if(s.action==='attack'&&l.attackRound!==battle.round){
  l.attackRound=battle.round;
  if(l.order<l.oldOrder&&spellState(a,'질풍의 영역'))l.actionFactor*=1.25;
 }
 if(s.action==='guard'){
  l.guarded=battle.round;
  const guard=spellState(a,'불요의 대지');if(guard)guard.guarding=true;
 }
 if(kind==='art')l.chainPenalty=false;
 if(kind==='magic'){
  l.assumeThreshold=false;
  const impossible=spellState(a,'불가능의 구현');
  if(impossible&&['광역 치유','공허탄','죽음의 손길','사신의 낫','마력 붕괴'].includes(s.name)){
   impossible.left=0;l.assumeThreshold=true;
  }
  if(s.name==='천벌뢰'){
   const resisted=x=>spellLedger(x).paralysisResisted||0;
   for(const x of living(t.side))if(spellAlive(x)&&resisted(x)>resisted(t))t=x;
   l.actionFactor*=1+Math.min(5,resisted(t))*.3;
  }
  if(a!==t&&s.target==='ally'&&spellState(a,'차원 투영'))spellState(a,'차원 투영').destination=t.id;
  if(s.element==='death')l.harvest=0;
  if(!spellState(a,'무명의 영역')&&s.element==='flame'&&s.name!=='백열종언')l.castFlame=true;
  if(s.target==='ally'&&s.area==='single'){
   const signal=spellGroup(t).find(x=>spellState(x,'빛의 신호'));
   if(signal){spellState(signal,'빛의 신호').left=0;t=signal;}
  }
 }
 if(s.action==='attack'&&s.area==='single'){
  const pre=spellState(t,'예감');
  if(pre){pre.left=0;if(pre.mode!=='pass'){t.guarding=true;t.guardProfile??={block:.1,magicBlock:.1};}}
  const veil=spellState(t,'그림자 장막');if(veil&&kind==='magic')veil.left=0;
 }
 if(s.action==='attack'&&kind==='magic'&&s.target==='enemy'){
  const seal=spellState(t,'색채 위장');
  if(seal&&/감응|시선|탐사|진실의 눈/.test(s.name)){seal.left=0;l.noReveal=battle.spellSerial;}
 }
 return t;
}
function spellRedirectAllowed(a){
 if(battle.falseBoundary>battle.round&&battle.redirectionTurn!==battle.round){
  battle.redirectionTurn=battle.round;spellLedger(a).immuneRedirect=battle.round+1;return false;
 }
 return spellLedger(a).immuneRedirect!==battle.round&&!spellState(a,'진실의 광역');
}
function spellAIPreference(a,options){
 if(!options.length)return null;
 const skill=o=>o.kind==='magic'?MAGIC[o.id]:ARTS[o.id];
 const opponent=a.side==='ally'?'enemy':'ally';
 const predicted=battle.spellQueue?.find(q=>q.left&&q.due<=battle.round+1&&spellTargets(q).includes(a)&&MAGIC[q.id].action==='attack');
 if(predicted&&!spellState(a,'거짓된 세계')&&!a.guarding&&spellLedger(a).guarded!==battle.round){
  const guard=options.find(o=>skill(o).action==='guard');if(guard)return guard;
 }
 if(spellState(a,'감각 전도')&&spellBuffs(a).length){
  const clean=options.find(o=>skill(o).target==='ally'&&['정결','청명','정화광'].includes(skill(o).name));
  if(clean)return clean;
 }
 const crowd=living(opponent).some(x=>spellState(x,'허구의 군세'));
 if(crowd)return options.find(o=>skill(o).area!=='single'&&skill(o).action==='attack');
 return null;
}
function spellAIChoice(a,list,s){
 if(!list.length)return null;
 if(s.action==='attack'&&s.area==='single'){
  const light=spellState(a,'백색 섬광');
  if(light&&light.locked)return list.find(x=>x.id===light.locked);
  const pool=list.filter(x=>!spellState(x,'착각의 장막'));
  if(pool.length&&pool.length!==list.length)return weightedTarget(pool);
  const mask=battle.spellQueue?.find(q=>q.name==='가면'&&q.left&&q.side!==a.side);
  if(mask){
   const first=list.find(x=>x.id===mask.target),second=list.find(x=>x.id===mask.partner);
   if(first&&second){
    const threat=x=>(x.magic?.length||0)+(x.arts?.length||0)+equippedItems(x).filter(id=>GOODS[id]?.weaponType).length;
    return threat(first)>threat(second)?second:first;
   }
  }
 }
 return null;
}
function spellDecisionRoll(t,chance){
 const q=spellState(t,'쓰이지 않은 결말'),l=spellLedger(t);
 if(l.badRolls>0){l.badRolls--;return false;}
 if(q&&q.mode!=='pass'&&chance>0&&chance<1){q.left=0;l.badRolls=2;return true;}
 return Math.random()<chance;
}
function spellInspect(t,s){
 const conceal=spellState(t,'색채 위장');
 if(conceal){conceal.left=0;log('색채 위장 / 탐지 무효');return false;}
 if(spellState(t,'어둠의 갑주')&&['지층 탐사','전기 감응','사자의 눈'].includes(s.name)){log('어둠의 갑주 / 약점 비공개');return false;}
 return true;
}
function spellCrossTargets(a,t){
 if(!spellState(a,'차원의 틈'))return spellGroup(t);
 const rift=spellState(a,'차원의 틈');rift.left=0;
 const opposite=living(t.side).filter(x=>spellRow(x)!==spellRow(t)&&!spellState(x,'공간 장벽'));
 return [...spellGroup(t),...opposite];
}
function spellWeaponEffects(a,weapon){
 if(!weapon)return [];
 const broken=spellState(a,'무구 파쇄');
 if(broken&&(!broken.gear||GOODS[broken.gear]===weapon))return [];
 if(spellState(a,'전자기 교란')&&spellMetal(a).includes(weapon))return [];
 return weapon.innateStatuses||[];
}
function spellAlterEquipment(t,s){
 const q=spellState(t,'장비 침식');
 if(q&&q.gear&&!spellState(t,'불괴의 무장')&&!spellState(t,'제련의 손')){
  const fraction=Math.min(.4,stateStacks(t,'magicRot')*.08);
  for(const [key,amount] of Object.entries(GOODS[q.gear]?.bonuses||{}))if(!['def','str','hp'].includes(key)&&key in s&&amount>0)s[key]-=Math.floor(amount*fraction);
 }
}
function spellCurseRemoval(t,before){
 const curse=spellState(t,'암흑 침식');
 if(curse){
  const n=before-spellBuffs(t,true).length;
  if(n>0)spellHarm(spellActor(curse.source),t,MAGIC[curse.id],effective(t).hp*Math.min(3,n)*.05,true);
 }
}
function spellAfterHealing(a,t,s,amount){
 const spread=spellState(t,'부패 전이'),rot=t.statuses.find(x=>x.id==='magicRot');
 if(positive()&&spread&&spread.last!==battle.round&&a!==t&&rot?.stacks>0){
  spread.last=battle.round;
  if(spellTargetStatus(a,'magicRot',rot.turns,1,t)&&--rot.stacks<=0)t.statuses.splice(t.statuses.indexOf(rot),1);
 }
 const projection=spellState(a,'차원 투영');
 if(positive()&&projection&&!spellState(a,'효과 박탈')&&!(battle.noEcho>battle.round)){
  projection.left=0;
  const other=spellActor(projection.partner);if(spellAlive(other)&&other!==t)healBody(other,Math.floor(amount*.4));
 }
 function positive(){return amount>0&&s.target!=='enemy';}
}

function spellCooldown(t){
 const s=MAGIC[battle?.spellLedger?.[t.id]?.lastSpell];
 const key={'생명의 기적':'lifeMiracle','잃어버린 순간':'rewindUsed','생명의 저울':'scalesUsed'}[s?.name];
 return key&&battle[key]?key:null;
}
