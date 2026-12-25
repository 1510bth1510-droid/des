'use strict';
const fateWards={
 '불길한 징조':99,'행운의 편린':99,'예감':99,'빗나간 인과':99,'불운의 연쇄':99,'예정된 상처':2,'갈라지는 미래':99,
 '파멸의 예정':3,'운명의 유예':99,'쓰이지 않은 결말':3,'결의':2,'집중':99,'담력':2,'투지 점화':3,'자아 고정':3,
 '고통 초월':3,'정신 통일':2,'불굴':3,'명령의 각인':99,'한계 극복':2,'꺾이지 않는 자':3,'자아의 절대성':3,'의지의 현현':2,
 '변칙':99,'역류':99,'불확정성':99,'혼성':99,'붕괴하는 질서':3,'무질서의 전염':3,'모순의 성역':2,'불가능의 구현':99,
 '차원의 틈':99,'위상 이탈':3,'차원 투영':2
};
function spellLinkedTargets(a,t){
 const other=living(t.side).find(x=>x!==t);
 return other?[t,other]:[t];
}
function spellPairPending(a,t){
 const first=living(t.side).find(x=>x.pendingCast&&MAGIC[x.pendingCast.id]?.action==='attack'&&MAGIC[x.pendingCast.id].area==='single');
 const other=battle.actors.find(x=>x.side!==t.side&&x.pendingCast&&MAGIC[x.pendingCast.id]?.action==='attack'&&MAGIC[x.pendingCast.id].area==='single');
 return first&&other?[first.pendingCast,other.pendingCast]:null;
}
function spellResolveFate(a,t,id,s){
 const name=s.name,l=spellLedger(t);
 if(fateWards[name]){
  for(const x of spellMembers(t,s)){
   const q=spellPlan(a,x,id,s,fateWards[name]);
   if(name==='불길한 징조')log(actorName(x)+' / '+(x.pendingCast?MAGIC[x.pendingCast.id]?.name:'다음 행동이 결정되면 공개'));
   if(['예감','쓰이지 않은 결말'].includes(name))q.mode=spellChoices(a,t,s).mode;
   if(name==='혼성')q.element=spellChoices(a,t,s).element;
   if(name==='차원 투영')q.partner=spellPartner(a,t,s)?.id;
  }return true;
 }
 switch(name){
  case '인과의 매듭':case '평행 위상':case '의지의 전승':{
   const pair=[t,spellPartner(a,t,s)].filter(Boolean);
   if(pair.length===2)spellPlan(a,t,id,s,name==='의지의 전승'?2000:3).partner=pair[1].id;
   return true;
  }
  case '운명의 저울':{
   const ally=a.side===t.side?t:a,enemy=t.side!==a.side?t:battle.actors.find(x=>x.side!==a.side&&spellAlive(x));
   if(enemy){const diff=ally.current.hp/effective(ally).hp-enemy.current.hp/effective(enemy).hp;
    if(diff){spellLedger(ally).balance=diff<0?1.4:.8;spellLedger(enemy).balance=diff<0?.8:1.4;}}
   return true;
  }
  case '필연의 일격':spellPlan(a,t,id,s,1,'single','start',1);return true;
  case '뒤바뀐 숙명':{
   const pair=spellPairPending(a,t);
   if(pair){const [x,y]=pair;[x.targetId,y.targetId]=[y.targetId,x.targetId];}
   return true;
  }
  case '인과율 개찬':battle.critRewrite={expires:battle.round+3,seen:[]};return true;
  case '의지의 압박':spellMind(t,-.1);if(spellMindRatio(t)<spellMindRatio(a))l.weakenSupport=true;return true;
  case '뒤틀린 축복':{
   const st=t.statuses[spellChoices(a,t,s).effect]||spellBuffs(t).find(x=>x.id==='stat');
   if(st&&!spellState(t,'자아의 절대성')){st.amount*=-1;st.turns=Math.min(2,st.turns);battle.buffTheft=(battle.buffTheft||0)+1;}
   return true;
  }
  case '전도':{
   const ups=spellBuffs(t).filter(x=>x.key==='str').sort((x,y)=>x.amount-y.amount);
   if(ups.length>=2&&!spellState(t,'자아의 절대성'))[ups[0].amount,ups.at(-1).amount]=[ups.at(-1).amount,ups[0].amount];return true;
  }
  case '법칙의 반역':battle.reverseArmor=battle.round+3;return true;
  case '질서의 종언':battle.randomStack=battle.round+3;return true;
  case '세계의 오류':battle.halfWard=battle.round+2;battle.halfUsed={};return true;
  case '불완전한 재현':{
   const old=l.lastAttack;
   if(old&&spellAlive(spellActor(old.target))){
    const skill=MAGIC[old.id],alts=magicKnown(t).map(k=>MAGIC[k]?.element).filter(el=>el&&el!==skill.element);
    if(alts.length&&!MAGIC_COMPOUNDS[skill.element]&&!Object.values(MAGIC_FAMILIES).some(f=>f[2]===skill.element))
      spellHarm(t,spellActor(old.target),{...skill,element:pick(alts)},old.power*.6);
   }return true;
  }
  case '경계 횡단':l.lastPriority=battle.round;spellFlip(t,a);return true;
  case '세계의 바깥':if(!battle.escapeUsed)spellPlan(a,a,id,s,3,'side');return true;
 }
 return false;
}
function spellFateAction(a,t,s,kind){
 const l=spellLedger(a),omen=spellState(a,'불길한 징조'),fear=spellState(a,'공포 환상');
 if(omen){log(actorName(a)+' / '+s.name);omen.left=0;if(s.action==='attack')l.omen=battle.spellSerial;}
 if(fear&&hasStatus(a,'fear'))spellMind(a,s.action==='attack'?-.08:.08);
 if(s.action==='guard'){
  const order=spellState(a,'명령의 각인'),will=spellState(a,'불굴');
  if(order){const other=spellGroup(a).find(x=>x!==a);if(other){other.guarding=true;other.guardProfile={block:.1};}order.left=0;}
  if(will&&will.count){s={...s,guardProfile:{...s.guardProfile,block:Math.min(1,(s.guardProfile?.block||.1)+will.count*.1)}};will.count=0;}

 }
 const repeat=spellState(a,'붕괴하는 질서');
 let mult=1;
 if(repeat&&repeat.last!==battle.round){
  const type=kind==='magic'?'magic':s.action;
  repeat.count=repeat.last===battle.round-1&&repeat.type===type?repeat.count+1:1;
  repeat.last=battle.round;repeat.type=type;
  if(repeat.count===3){mult*=.5;spellHarm(spellActor(repeat.source),a,MAGIC[repeat.id],repeat.power);repeat.count=0;}
 }
 const manifest=spellState(a,'의지의 현현');
 if(manifest&&!manifest.count){manifest.count++;mult*=1+.4*spellMindRatio(a);}
 if(s.action==='attack'){
  if(l.balance){mult*=l.balance;l.balance=0;}
  const random=spellState(a,'변칙');if(random){mult*=Math.random()<.5?.5:1.6;random.left=0;}
  const resolve=spellState(a,'투지 점화');if(resolve&&kind==='art')mult*=1+.12*resolve.count;
  if(kind==='art'&&spellState(a,'담력')&&spellMindRatio(a)<.5)mult*=1.25;
  const mix=spellState(a,'혼성');
  if(kind==='magic'&&mix){
   const alts=magicKnown(a).map(k=>MAGIC[k]?.element).filter(el=>el&&el!==s.element);
   if(alts.length){s={...s,blend:alts.includes(mix.element)?mix.element:pick(alts)};mix.left=0;}
  }
 }
 l.actionFactor=mult;
 return s;
}
function spellDodgeRoll(a,t,s,part,stats,dodge){
 if(dodge===null)return 1;
 const luck=spellState(a,'행운의 편린'),future=spellState(a,'갈라지는 미래'),wound=spellState(t,'예정된 상처');
 let roll=Math.random();
 if(spellState(a,'쓰이지 않은 결말')||spellLedger(a).badRolls)roll=spellDecisionRoll(a,1-dodge)?1:-1;
 if(roll<dodge&&luck){luck.left=0;roll=Math.random();}
 if(future&&s.area==='single')roll=Math.max(roll,Math.random());
 const parallel=battle.spellQueue?.find(q=>q.name==='평행 위상'&&q.left&&q.last!==battle.round&&[q.target,q.partner].includes(t.id));
 if(parallel&&roll>=dodge){
  const other=spellActor(t.id===parallel.target?parallel.partner:parallel.target);
  if(spellAlive(other)){parallel.last=battle.round;if(Math.random()<(dodgeChance(a,other,s,part,stats)||0))return -1;}
 }
 if(roll<dodge&&wound&&!wound.count){
  const kind=s.element?'magic':'art';
  wound.count=calculatedAttackDamage(attackDamageInputs(a,t,kind,s,part,stats,kind==='art'?weaponForSkill(a,s):null))*.5;
 }
 return roll;
}
function spellCritical(a,t,s,chance){
 const l=spellLedger(a),future=spellState(a,'갈라지는 미래'),miss=spellState(a,'빗나간 인과');
 let crit=Math.random()<chance+(l.bonusCrit||0);l.bonusCrit=0;
 if(future&&s.area==='single'){future.left=0;crit=crit||Math.random()<chance;}
 if(l.noCrit){crit=false;l.noCrit=false;}else if(l.sureCrit){crit=true;l.sureCrit=false;}
 if(crit&&miss){crit=false;miss.left=0;spellLedger(t).bonusCrit=.2;}
 const rule=battle.critRewrite;
 if(crit&&rule?.expires>battle.round&&!rule.seen.includes(a.id)){
  rule.seen.push(a.id);l.noCrit=true;spellLedger(t).sureCrit=true;
 }
 return crit;
}
function spellFateDamage(a,t,s,hit,n,crit){
 const phase=spellState(t,'위상 이탈'),image=spellState(t,'허상');
 const l=spellLedger(t);
 let cancel=false;
 if(phase&&hit===1&&s.element){phase.left=0;cancel=true;}
 if(image&&s.area==='single'&&!crit&&s.name!=='광검'&&!spellState(t,'진실의 광역')){image.left=0;cancel=true;}
 if(cancel){
  l.phaseAmount=(l.phaseAmount||0)+n;
  if(battle.halfWard>battle.round&&!battle.halfUsed.cancel){battle.halfUsed.cancel=true;return n*.5;}
  return 0;
 }
 if(s.name==='차원 붕괴')n+=Math.min((l.phaseAmount||0)*.2,effective(t).hp*.2);
 if(s.name==='경계 절단')for(const q of spellMarks(t,/차원 투영|주머니|평행 위상/))q.left=0;
 if(spellState(t,'모순의 성역')&&l.healed>0)l.deferredShield=(l.deferredShield||0)+Math.floor(n*.25);
 return n;
}
function spellSurvive(t,n,p,part){
 if(n<p.hp||!vitalParts(t).includes(part))return n;
 const enduring=spellState(t,'꺾이지 않는 자'),grace=spellState(t,'운명의 유예');
 if(enduring){enduring.lethal=true;spellMind(t,-Math.max(0,n-p.hp)*.2/(effective(t).sanity||100));return Math.max(0,p.hp-1);}
 if(grace&&!grace.lethal){grace.lethal=true;grace.due=battle.round+1;grace.left=1;grace.saved=0;return Math.max(0,p.hp-1);}
 return n;
}
function spellFateEnd(a,t,s,kind,landed){
 const will=spellState(a,'투지 점화'),chain=spellState(a,'불운의 연쇄');
 if(will)will.count=landed?0:Math.min(3,will.count+1);
 if(!landed&&chain){const other=spellGroup(a).find(x=>x!==a);if(other)spellLedger(other).missBonus=.2;chain.left=0;}
 if(s.area==='single'&&spellState(a,'갈라지는 미래'))spellState(a,'갈라지는 미래').left=0;
 if(spellState(a,'감각 교란'))spellState(a,'감각 교란').left=0;
 spellLedger(a).missBonus=0;
}
