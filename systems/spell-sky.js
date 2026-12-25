'use strict';
const skyWards={
 '순풍':99,'역풍':99,'낙하 완화':99,'질풍 보행':3,'풍압 방벽':2,'선회풍':2,'부양':3,'소리 운반':2,'회오리':2,
 '공기 방울':3,'활공':2,'진공 구역':2,'풍신의 가호':3,'음속 보행':99,'비행':3,'무풍의 감옥':2,'질풍의 영역':3,
 '정전기':3,'신경 교란':99,'전하 축적':3,'뇌전 갑주':3,'전기 신경':3,'전자기 교란':2,'뇌전 감옥':3,'신경 정지':2,
 '가속':2,'감속':2,'속행':1,'시간 정체':2
};
function spellAirborne(t){return !!(spellState(t,'부양')||spellState(t,'비행'));}
function spellResolveSky(a,t,id,s){
 const name=s.name,l=spellLedger(t),power=s.damage+effective(a).magicPower*s.powerScale;
 if(skyWards[name]){
  for(const x of spellMembers(t,s)){
   if(['무풍의 감옥','진공 구역'].includes(name)&&hasFlag(x,'noBreath'))continue;
   spellPlan(a,x,id,s,skyWards[name]);
  }
  return true;
 }
 switch(name){
  case '미풍':t.current.sp=Math.min(effective(t).sp,t.current.sp+Math.floor(effective(t).sp*(l.attacked===battle.round-1?.08:.13)));return true;
  case '공기 감응':
   for(const x of battle.actors)log(actorName(x)+' / '+(spellAirborne(x)?'공중':'지상')+' / '+(battle.spellQueue||[]).filter(q=>['연기 생성','독무'].includes(q.name)&&spellTargets(q).includes(x)).map(q=>q.name).join(', '));
   l.airResist=true;return true;
  case '기류 전환':{
   const effect=battle.spellQueue?.find(q=>['연기 생성','독무'].includes(q.name)&&spellTargets(q).some(x=>spellGroup(t).includes(x)));
   const foe=battle.actors.find(x=>x.side!==a.side&&spellAlive(x)&&spellRow(x)===spellRow(t));
   if(effect&&foe){effect.left=0;spellPlan(a,foe,effect.id,MAGIC[effect.id],3,'row');}
   return true;
  }
  case '기상의 지배':{
   const q=battle.spellQueue?.find(x=>x.name===spellChoices(a,t,s).weather)||battle.spellQueue?.find(x=>['연기 생성','안개 장막','독무'].includes(x.name));
   if(q){battle.weatherBan={name:q.name,until:battle.round+4};for(const x of battle.spellQueue)if(x.name===q.name)x.left=0;}
   return true;
  }
  case '대폭풍':spellPlan(a,t,id,s,2,'side');return true;
  case '폭풍 군무':case '뇌신의 영역':spellPlan(a,a,id,s,name==='폭풍 군무'?3:4,'side');return true;
  case '전기 감응':if(!spellInspect(t,s))return true;log(actorName(t)+' / 전하 '+stateStacks(t,'magicCharge')+' / 기절 면역 '+(isImmune(t,'stun')?'있음':'없음'));spellLedger(a).shockBonus=.2;return true;
  case '전력 공급':if(l.supply!==battle.round){l.supply=battle.round;t.ap=Math.min(actorAPMax(t),t.ap+20);}return true;
  case '과전류':{
   const n=Math.min(5,stateStacks(t,'magicCharge'));
   magicClean(t,['magicCharge']);if(n)l.chargeUsed=battle.round;
   for(const key of ['sp','mp'])t.current[key]=Math.max(0,t.current[key]-Math.floor(effective(t)[key]*n*.05));
   return true;
  }
  case '폭풍 칼날':case '뇌천만락':{
   const lightning=name==='뇌천만락',pool=lightning?living(t.side):spellGroup(t),count=lightning?8:3,seen={};
   for(let i=0;i<count;i++){
    let candidates=pool.filter(x=>spellAlive(x)&&!spellState(x,'풍압 방벽')&&(seen[x.id]||0)<3);
    if(!candidates.length)break;
    if(lightning)candidates=candidates.flatMap(x=>hasStatus(x,'wet')?[x,x]:[x]);
    else if(i===2&&candidates.length>1)candidates=candidates.filter(x=>seen[x.id]!==2);
    const bend=spellState(a,'빛의 굴절');
    const x=bend&&candidates.includes(t)?t:pick(candidates);if(bend)bend.left=0;seen[x.id]=(seen[x.id]||0)+1;
    spellHarm(a,x,s,power/count);
   }
   return true;
  }
  case '시간 연장':case '시간 단축':{
   const positive=name==='시간 연장';
   const st=t.statuses[spellChoices(a,t,s).effect]||t.statuses.find(x=>!x.permanent&&(x.id==='stat'?x.amount>0:!!BATTLE_STATUSES[x.id]?.beneficial)===positive);
   if(st){
    st.originalTurns??=st.turns;
    st.turns=positive?Math.min(st.originalTurns*2,st.turns+2):st.turns-2;
    if(st.turns<=0){t.statuses.splice(t.statuses.indexOf(st),1);if(st.id==='burning')spellBurnEnded(t,true);}
   }
   return true;
  }
 }
 return false;
}
function spellSkyHit(a,t,s){
 const l=spellLedger(t),source=spellLedger(a),power=s.damage+effective(a).magicPower*s.powerScale;
 if(s.element==='thunder'){
  const zone=battle.spellQueue?.find(q=>q.name==='뇌신의 영역'&&q.side===a.side&&q.left);
  if(zone&&!(battle.noEcho>battle.round)){
   spellTargetStatus(t,'magicCharge',3,1,a);
   if(stateStacks(t,'magicCharge')>=3){magicClean(t,['magicCharge']);l.apLoss=.5;l.chargeUsed=battle.round;}
  }
  if(s.name==='마비 전격'&&l.thunder===battle.round)l.skipAttack=true;
  l.thunder=battle.round;
  const charge=spellState(a,'전하 축적');
  if(charge)charge.count=Math.min(4,charge.count+1);
 }
 switch(s.name){
  case '돌풍탄':l.chargePenalty=true;break;
  case '진공참':magicClean(t,['magicReflect']);break;
  case '전격':if(hasStatus(t,'wet'))l.apLoss=Math.max(l.apLoss||0,.1);break;
  case '전류':{
   const targets=spellGroup(t).filter(x=>x!==t&&hasStatus(x,'wet'));
   if(hasStatus(t,'wet')&&targets.length)spellHarm(a,pick(targets),s,power*.6);break;
  }
  case '연쇄 번개':{
   const targets=spellCrossTargets(a,t).filter(x=>x!==t);
   for(let i=0;targets.length&&i<4&&Math.random()<.5;i++){
    const x=pick(targets);targets.splice(targets.indexOf(x),1);spellHarm(a,x,s,power*.7);
   }
   break;
  }
 }
 return ['wind','thunder'].includes(s.element);
}
function spellSkyMovement(x,voluntary){
 const l=spellLedger(x),twister=spellState(x,'회오리'),group=spellGroup(x).filter(y=>y!==x);
 if(twister&&group.length&&twister.last!==battle.round){
  twister.last=battle.round;spellHarm(spellActor(twister.source),pick(group),MAGIC[twister.id],twister.power*.4);
 }
 if(spellState(x,'잔상'))l.afterimage=battle.round;
 if(!voluntary)return;
 if(spellState(x,'활공'))l.glide=true;
 const favor=spellState(x,'풍신의 가호');
 if(favor&&!favor.count){
  favor.count++;
  for(const y of living(x.side).filter(a=>a!==x)){
   const n=Math.min(y.current.sp,Math.floor(effective(y).sp*.02),effective(x).sp-x.current.sp);
   if(n>0){y.current.sp-=n;x.current.sp+=n;}
  }
 }
}
function spellSkyAction(a,s,kind){
 const l=spellLedger(a),ring=spellState(a,'뇌전 감옥');
 if(kind==='magic'&&ring){
  if(ring.round!==battle.round){ring.round=battle.round;ring.casts=0;}
  if(++ring.casts===2){spellHarm(spellActor(ring.source),a,MAGIC[ring.id],ring.power);if(++ring.count>=2)ring.left=0;}
 }
 if(spellState(a,'가속'))spellState(a,'가속').left=0;
 if(s.action!=='attack')return s;
 if(kind==='art'){
  const tail=spellState(a,'순풍'),head=spellState(a,'역풍'),sonic=spellState(a,'음속 보행');
  if(tail)tail.left=0;
  if(head&&skillAttackRange(a,s)==='ranged'){head.left=0;}
  if(sonic)sonic.left=0;
  if(spellState(a,'무풍의 감옥'))return {...s,hits:1};
 }
 if(s.hits>1&&spellState(a,'전기 신경')&&!spellState(a,'효과 박탈')&&!(battle.noEcho>battle.round))return {...s,hits:s.hits+1,extraNerve:true};
 return s;
}
function spellSkyDamage(a,t,s,kind,damage,crit){
 const l=spellLedger(t);
 if(s.element==='wind'){
  if(spellState(t,'부양'))damage*=1.2;
  if(l.storm===battle.round)damage*=1.3;
 }
 if(spellState(t,'잔상')&&l.afterimage===battle.round&&s.area==='single'&&s.randomTarget){spellState(t,'잔상').left=0;return 0;}
 if(l.glide&&spellState(t,'활공')&&skillAttackRange(a,s)==='ranged'){damage*=.5;l.glide=false;}
 const staticShock=spellState(t,'정전기'),armor=spellState(t,'뇌전 갑주');
 if(staticShock&&skillAttackRange(a,s)==='melee'){
  staticShock.left=0;for(const x of [a,t])spellHarm(t,x,MAGIC[staticShock.id],effective(x).hp*.05,true);
 }
 if(kind==='art'&&crit&&armor&&!spellState(t,'신경 정지')){
  armor.left=0;spellHarm(t,a,MAGIC[armor.id],armor.power);spellLedger(a).shockWeak=true;
 }
 return damage;
}
function spellAPFactor(a){
 const l=spellLedger(a);
 const mult=(1-(l.apLoss||0))*(spellState(a,'가속')?1.2:1);
 l.apLoss=0;return mult;
}
function spellPriority(a){
 if(battle.spellLedger?.[a.id]?.lastPriority===battle.round)return -200000;
 return (spellState(a,'감속')?-1:spellState(a,'음속 보행')?1:0)*100000+a.ap;
}
