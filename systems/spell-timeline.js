'use strict';
// Keep IDs and scalar snapshots in battle so a saved fight can resume without closures.
function spellLedger(a){
 const book=battle.spellLedger??={};
 return book[a.id]??={damage:0,roundDamage:0,burn:0,blocked:0,moves:0,healed:0,spent:0,flames:[],history:[],casts:{},charges:0};
}
function spellActor(id){return battle.actors.find(a=>a.id===id);}
function spellRow(a){return a.position==='back'?'back':'front';}
function spellAlive(a){return a?.current.hp>0&&!a.body?.fatal&&!a.swallowedBy;}
function spellBoss(a){return !!(a.boss||a.towerPattern||towerPatternOf(a)||a.side==='enemy'&&/드래곤/.test(actorName(a)));}
function spellState(a,name){return a&&battle?.spellQueue?.find(q=>q.name===name&&q.target===a.id&&q.left>0);}
function spellTargetStatus(t,id,turns=3,stacks=1,source=null,extra={}){
 return addStatus(t,{id,turns,stacks,sourceId:source?.id,sourceName:source&&actorName(source),...extra},source);
}
function spellHarm(a,t,s,power,flat=false){
 if(!spellAlive(t)||power<=0||spellState(t,'차원 격리'))return 0;
 const mult=flat?1:actorResistance(t,s.element)*magicWardMultiplier(t,s.element);
 const n=mult>0?Math.max(1,Math.floor((power-(flat?0:partDefense(t,'torso')*(1-(s.armorIgnore||0))))*mult)):0;
 if(!n)return 0;
 const dealt=damageWithCause({kind:'attack',attacker:actorName(a),skill:s.name},()=>damagePart(t,'torso',n))||0;
 log(s.name+' / '+actorName(t)+' 피해 '+dealt);
 return dealt;
}
function spellMovement(a,previous,voluntary=false){
 if(!battle||previous===spellRow(a))return;
 const l=spellLedger(a);
 battle.roundMoves=(battle.roundMoves||0)+1;l.moves++;l.moved=battle.round;
 spellSkyMovement(a,voluntary);
 if(spellState(a,"잔광 추적"))l.trace=Math.min(.3,(l.trace||0)+.1);
 const pillar=spellState(a,'화염 기둥');if(pillar)pillar.moved=true;
 const gate=spellState(a,'귀환문');
 if(gate&&!gate.returnAt)gate.returnAt=battle.round+1;
}
function spellRecordCast(a,t,id,kind,skill){
 const l=spellLedger(a);
 if(kind==='art')l.spent+=skill.cost||0;
 if(kind!=='magic')return;
 if(!spellState(a,'무명의 영역')&&skill.element==='flame'&&skill.name!=='백열종언'&&!l.flames.includes(id))l.flames.push(id);
 if(skill.action==='attack'&&skill.element!=='time'&&t)l.lastAttack={id,target:t.id,power:skill.damage+effective(a).magicPower*(skill.powerScale||2)};
 l.casts[id]=(l.casts[id]||0)+1;
}
function spellStartRound(){
 battle.roundMoves=0;battle.spellOrder=0;
 for(const q of battle.spellQueue||[]){
  if(q.name==='불요의 대지'&&q.count<2&&q.guarding){
   const t=spellActor(q.target);
   if(spellAlive(t)&&!t.guarding){q.count++;t.guarding=true;}
  }
 }
 for(const a of battle.actors){
  const l=spellLedger(a);
  l.phaseAmount=0;l.oldOrder=l.order;l.order=null;l.actedThisRound=false;
  if(l.pendingMP){spellMana(a,l.pendingMP);l.pendingMP=0;}
  l.previousAction=l.lastAction;
  l.roundDamage=l.spent=l.healed=l.timesHit=0;
  if(l.ashAt===battle.round)l.healCut=.6;
  else if(l.healCut===.6)l.healCut=0;
  l.history.unshift({round:battle.round,hp:a.current.hp,sp:a.current.sp,mp:a.current.mp,statuses:copy(a.statuses)});
  l.history.length=Math.min(l.history.length,4);
 }
 spellTick('start');
}
function spellPlan(a,t,id,s,turns,scope='single',phase='end',delay=0){
 const queue=battle.spellQueue??=[];
 const row=spellRow(t);
 const key=[id,scope,scope==='single'?t.id:t.side,scope==='row'?row:''].join(':');
 const q={key,id,name:s.name,source:a.id,target:t.id,side:t.side,scope,row,phase,left:turns,due:battle.round+delay,
  power:s.damage+effective(a).magicPower*(s.powerScale||2),initial:{},count:0};
 for(const x of living(t.side))q.initial[x.id]=spellLedger(x).damage;
 const old=queue.find(x=>x.key===key);
 if(old)Object.assign(old,q);else queue.push(q);
 log(s.name+' / '+(scope==='row'?(row==='back'?'후열':'전열'):scope==='side'?'전체':actorName(t))+' / '+turns+'턴');
 return old||q;
}
function spellTargets(q){
 if(q.scope==='single')return [spellActor(q.target)].filter(spellAlive);
 return living(q.side).filter(x=>spellAlive(x)&&(q.scope!=='row'||spellRow(x)===q.row));
}
function spellTick(phase){
 for(const q of [...(battle.spellQueue||[])]){
  if(!battle||battle.interruption)return;
  if(q.phase!==phase||q.left<=0)continue;
  const a=spellActor(q.source),s=MAGIC[q.id],targets=spellTargets(q);
  if(q.name==='불요의 대지'&&spellActor(q.target)?.guarding)q.guarding=true;
  if(q.name==='부패의 종자'&&!targets.length&&spellActor(q.target))spellRotSeed(spellActor(q.target));
  if(q.name==='의지의 전승'){
   const pair=[spellActor(q.target),spellActor(q.partner)],dead=pair.find(x=>x&&!spellAlive(x)),other=pair.find(spellAlive);
   if(dead&&other){spellStat(a,other,'str',Math.min(.3,spellMindRatio(dead)*.3),2000);q.left=0;continue;}
  }
  if(!a||!targets.length){q.left=0;continue;}
  if(['폭화구','열핵 폭발'].includes(q.name)&&(!spellAlive(a)||blocked(a)||hasStatus(a,'silence'))){q.left=0;continue;}
  if(q.due>battle.round)continue;
  if(q.scope==='single'&&q.name!=='절대영도'&&spellState(targets[0],'절대영도')&&['재생','과거의 잔재'].includes(q.name)){q.due++;continue;}
  if(q.name!=='차원 격리'&&q.scope==='single'&&spellState(targets[0],'차원 격리')){q.due++;continue;}
  if(q.name==='광륜'){
   const x=targets.sort((x,y)=>x.current.hp/effective(x).hp-y.current.hp/effective(y).hp)[0];
   spellLedger(x).halo=Math.floor(effective(x).hp*.1);
  }else if(q.name==='대폭풍'){
   const x=pick(targets);if(spellFlip(x,a))spellLedger(x).storm=battle.round+1;
  }else if(q.name==='철의 군세'&&q.left===1){
   for(let i=0;i<q.count;i++){const choices=targets.filter(spellAlive);if(choices.length)spellHarm(a,pick(choices),s,q.power*.2);}
  }else if(q.name==='강철의 영역'){
   const sum=targets.reduce((n,x)=>n+spellLedger(x).blocked,0);
   if(q.left===1)for(const x of targets)spellLedger(x).steelBonus=Math.floor(Math.max(0,sum-(q.before||0))*.5/targets.length);
  }else if(q.name==='소용돌이'){
   const loss=x=>spellLedger(x).damage-(q.initial[x.id]||0);
   const victim=targets.sort((x,y)=>loss(y)-loss(x))[0];
   spellHarm(a,victim,s,loss(victim)*.25,true);
  }else if(q.name==='불멸의 화로'){
   const mp=Math.ceil(effective(a).mp*(spellLedger(a).doubleUpkeep?.16:.08));spellLedger(a).doubleUpkeep=false;
   if(!spellAlive(a)||a.current.mp<mp){q.left=0;continue;}
   a.current.mp-=mp;
   for(const t of targets)spellTargetStatus(t,'stat',q.left,1,a,{key:'str',amount:Math.ceil((t.player?player.stats:t.stats).str*.08)});
  }else for(const t of targets){
   const l=spellLedger(t),max=effective(t),rot=t.statuses.find(x=>x.id==='magicRot');
   if(q.name!=='차원 격리'&&spellState(t,'차원 격리'))continue;
   switch(q.name){
    case '한계 극복':if(q.left===1&&q.count)spellTargetStatus(t,'stat',2,1,a,{key:'sp',amount:-Math.min(q.count,max.sp-1)});break;
    case '허공의 주머니':if(q.left===1)spellPocketConsume(q,t,spellActor(q.partner));break;
    case '금속 접합':if(q.left===1&&q.original)spellTargetStatus(t,q.original.id,q.original.turns,q.original.stacks,a);break;
    case '괴사':if(q.left===1){q.left=0;clampActor(t);}break;
    case '부식액':if(l.shield)l.shield=Math.floor(l.shield*.85);break;
    case '거짓 축복':if(q.left===1){
     const st=t.statuses.find(x=>x.key==='str'&&x.amount===q.amount);
     if(st){t.statuses.splice(t.statuses.indexOf(st),1);spellStat(a,t,'str',-.3,2);}
    }break;
    case '예정된 상처':if(q.left===1&&q.count)spellHarm(a,t,s,q.count,true);break;
    case '필연의 일격':spellHarm(a,t,s,q.power);break;
    case '운명의 유예':if(q.lethal&&q.saved<max.hp*.2){q.left=0;spellHarm(a,t,s,max.hp,true);}break;
    case '꺾이지 않는 자':if(q.left===1&&q.lethal){q.left=0;spellHarm(a,t,s,max.hp,true);}break;
    case '의지의 현현':if(q.left===1)spellMind(t,-.15);break;
    case '모순의 성역':if(!l.roundDamage&&l.healed)l.pendingMP=l.healed*.25;break;
    case '공허 침식':spellMana(t,-Math.min(max.mp*.08,(max.mp-t.current.mp)*.1));break;
    case '사령 소환':spellHarm(a,t,s,q.power);break;
    case '생명 증폭':if(q.left===1){q.left=0;clampActor(t);}break;
    case '발아':if(q.left===1){const x=living(t.side).filter(x=>x!==t).sort((x,y)=>x.current.hp-y.current.hp)[0];if(x)healBody(x,Math.min(q.count,effective(x).hp*.25));}break;
    case '신체 재구성':{
     const part=spellChoices(a,t,s).part||Object.keys(t.body.parts).find(key=>canRestoreLimb(t,key));
     if(part&&spellAlive(a)&&!blocked(a)){restoreBodyPart(t,part);t.body.parts[part].hp=Math.ceil(t.body.parts[part].max*.25);}break;
    }
    case '폭화구':case '열핵 폭발':spellHarm(a,t,s,q.power*(1-Math.min(.6,q.count*.2)));break;
    case '홍련':spellHarm(a,t,s,(max.hp-t.current.hp)*.08,true);break;
    case '태양의 심장':if(q.left===1){
     const ally=living(a.side).sort((x,y)=>x.current.hp/effective(x).hp-y.current.hp/effective(y).hp)[0];
     if(ally)spellLedger(ally).shield=Math.floor(q.count);
    }break;
    case '대홍수':
     if(spellRow(t)==='front')spellTargetStatus(t,'wet',2,1,a);
     else if(q.left===1){if(t.ap>=100){t.ap-=100;log(actorName(t)+' / 대피');}else spellHarm(a,t,s,q.power*1.5);}
     break;
    case '빙옥':if(q.left===1){q.left=0;spellHarm(a,t,s,q.count*.4,true);}break;
    case '만년설':if(q.left===1)l.iceShield=0;break;
    case '심해의 압력':if(t.current.sp<=0)q.left=0;else spellHarm(a,t,s,Math.min(q.power*.8,t.current.sp*.12));break;
    case '심해장':if(l.spent>max.sp*.2)spellHarm(a,t,s,l.spent-max.sp*.2);break;
    case '화염 기둥':if(spellRow(t)==='front'&&!q.moved)spellHarm(a,t,s,q.power*1.5);break;
    case '화천':if(l.waterHit!==battle.round)spellHarm(a,t,s,q.power*.7);break;
    case '낙뢰':spellHarm(a,t,s,q.power*1.5);break;
    case '용암류':spellHarm(a,t,s,q.power*.7);if(q.left===1)l.heavyMove=battle.round+1;break;
    case '구원의 성역':if(spellBuffs(t,true).length>=3){spellMind(t,.08);healBody(t,max.hp*.08);}break;
    case '독무':if(!t.guarding||Math.random()<.5)spellPoison(a,t,1,true);break;
    case '재생':if(rot&&spellState(t,'재생 붕괴'))rot.turns=3;if(spellState(t,'생명의 단절'))q.left--;else healBody(t,max.hp*(l.roundDamage?.06:.09));break;
    case '노화 가속':spellTargetStatus(t,'stat',q.left,1,a,{key:'def',amount:-Math.ceil((t.player?player.stats:t.stats).def*.08)});break;
    case '부패의 늪':if(rot?.stacks>=5){rot.stacks--;spellHarm(a,t,s,max.hp*.08,true);}break;
    case '부패의 낙인':if(rot&&l.healed>0)rot.stacks=Math.min(5,rot.stacks+1);break;
    case '내부 부식':{
     const stacks=rot?.stacks||0;
     if(stacks>=q.rot)q.count++;
     q.rot=stacks;
     if(q.left===1)spellHarm(a,t,s,max.hp*.05*q.count,true);
     break;
    }
    case '천겁의 저주':{
     const status=t.statuses.filter(x=>!x.permanent&&x.addedRound<battle.round&&(x.id==='stat'?x.amount<0:!BATTLE_STATUSES[x.id]?.beneficial)&&(x.curseExtensions||0)<2).sort((x,y)=>x.addedRound-y.addedRound)[0];
     if(status&&!spellState(a,'신성 봉인')){status.turns++;status.curseExtensions=(status.curseExtensions||0)+1;}
     break;
    }
    case '귀환문':if(q.returnAt&&q.returnAt<=battle.round){t.position=q.row;q.left=0;}break;
    case '과거의 잔재':if(q.echo&&spellAlive(spellActor(q.echo.target)))spellHarm(t,spellActor(q.echo.target),MAGIC[q.echo.id],q.echo.power*.5);break;
    case '사멸의 선언':if(t.current.hp<max.hp*.2&&++q.count>=2){
     if(spellBoss(t))spellHarm(a,t,s,max.hp*.1,true);
     else if(!isImmune(t,'instantDeath'))spellHarm(a,t,s,max.hp,true);
     q.left=0;
    }break;
   }
  }
  q.left--;q.due=battle.round+1;
 }
 battle.spellQueue=(battle.spellQueue||[]).filter(q=>q.left>0);
}
const spellTimers={
 '소용돌이':[1,'row','end',1],'심해의 압력':[3],'심해장':[3,'side'],'화염 기둥':[1,'single','start',1],
 '화천':[3,'side'],'불멸의 화로':[4,'row'],'낙뢰':[1,'single','end',1],'용암류':[3,'row'],
 '구원의 성역':[3,'side'],'독무':[3,'row'],'재생':[3],'노화 가속':[3],'부패의 늪':[3,'row'],
 '부패의 낙인':[3],'내부 부식':[3],'천겁의 저주':[4],'귀환문':[3,'single','start',1],
 '과거의 잔재':[1,'single','start',1],'사멸의 선언':[3],'차원 격리':[1,'single','end',1],
 '물의 감옥':[2],'환영 분신':[3],'수막':[2],'세류':[3],'동결':[3]
};
function spellResolve(a,t,id,s){
 if(!t||!s.schoolMagic)return false;
 if(spellResolveGear(a,t,id,s))return true;
 if(spellResolveFate(a,t,id,s)||spellResolveToxin(a,t,id,s))return true;
 if(spellResolveSpirit(a,t,id,s))return true;
 if(spellResolveSky(a,t,id,s))return true;
 if(spellResolveStone(a,t,id,s))return true;
 if(spellResolveHeat(a,t,id,s))return true;
 if(spellWaterIce(a,t,id,s))return true;
 const name=s.name,plan=spellTimers[name],l=spellLedger(t);
 if(plan){
  if(name==='차원 격리'&&spellBoss(t)){log(actorName(t)+' / 격리 면역');return true;}
  const q=spellPlan(a,t,id,s,...plan);
  if(name==='내부 부식')q.rot=stateStacks(t,'magicRot');
  if(name==='과거의 잔재')q.echo=l.lastAttack;
  if(name==='낙뢰'&&l.chargeUsed===battle.round){spellHarm(a,t,s,q.power*1.5);q.left=0;}
  return true;
 }
 switch(name){
  case '업화':for(const x of living(t.side))spellHarm(a,x,s,Math.min(spellLedger(x).burn*.3,effective(x).hp*.35),true);return true;
  case '지연':{
   const next=battle.spellQueue?.filter(q=>q.left>0&&q.source===t.id&&MAGIC[q.id].action==='attack').sort((x,y)=>x.due-y.due)[0];
   if(t.pendingCast&&MAGIC[t.pendingCast.id]?.action==='attack'&&(!next||t.pendingCast.round<=next.due))t.pendingCast.round++;
   else if(next)next.due++;
   return true;
  }
  case '시간 복원':case '잃어버린 순간':{
   const full=name==='잃어버린 순간',snap=l.history[full?3:1];
   if(!snap||!spellAlive(t)||full&&battle.rewindUsed)return true;
   if(full){battle.rewindUsed=true;t.current.mp=snap.mp;t.current.sp=snap.sp;t.statuses=[...t.statuses.filter(x=>x.permanent),...copy(snap.statuses.filter(x=>!x.permanent))];}
   const change=snap.hp-t.current.hp;
   if(change>0)healBody(t,change);else if(change<0)damagePart(t,'torso',Math.min(-change,t.body.parts.torso.hp-1));
   clampActor(t);return true;
  }
  case '시간 역행':{
   const key=spellCooldown(t);
   if(key)battle[key]=false;
   return true;
  }
  case '시간 정지':if(t.pendingCast)t.pendingCast.round++;
   for(const q of battle.spellQueue||[])if(q.source===t.id)q.due++;
   if(!spellBoss(t))spellTargetStatus(t,'stun',1,1,a);return true;
 }
 return false;
}

