'use strict';
const stoneWards={
 '흙벽':2,'모래 뿌리기':99,'굳히기':2,'진흙 생성':2,'돌갑옷':3,'모래 구속':2,'굴착':1,
 '대지의 손':2,'석화 피부':3,'모래폭풍':2,'석교':2,'중석 압착':3,'유사 지옥':3,'지반 고정':3,
 '불요의 대지':4,'연마':99,'강철 피부':3,'철쇄':2,'무장 강화':3,'무구 파쇄':3,'불괴의 무장':3,'만금조종':3,
 '공간 왜곡':2,'거리 단축':2,'공간 장벽':2,'공간 확장':3,'도달할 수 없는 거리':2,'대공간 전이':2
};
function spellGroup(x){return living(x.side).filter(y=>spellRow(x)===spellRow(y)&&spellAlive(y));}
function spellFlip(t,source){
 if(!t||!spellAlive(t)||spellState(t,'영구동토')||spellState(t,'지반 고정'))return false;
 const hand=spellState(t,'대지의 손');
 if(hand&&t.side!==source.side){
  hand.left=0;source.current.sp=Math.max(0,source.current.sp-Math.floor(effective(source).sp*.1));return false;
 }
 const old=spellRow(t);
 t.position=old==='front'?'back':'front';spellMovement(t,old);
 return true;
}
function spellStat(a,t,key,rate,turns){
 const amount=Math.round(effective(t)[key]*rate);
 if(amount)spellTargetStatus(t,'stat',turns,1,a,{key,amount});
}
function spellVolley(a,t,s,n,scale,marked=false){
 const counts={},power=(s.damage+effective(a).magicPower*s.powerScale)*scale;
 for(let i=0;i<n;i++){
  const choices=living(t.side).filter(x=>spellAlive(x)&&(!marked||x.statuses.some(y=>/mark/i.test(y.id)||y.id==='magicCurse')));
  if(!choices.length)return;
  const victim=pick(choices),seen=counts[victim.id]||0;
  const mult=marked?1+Math.min(.5,seen*.05):seen?.7:1;
  if(spellHarm(a,victim,s,power*mult))counts[victim.id]=seen+1;
 }
}
function spellResolveStone(a,t,id,s){
 const name=s.name,l=spellLedger(t),power=s.damage+effective(a).magicPower*s.powerScale;
 if(stoneWards[name]){
  const targets=name==='불요의 대지'?living(a.side).filter(inFrontLine):spellMembers(t,s);
  for(const x of targets){
   const q=spellPlan(a,x,id,s,stoneWards[name]);
   if(name==='무구 파쇄')q.gear=spellChoices(a,x,s).gear;
   if(name==='흙벽')q.pool=q.max=Math.floor(effective(x).hp*.15);
   if(name==='불요의 대지')q.guarding=x.guarding;
   if(name==='석화 피부')spellStat(a,x,'str',-.2,3);
  }
  return true;
 }
 switch(name){
  case '지반 감지':case '거리 감응':case '시간 감응':case '성물 감응':case '사자의 눈':
   for(const x of battle.actors.filter(x=>x.side!==a.side)){
    const lines=(battle.spellQueue||[]).filter(q=>q.source===x.id&&q.left).map(q=>q.name+' → '+actorName(spellActor(q.target))+' ('+q.due+'턴)');
    if(x.pendingCast)lines.push((MAGIC[x.pendingCast.id]||ARTS[x.pendingCast.id])?.name+' → '+x.pendingCast.targetId);
    log(actorName(x)+' / 행동력 '+x.ap+' / 예약 '+(lines.join(', ')||'없음'));
   }return true;
  case '암반 결합':{
   const wall=spellState(t,'흙벽');if(wall)wall.pool=Math.min(wall.max,wall.pool+Math.ceil(wall.max*.3));return true;
  }
  case '암석 폭격':spellVolley(a,t,s,5,.2);return true;
  case '천검':spellVolley(a,t,s,12,1/12,true);return true;
  case '지진파':{
   const front=living(t.side).filter(inFrontLine);
   for(const x of front)spellHarm(a,x,s,power*.7);
   for(let i=0;i<Math.min(3,front.filter(spellAlive).length);i++){
    const back=living(t.side).filter(x=>!inFrontLine(x)&&!spellState(x,'공간 장벽'));
    if(back.length)spellHarm(a,pick(back),s,power*.4);
   }return true;
  }
  case '대지의 요새':{
   const q=spellPlan(a,t,id,s,3,'side');
   q.pool=Math.floor(living(a.side).filter(inFrontLine).reduce((n,x)=>n+effective(x).hp,0)*.2);return true;
  }
  case '지층 탐사':{
   if(!spellInspect(t,s))return true;
   const base=(t.player?player.stats:t.stats).def,gear=partDefense(t,'torso')-effective(t).def,buff=effective(t).def-base;
   log(actorName(t)+' / 기본 방어 '+base+' 장비 '+gear+' 강화 '+buff);l.defGap=Math.max(base,gear,buff)*.3;return true;
  }
  case '대지진':
   for(const x of battle.actors.filter(spellAlive))if(!spellState(x,'비행')&&!spellState(x,'부양'))spellHarm(a,x,s,power*.7*(x.guarding?.5:1));
   return true;
  case '암석 군단':spellPlan(a,a,id,s,3,'side');return true;
  case '천지가름':{
   const front=living(t.side).filter(inFrontLine),back=living(t.side).filter(x=>!inFrontLine(x));
   for(const x of [front.includes(t)?t:front[0],back.length?pick(back):null].filter(Boolean)){
    const zone=spellState(x,'유체의 권역');
    if(!inFrontLine(x)&&zone){zone.left=0;if(front[0])spellHarm(a,front[0],s,power*.35);continue;}
    spellLedger(x).noShare=battle.round+3;spellHarm(a,x,s,power*.7);
   }return true;
  }
  case '지형 재구성':
   for(const x of living(a.side)){spellLedger(x).freeMove=true;if(spellGroup(x).length>=3)spellStat(a,x,'def',.15,2);}return true;
  case '금속 감응':
   for(const x of living(t.side))log(actorName(x)+' / 금속 장비 '+(spellMetal(x).map(g=>g.name).join(', ')||'없음'));
   if(spellMetal(t).length)spellLedger(a).metalRefund=true;return true;
  case '자물쇠 변형':{
   const status=t.statuses.find(x=>['bound','magicDisarm'].includes(x.id)&&!x.permanent);
   if(status){l.lockImmune=status.id;magicClean(t,[status.id]);}return true;
  }
  case '자력 압착':spellStat(a,t,'def',-.1*Math.min(5,spellGroup(t).filter(x=>x!==t&&spellMetal(x).length).length),2);return true;
  case '철의 군세':spellPlan(a,t,id,s,2,'row');return true;
  case '강철의 영역':spellPlan(a,t,id,s,3,'row').before=spellGroup(t).reduce((n,x)=>n+spellLedger(x).blocked,0);return true;
  case '공간 도약':if(spellFlip(t,a)){l.freeMove=true;l.jumped=battle.round;}return true;
  case '좌표 교환':{
   const enemies=battle.actors.filter(x=>x.side!==a.side&&spellAlive(x));
   spellFlip(t,a);spellFlip(enemies.find(x=>x.id===battle.targetId)||enemies[0],a);return true;
  }
 }
 return false;
}
function spellStoneHit(a,t,s){
 const l=spellLedger(t),source=spellLedger(a);
 switch(s.name){
  case '돌탄':if(t.guarding&&source.stoneRefund!==battle.round){
   source.stoneRefund=battle.round;a.current.sp=Math.min(effective(a).sp,a.current.sp+Math.ceil(effective(a).sp*.05));
  }return true;
  case '지면 융기':if(!t.guarding)l.forceFront=true;return true;
  case '철편':if(!spellMetal(t).length)spellStat(a,t,'def',-.1,2);return true;
  case '철창':if(t.guarding&&t.guardProfile?.block)l.dented=true;return true;
 }
 return ['earth','metal','space'].includes(s.element);
}
function spellStoneDefense(a,t,s,kind,damage,critical){
 if(kind!=='art'||damage<=0)return damage;
 const rear=spellRow(t)==='back',l=spellLedger(t);
 if(critical&&spellState(t,'돌갑옷'))damage*=1.25/1.5;
 const wall=spellState(t,'흙벽');
 if(wall&&skillAttackRange(a,s)==='ranged'){
  const absorb=Math.min(damage,wall.pool);l.blocked+=absorb;damage-=absorb;wall.left=0;
 }
 const fort=battle.spellQueue?.find(q=>q.name==='대지의 요새'&&q.side===t.side&&q.left&&q.pool>0);
 if(fort&&rear&&s.area==='single'&&!(l.noShare>=battle.round)&&living(t.side).some(inFrontLine)){
  const absorb=Math.min(fort.pool,Math.floor(damage*.25));fort.pool-=absorb;l.blocked+=absorb;damage-=absorb;
 }
 const enhance=spellState(a,'무장 강화');
 if(critical&&enhance){enhance.left=0;spellLedger(a).weaponBoost=battle.round+2;}
 if(spellMetal(a).some(g=>g.weaponPower)){
  for(const q of battle.spellQueue||[])if(q.name==='철의 군세'&&spellActor(q.source)?.side===a.side)q.count=Math.min(8,q.count+1);
 }
 if(spellLedger(a).weaponBoost>=battle.round)damage*=1.25;
 if(spellLedger(a).steelBonus){damage+=spellLedger(a).steelBonus;spellLedger(a).steelBonus=0;}
 return damage;
}
function spellStoneAction(a,t,s,kind){
 const l=spellLedger(a),quicksand=spellState(a,'유사 지옥');
 if(quicksand){
  if(quicksand.round!==battle.round){quicksand.round=battle.round;quicksand.count=0;}
  if(++quicksand.count===2){a.current.sp=Math.max(0,a.current.sp-Math.ceil(effective(a).sp*.15));spellHarm(spellActor(quicksand.source),a,MAGIC[quicksand.id],quicksand.power);}
 }
 if(kind==='magic'&&s.element==='metal'){
  const x=living(a.side).find(x=>spellLedger(x).metalRefund);
  if(x){spellLedger(x).metalRefund=false;a.current.mp=Math.min(effective(a).mp,a.current.mp+Math.floor(s.cost*.3));}
 }
 if(s.action==='attack'){
  l.attacked=battle.round;
  if(l.forceFront){l.forceFront=false;t=living(t.side).find(inFrontLine)||t;}
  const reverse=spellState(a,'대공간 전이');
  if(reverse){reverse.left=0;t=living(t.side).find(x=>spellRow(x)!==spellRow(a))||t;}
  if(kind==='art'){
   const magnetic=spellState(a,'만금조종'),weapon=spellMetal(a).find(g=>g.weaponPower);
   if(magnetic&&weapon)spellHarm(spellActor(magnetic.source),a,MAGIC[magnetic.id],weapon.weaponPower*.2,true);
  }
 }
 return t;
}
function spellStonePower(a,t,s){
 switch(s.name){
  case '진공참':return hasStatus(t,'magicReflect')?1.3:1;
  case '바람 칼날':return spellAirborne(t)?1.25:1;
  case '산악 압쇄':return clamp(effective(t).hp/Math.max(1,effective(a).hp),1,2);
  case '대지 붕괴':return 1+Math.min(5,spellGroup(t).filter(x=>x.guarding).length)*.15;
  case '공간 압축':return 1+Math.min(5,spellGroup(t).length)*.25;
  case '공간 붕괴':return 1+Math.min(5,battle?.roundMoves||0)*.2;
 }
 return 1;
}