const spellWards={
 '수류 조작':2,'안개 장막':2,'수중 호흡':3,'유체화':2,'해류 감응':3,'유동의 방벽':3,'물길 개척':99,'유체의 권역':2,
 '서리':99,'얼음 갑옷':3,'빙결 사슬':2,'얼음 가시':2,'설원':3,'빙교':2,'백색 폭풍':2,'영구동토':3,
 '빙옥':2,'절대영도':2,'만년설':4,'수정 관':2
};
function spellMembers(t,s){
 if(s.area==='single')return [t];
 return living(t.side).filter(x=>s.area==='all'||spellRow(x)===spellRow(t));
}
function spellPrerequisite(a,t,s){
 if(!t||!s?.schoolMagic)return true;
 if(battle.weatherBan?.name===s.name&&battle.weatherBan.until>battle.round)return false;
 switch(s.name){
  case '공간 주머니':case '허공의 주머니':return spellItems(t).length>0&&(s.name==='공간 주머니'||living(t.side).length>1);
  case '뒤바뀐 숙명':return !!spellPairPending(a,t);
  case '괴사':return stateStacks(t,'magicRot')>=3;
  case '문드러진 생명':return stateStacks(t,'magicRot')>=5;
  case '유기물 분해':return !!(spellLedger(t).shield||t.summoned);
  case '전도':return spellBuffs(t).filter(x=>x.key==='str').length>=2;
  case '생명의 기적':return !battle.lifeMiracle&&spellDead(a.side).some(x=>!x.rewarded&&!bodyRecoveryBlocked(x)&&!hasStatus(x,'noRevive'));
  case '생명의 저울':return !battle.scalesUsed;
  case '망자의 잔향':return spellDead(a.side).some(x=>!spellLedger(x).echoUsed);
  case '사령 소환':return spellDead(a.side).some(x=>spellLedger(x).lastWeapon);
  case '생명력 이전':return a!==t&&a.current.hp>=5;
  case '소환 해제':return battle.spellQueue?.some(q=>q.left&&spellTargets(q).includes(t)&&/분신|군단|사령 소환|군세/.test(q.name));
  case '시간 역행':return !!spellCooldown(t);
  case '금속 접합':return t.statuses.some(x=>x.id==='magicDisarm'||x.id==='brokenWeapon');
  case '불꽃비':return living(t.side).some(x=>spellRow(x)==='back');
  case '전력 공급':return spellLedger(t).supply!==battle.round;
  case '암반 결합':return !!spellState(t,'흙벽');
  case '공간 도약':return spellLedger(t).jumped!==battle.round;
  case '자력 압착':case '무구 파쇄':case '용융':return spellMetal(t).length>0;
  case '연소 전이':case '폭발성 화상':return hasStatus(t,'burning');
  case '빙쇄':return hasStatus(t,'frozen');
  case '물의 채찍':case '격류':case '화염 기둥':return spellRow(t)==='front';
  case '수계 역류':return t.statuses.some(x=>['wet','drowning'].includes(x.id))&&battle.actors.some(x=>x.side!==a.side&&spellAlive(x));
  case '과거의 잔재':return !!spellLedger(t).lastAttack;
  case '시간 복원':return !!spellLedger(t).history[1];
  case '잃어버린 순간':return !battle.rewindUsed&&!!spellLedger(t).history[3];
  case '지연':return MAGIC[t.pendingCast?.id]?.action==='attack'||battle.spellQueue?.some(q=>q.left&&q.source===t.id&&MAGIC[q.id].action==='attack');
 }
 return true;
}
function spellWaterIce(a,t,id,s){
 const name=s.name,l=spellLedger(t);
 if(spellWards[name]){
  const members=name==='설원'?living(t.side).filter(x=>spellRow(x)==='front'):spellMembers(t,s);
  for(const x of members){
   if(name==='수정 관'&&spellBoss(x))continue;
   const q=spellPlan(a,x,id,s,spellWards[name]);
   if(name==='수정 관')q.hp=x.current.hp;
   if(name==='절대영도'&&x.pendingCast&&['heal','buff'].includes(MAGIC[x.pendingCast.id]?.action))x.pendingCast.round=Math.max(battle.round+2,x.pendingCast.round);
  }
  return true;
 }
 switch(name){
  case '대홍수':spellPlan(a,t,id,s,3,'side');return true;
  case '범람':
   for(const x of battle.actors.filter(spellAlive)){
    if(hasStatus(x,'wet'))for(const st of x.statuses.filter(z=>z.id==='bound'&&!z.permanent))st.turns--;
    spellTargetStatus(x,'wet',2,1,a);
   }return true;
  case '수분 회수':{
   const clothes=t.player?player.garmentWetness:t.garmentWetness;
   const n=stateStacks(t,'wet')+Object.values(clothes||{}).filter(Boolean).length;
   magicClean(t,['wet','worldWet']);t.garmentWetness={};if(t.player)player.garmentWetness={};
   if(n&&!l.dried){l.dried=true;t.current.mp=Math.min(effective(t).mp,t.current.mp+Math.ceil(effective(t).mp*Math.min(5,n)*.01));}
   return true;
  }
  case '수분 박탈':{
   const wet=t.statuses.find(x=>x.id==='wet');if(!wet)return true;
   const n=Math.min(t.current.mp,Math.floor(effective(t).mp*Math.min(4,wet.turns)*.03));
   t.current.mp-=n;a.current.mp=Math.min(effective(a).mp,a.current.mp+n);magicClean(t,['wet']);return true;
  }
  case '수계 역류':{
   const enemy=battle.actors.find(x=>x.side!==a.side&&spellAlive(x)&&x.id===battle.targetId)||battle.actors.find(x=>x.side!==a.side&&spellAlive(x));
   for(const st of t.statuses.filter(x=>['wet','drowning'].includes(x.id)&&!x.permanent))
    if(spellTargetStatus(enemy,st.id,st.turns,st.stacks,a))magicClean(t,[st.id]);
   return true;
  }
  case '냉각':{
   const b=t.statuses.find(x=>x.id==='burning');
   if(!b)spellPlan(a,t,id,s,99);
   else{b.turns-=2;b.stacks-=2;if(b.turns<=0||b.stacks<=0)magicClean(t,['burning']);}
   return true;
  }
  case '결빙':
   if(hasStatus(t,'wet')){magicClean(t,['wet']);spellTargetStatus(t,'frozen',1,1,a);}
   else spellTargetStatus(t,'magicCold',2,1,a);
   return true;
  case '냉기 보존':
   for(const st of t.statuses)if(['magicWard_ice','coldResistance'].includes(st.id)&&!st.permanent)st.turns+=2;
   if(spellState(t,'냉각'))spellState(t,'냉각').left+=2;
   return true;
  case '빙쇄':{
   const ice=t.statuses.find(x=>x.id==='frozen');if(!ice)return true;
   const key=t.side+spellRow(t),rows=battle.iceBreaks??={};
   rows[key]=(rows[key]||0)+1;
   magicClean(t,['frozen']);spellHarm(a,t,s,(s.damage+effective(a).magicPower*2)*ice.turns*.7);return true;
  }
 }
 return false;
}
function spellOnHit(a,t,s,damage,hits){
 if(s.name==='불협화음'){
  const buffs=spellBuffs(t).find(x=>x.id==='stat'),bad=spellBuffs(t,true).find(x=>x.id==='stat');
  if(buffs&&bad)for(const x of [buffs,bad])spellTargetStatus(t,'stat',1,1,a,{key:x.key,amount:-Math.round(x.amount*.5)});
  return true;
 }
 if(spellToxinHit(a,t,s,damage))return true;
 if(spellSpiritHit(a,t,s,damage))return true;
 if(spellSkyHit(a,t,s))return true;
 if(spellStoneHit(a,t,s))return true;
 if(spellHeatHit(a,t,s,damage,hits))return true;
 if(!damage)return;
 const l=spellLedger(t);
 switch(s.name){
  case '물의 채찍':{
   const next=spellCrossTargets(a,t).filter(x=>x!==t).sort((x,y)=>effective(x).def-effective(y).def)[0];
   if(next&&spellCanFollow(a,t))spellHarm(a,next,s,(s.damage+effective(a).magicPower*2)*.4);
   return true;
  }
  case '격류':
   if(spellState(t,'낙하 완화')){spellState(t,'낙하 완화').left=0;spellLedger(t).safeMove=battle.round;}
   if(hasStatus(t,'bound')||spellBoss(t)||!spellFlip(t,a))l.guardTax=true;
   return true;
  case '얼음 화살':l.healCut=.15;return true;
  case '얼음 창':case '빙하 붕괴':case '천공 절단':case '백열종언':case '만물의 부식':return true;
 }
 return false;
}
function spellDamageTaken(a,t,s,kind,hit,damage){
 damage=spellHeatDamage(a,t,s,kind,damage);
 const single=s.hits===1&&s.area==='single';
 if(spellState(t,'유체화')){
  if(kind==='art'&&single)damage*=.6;
  if(s.element==='thunder')damage*=1.3;
 }
 if(hit&&spellState(t,'얼음 갑옷'))damage*=.75;
 if(s.element==='ice'&&spellLedger(t).iceShield){
  const n=Math.min(spellLedger(t).iceShield,damage);damage-=n;spellLedger(t).iceShield-=n;spellLedger(t).blocked+=n;
 }
 const wall=spellState(t,'유동의 방벽');
 if(single&&wall&&s.name!=='공간 절단'&&!wall.count&&!(spellLedger(t).noShare>=battle.round)){
  const others=living(t.side).filter(x=>x!==t&&spellRow(x)===spellRow(t)&&spellAlive(x));
  if(others.length){
   wall.count=1;
   const share=Math.floor(damage*.3/others.length);
   for(const x of others)damagePart(x,'torso',share,true);
   damage-=share*others.length;
  }
 }
 const spikes=spellState(t,'얼음 가시');
 if(spikes&&s.name!=='폭압'&&!spellState(t,'신경 정지')&&!spellState(t,'효과 박탈')&&spikes.last!==battle.round&&skillAttackRange(a,s)==='melee'&&damage>0){
  spikes.last=battle.round;spellHarm(spellActor(spikes.source),a,MAGIC[spikes.id],spikes.power);
 }
 return Math.floor(damage);
}
