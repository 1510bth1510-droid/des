'use strict';
const spiritWards={
 '그림자 장막':2,'어둠의 손길':2,'암시야':3,'그림자 속박':2,'저주의 표식':3,'어둠의 갑주':2,'흔적 은폐':1,
 '맹목':99,'고통의 저주':3,'망설임의 저주':3,'그림자 동화':2,'암흑 침식':3,'밤의 사슬':2,'그림자 분리':99,
 '잊힌 존재':2,'영원한 밤':3,'심연의 낙인':2000,'절망의 군세':3,'흑야의 왕좌':3,
 '마력 감쇄':2,'무효의 손길':99,'침묵의 각인':2,'공허의 껍질':2,'효과 박탈':3,'공백의 계약':3,'공허 침식':3,
 '무명의 영역':3,'마력의 종언':3,'존재 소거':3,'영혼 포박':3,'죽음의 표식':3,'영혼 수확':3,'생명의 단절':3,'죽음의 문턱':2,'영혼 절단':2,
 '조명':2,'섬광':99,'밝은 시야':99,'빛의 신호':2,'광휘의 방패':2,'빛의 굴절':99,'청광':2,'잔광 추적':3,
 '빛의 사슬':2,'진실의 눈':3,'백색 섬광':1,'빛의 낙인':3,'빛의 기록':3,'진실의 광역':3,'태양의 방패':3,'영원의 등불':4,
 '축복':3,'성표':3,'성스러운 방벽':2,'성수 축성':99,'성역':3,'순교자의 방패':2,'신성 봉인':3,'은총':3,'축복받은 무장':3,'성왕의 권위':3,
 '지혈':2,'활력':3,'발아':3,'생명의 숲':4
};
function spellBad(st){return st.id==='stat'?st.amount<0:!BATTLE_STATUSES[st.id]?.beneficial;}
function spellBuffs(x,bad=false){return x.statuses.filter(st=>!st.permanent&&spellBad(st)===bad);}
function spellMarks(x,pattern){return (battle?.spellQueue||[]).filter(q=>q.left>0&&q.target===x.id&&pattern.test(q.name));}
function spellDead(side){return battle.actors.filter(x=>x.side===side&&x.current.hp<=0&&!x.swallowedBy);}
function spellMindRatio(t){return ((t.player?player:t).current.sanity??100)/(effective(t).sanity||100);}
function spellMind(t,rate){
 const max=effective(t).sanity||100,l=spellLedger(t);
 if(rate<0&&spellState(t,'결의'))rate*=.8;
 if(rate>0&&spellState(t,'정신 통일'))rate+=Math.min(.15,new Set(living(t.side).map(x=>spellLedger(x).lastType).filter(Boolean)).size*.03);
 let n=Math.round(max*rate);
 const shadow=spellState(t,'그림자 분리'),mark=spellState(t,'심연의 낙인');
 if(shadow&&n<0){l.shadow=Math.min(-n,max*.2);n+=l.shadow;shadow.left=0;}
 if(mark&&rate>=.1&&++mark.count>=3){mark.count=0;l.mindHalf=battle.round+2;}
 if(n>0&&l.mindHalf>battle.round)n=Math.floor(n*.5);
 const lantern=spellState(t,'영원의 등불');
 if(lantern&&spellDead(t.side).length&&spellMindRatio(t)+n/max<=0){n=Math.round((.2-spellMindRatio(t))*max);lantern.left=0;}
 if(t.player)changeSanity(n);else t.current.sanity=clamp((t.current.sanity??max)+n,0,max);
}
function spellMana(t,amount){
 if(amount>0&&(spellState(t,'마력의 종언')||spellState(t,'빙옥')))return;
 const reverse=spellState(t,'역류');
 if(amount>0&&reverse){reverse.left=0;amount*=.5;t.current.sp=Math.min(effective(t).sp,t.current.sp+Math.floor(amount));}
 t.current.mp=clamp(t.current.mp+Math.floor(amount),0,effective(t).mp);
}
function spellWound(t,part){
 const pairs=Object.entries(t.body.parts).filter(([,p])=>p.hp>0&&p.hp<p.max);
 return pairs.find(([k])=>k===part)?.[1]||pairs.sort(([,x],[,y])=>x.hp/x.max-y.hp/y.max)[0]?.[1];
}
function spellRestorePart(t,part){
 const p=spellWound(t,part);
 if(!p||bodyRecoveryBlocked(t))return false;
 const hurt=spellState(t,'상처 악화'),amount=Math.min(p.max-p.hp,Math.ceil(p.max*.2));
 p.hp+=hurt?Math.ceil(amount/2):amount;
 if(hurt)spellHarm(spellActor(hurt.source),t,MAGIC[hurt.id],Math.floor(amount/2),true);
 return true;
}
function spellSetRatio(t,ratio){
 const live=Object.values(t.body.parts).filter(p=>p.hp>0),total=live.reduce((n,p)=>n+p.max,0);
 for(const p of live)p.hp=p.max*clamp(ratio*effective(t).hp/Math.max(total,1),1/Math.max(total,1),1);
}
function spellRevive(a,recipient,s){
 const t=spellCorpse(a,recipient,s);
 if(!t||battle.lifeMiracle)return false;
 const bind=spellState(t,'영혼 포박');
 for(const [part,p] of Object.entries(t.body.parts))if(vitalParts(t).includes(part))p.hp=Math.max(1,p.hp);
 t.body.fatal=false;
 spellSetRatio(t,bind?.125:.25);
 if(bind)bind.left=0;
 for(const k of ['sp','mp','sanity'])t.current[k]=Math.floor((effective(t)[k]||0)*(k==='sanity'?.2:.1));
 battle.lifeMiracle=true;spellLedger(t).revived=true;t.ap=0;log(actorName(t)+' / 부활');return true;
}
function spellLifeHeal(a,t,s){
 const l=spellLedger(t),hp=effective(t).hp;
 let amount=s.damage+effective(a).wis;
 if(s.name==='치유')amount+=(hp-t.current.hp)*.1;
 if(s.name==='광역 치유'&&(spellLedger(a).assumeThreshold||t.current.hp<hp*.2))amount+=hp*.08;
 if(l.lifeBonus){l.lifeBonus=false;amount*=1.2;}
 if(a!==t&&spellState(a,'어둠의 손길'))amount*=.75;
 const hpBefore=t.current.hp;
 if(spellLedger(a).weakenSupport){amount*=.7;spellLedger(a).weakenSupport=false;}
 if(spellState(a,'성역')&&l.healCut){l.healCut*=.5;spellState(a,'성역').left=0;}
 healBody(t,amount);
 spellAfterHealing(a,t,s,t.current.hp-hpBefore);
}
function spellResolveSpirit(a,t,id,s){
 const name=s.name,l=spellLedger(t),max=effective(t);
 if(spiritWards[name]){
  for(const x of spellMembers(t,s)){
   if(name==='지혈')magicClean(x,['bleeding']);

   if(name==='진실의 눈'&&!spellInspect(x,s))continue;
   if(name==='진실의 눈')log(actorName(x)+' / HP '+x.current.hp+' MP '+x.current.mp+' SP '+x.current.sp+' / '+x.statuses.map(st=>STATE_LABELS[st.id]).join(', '));
   if(name==='무명의 영역'){spellLedger(x).flames=[];spellLedger(x).casts={};}
   if(name==='존재 소거'&&spellBoss(x))continue;
   if(/낙인|표식|추적/.test(name)&&(spellState(x,'흔적 은폐')||spellState(x,'잊힌 존재')))continue;
   const q=spellPlan(a,x,id,s,spiritWards[name]);
   if(name==='백색 섬광')q.locked=living(a.side)[0]?.id;
   if(name==='존재 소거')q.passive=(x.player?player.traits:x.traits||[]).find(key=>Object.keys(TRAITS[key]?.flags||{}).some(k=>['artBleed','quickReflex','battleRegeneration','autoMiss','friendlyFire','artPower','fearImmune'].includes(k)));
   if(name==='광휘의 방패')q.pool=Math.floor(effective(x).hp*.2);
   if(name.includes('저주')){const caster=spellLedger(a);caster.curses??=[];if(!caster.curses.includes(id))caster.curses.push(id);}
  }
  return true;
 }
 switch(name){
  case '쇠약':spellStat(a,t,'str',-.15,2);return true;
  case '소등':for(const q of battle.spellQueue||[])if(q.name==='조명')q.left=0;battle.dimLight=a.side;return true;
  case '공포의 속삭임':spellMind(t,-.08);if(spellMindRatio(t)<.2)l.noFollow=true;return true;
  case '그림자 포식':{
   const q=spellMarks(t,/조명|성표|광휘의 방패|축복|밝은 시야|청광|빛의 신호/)[0];
   if(q){spellMind(a,Math.min(.15,q.left*.03));q.left=0;}return true;
  }
  case '심연의 시선':if(spellMindRatio(t)<.3)l.suppressAttack=battle.round+2;else spellMind(t,-.12);return true;
  case '저주 확산':{
   const q=spellMarks(t,/저주/)[0];
   if(q){for(const x of spellGroup(t).filter(x=>x!==t)){
    const shield=spellState(x,'성스러운 방벽');if(shield)shield.left=0;else spellPlan(a,x,q.id,MAGIC[q.id],1);
   }q.left--;}return true;
  }
  case '빛 없는 세계':if(!(battle.daylight>battle.round))battle.darkness=battle.round+3;return true;
  case '백야':battle.daylight=battle.round+3;battle.darkness=0;for(const q of battle.spellQueue||[])if(/그림자 장막|그림자 동화|잊힌 존재/.test(q.name))q.left--;return true;
  case '마력 소거':{
   const st=spellBuffs(t).find(x=>x.id==='stat'&&x.key==='mp');
   if(st){t.statuses.splice(t.statuses.indexOf(st),1);clampActor(t);}return true;
  }
  case '효과 희석':{
   const st=t.statuses[spellChoices(a,t,s).effect]||spellBuffs(t).find(x=>x.id==='stat'&&x.amount>0);
   if(st)spellTargetStatus(t,'stat',1,1,a,{key:st.key,amount:-Math.floor(st.amount*st.stacks*.5)});return true;
  }
  case '잔류 마력 제거':case '소환 해제':{
   const q=battle.spellQueue?.find(q=>q.left&&spellTargets(q).includes(t)&&(name==='소환 해제'?/분신|군단|사령 소환|군세/.test(q.name):q.scope==='row'));
   if(q)q.left=0;return true;
  }
  case '허무 파동':for(const x of living(t.side))spellLedger(x).doubleUpkeep=true;return true;
  case '결계 해체':{
   const q=battle.spellQueue?.find(q=>q.left&&q.side===t.side&&q.name==='대지의 요새');
   if(q){q.left=0;const group=spellGroup(t);for(const x of group)spellHarm(a,x,s,q.pool*.2/group.length,true);}return true;
  }
  case '마력 붕괴':if((spellLedger(a).assumeThreshold||t.current.mp<max.mp*.2))l.doubleCost=true;else spellStat(a,t,'mp',-.15,2);return true;
  case '주문 절단':if(t.pendingCast)t.pendingCast.round++;else{
   const charge=battle.spellQueue?.find(q=>q.source===t.id&&['폭화구','열핵 폭발','신체 재구성'].includes(q.name));
   if(charge)charge.due++;
  }return true;
  case '절대공백':battle.noEcho=battle.round+1;return true;
  case '망자의 잔향':{
   const dead=spellCorpse(a,t,s);
   if(dead){spellMana(t,dead.current.mp*.2);spellLedger(dead).echoUsed=true;}return true;
  }
  case '사령 소환':{
   const dead=spellCorpse(a,t,s);
   if(dead)spellPlan(a,t,id,s,2).power=spellLedger(dead).lastWeapon*.4;return true;
  }
  case '망자의 증언':{
   const fallen=battle.actors.find(x=>x.side!==a.side&&!spellAlive(x)&&spellLedger(x).lastElement);
   if(fallen){battle.testimony={side:a.side,element:spellLedger(fallen).lastElement};log('마지막 피해 / '+battle.testimony.element);}
   return true;
  }
  case '청명':case '정화광':for(const x of spellMembers(t,s)){
   const st=x.statuses.find(k=>['blind','confusion'].includes(k.id));if(st)x.statuses.splice(x.statuses.indexOf(st),1);
   if(name==='청명')spellLedger(x).dazzle=battle.round+1;
  }return true;
  case '은폐 간파':{
   const q=spellMarks(t,/그림자 장막|그림자 동화|잊힌 존재|색채 위장/)[0];if(q)q.left=0;l.revealed=battle.round+1;return true;
  }
  case '빛의 공명':case '신성한 맹약':{
   const other=spellPartner(a,t,s);if(other)spellPlan(a,t,id,s,name==='빛의 공명'?3:4).partner=other.id;return true;
  }
  case '광륜':spellPlan(a,t,id,s,3,'row');return true;
  case '광명의 파동':for(const x of living(a.side)){if(spellMindRatio(x)<.3)spellLedger(x).fearGuard=true;spellMind(x,.1);}return true;
  case '광천백렬':{
   const counts={};
   for(let i=0;i<6;i++){
    const pool=living(t.side).filter(spellAlive);if(!pool.length)break;
    const x=pick(pool),n=counts[x.id]||0;if(Math.random()<Math.min(.5,n*.1))continue;
    counts[x.id]=n+1;spellHarm(a,x,s,(s.damage+effective(a).magicPower*4)/6);
   }return true;
  }
  case '구원의 손길':{
   const q=spellMarks(t,/저주/)[0];if(q){q.left=0;spellMind(t,Math.min(.2,(q.mindLoss||0)*.3));}else magicClean(t,['magicCurse']);return true;
  }
  case '퇴마':{
   const st=t.statuses.find(x=>['control','possession'].includes(x.id));
   if(st){t.statuses.splice(t.statuses.indexOf(st),1);const from=spellActor(st.sourceId);if(spellAlive(from))spellHarm(a,from,s,effective(a).magicPower*.4);}
   return true;
  }
  case '정결':{
   if(spellState(t,'자아의 절대성'))return true;
   const bad=spellBuffs(t,true).sort((x,y)=>x.addedRound-y.addedRound);
   t.statuses=t.statuses.filter(st=>st!==bad[0]&&st!==bad.at(-1));spellCurseRemoval(t,bad.length);return true;
  }
  case '치유':case '광역 치유':for(const x of spellMembers(t,s))spellLifeHeal(a,x,s);return true;
  case '생명 감응':{
   const group=living(a.side);
   for(const x of group)log(actorName(x)+' / HP '+x.current.hp+' / '+Object.entries(x.body.parts).filter(([,p])=>p.hp<p.max).map(([k])=>BODY_PARTS[k]).join(', ')+' / '+x.statuses.filter(st=>st.id==='bleeding').map(st=>st.sourceName||'출혈').join(', '));
   spellLedger(group.sort((x,y)=>x.current.hp/effective(x).hp-y.current.hp/effective(y).hp)[0]).lifeBonus=true;return true;
  }
  case '조직 복원':spellRestorePart(t,battle.bodyTargets?.[t.id]);return true;
  case '생명력 이전':{
   const loss=Math.floor(a.current.hp*.2);
   if(a!==t&&loss>0){spellSetRatio(a,(a.current.hp-loss)/effective(a).hp);healBody(t,loss);}return true;
  }
  case '생체 정화':{
   const st=t.statuses.find(x=>['poison','magicRot','disease','necrosis'].includes(x.id));
   if(st){l.cleanse={id:st.id,until:battle.round+2};magicClean(t,[st.id]);}return true;
  }
  case '생명 증폭':{
   if(!spellState(t,name)){
    const q=spellPlan(a,t,id,s,4);q.amplification=Math.round(max.hp*.25);clampActor(t);
   }else spellState(t,name).left=4;
   return true;
  }
  case '신체 재구성':spellPlan(a,t,id,s,1,'single','start',2);return true;
  case '생명의 기적':spellRevive(a,t,s);return true;
  case '생명의 저울':{
   const other=spellPartner(a,t,s)||battle.actors.find(x=>x.side!==a.side&&spellAlive(x));
   if(other&&!battle.scalesUsed){
    const r=t.current.hp/max.hp,b=other.current.hp/effective(other).hp;
    spellSetRatio(t,spellBoss(t)?clamp(b,r-.1,r+.1):b);spellSetRatio(other,spellBoss(other)?clamp(r,b-.1,b+.1):r);battle.scalesUsed=true;
   }return true;
  }
 }
 return false;
}
function spellSpiritAction(a,t,s,kind,id){
 const l=spellLedger(a),type=kind==='magic'?'magic':s.action;
 const hesitation=spellState(a,'망설임의 저주');
 if(hesitation&&l.lastType&&l.lastType!==type&&l.previousAction===battle.round-1){
  a.current.sp=Math.max(0,a.current.sp-Math.ceil(effective(a).sp*.05));spellMind(a,-.05);hesitation.mindLoss=(hesitation.mindLoss||0)+.05;
 }
 l.lastType=type;
 if(s.action==='attack'){
  if(a.side!==t.side)l.attackedTarget=t.id;
  const shadow=spellState(a,'그림자 동화');
  if(shadow){const q=spellMarks(a,/표식|낙인|추적/)[0];if(q)q.left=0;shadow.left=0;}
 }
 if(kind!=='magic')return;
 l.doubleCost=false;if(s.name!=='시간 역행')l.lastSpell=id;
 if(['dark','void'].includes(s.element))battle.darkCasts=(battle.darkCasts||0)+1;
 const night=spellState(a,'영원한 밤');
 if(night&&['light','holy'].includes(s.element)&&night.last!==battle.round){night.last=battle.round;spellMind(a,-s.cost*.2/(effective(a).sanity||100));}
 const grace=spellState(a,'은총');
 if(s.target!=='enemy'&&grace&&grace.last!==battle.round&&a.current.hp<effective(a).hp*.5){grace.last=battle.round;spellMana(a,s.cost*.3);}
 const mark=spellState(t,'성표');
 if(t!==a&&s.element==='holy'&&mark&&mark.last!==battle.round){mark.last=battle.round;spellMana(t,effective(t).mp*.05);}
 if(t!==a&&a.side===t.side&&s.target==='ally'){
  const oath=battle.spellQueue?.find(q=>q.name==='신성한 맹약'&&q.left&&[q.target,q.partner].includes(a.id)&&[q.target,q.partner].includes(t.id));
  if(oath&&/회복|보호막|방벽/.test(s.designEffect))oath.count=Math.min(5,oath.count+1);
 }
}
function spellSpiritPower(a,t,s){
 const shadowed=spellMarks(t,/그림자 장막|그림자 동화|잊힌 존재|색채 위장/).length;
 switch(s.name){
  case '암흑 화살':return battle.spellLedger?.[t.id]?.attacked===battle.round&&battle.spellLedger[t.id].attackedTarget!==a.id?1.3:1;
  case '광선':return spellGroup(t).some(x=>spellState(x,'조명'))?1.2:1;
  case '광휘 폭발':return shadowed?1.4:1;
  case '집속광':return 1+Math.min(5,spellMarks(t,/표식|낙인|추적/).length)*.25;
  case '여명의 심판':return 1+Math.min(10,battle.darkCasts||0)*.1;
  case '성탄':return 1+Math.min(4,spellMarks(t,/저주/).length)*.15;
  case '성창':return spellBuffs(t).some(st=>st.sourceId&&st.sourceId!==t.id)?1.25:1;
  case '신성한 징벌':return 1+Math.min(5,battle.spellLedger?.[t.id]?.curses?.length||0)*.2;
  case '신벌':return 1+Math.min(5,battle.buffTheft||0)*.3;
  case '만령의 행진':{
   const n=battle.actors.filter(x=>spellLedger(x).revived||x.current.hp<=0).length;
   return n?1+Math.min(8,n)*.2:.5;
  }
 }
 return 1;
}
function spellSpiritHit(a,t,s,damage){
 const l=spellLedger(t),source=spellLedger(a),max=effective(t);
 l.lastElement=s.element;l.lastAttacker=a.id;l.lastName=s.name;
 if(spellState(t,'빛의 기록'))log(actorName(a)+' / '+s.name+' → '+actorName(t));
 if(s.element==='dark'&&source.shadow){spellMind(t,-source.shadow/(max.sanity||100));source.shadow=0;}
 if(s.element==='light'){
  if(spellState(t,'빛의 낙인'))l.glow=battle.round;
  const q=battle.spellQueue?.find(q=>q.name==='빛의 공명'&&q.left&&[q.target,q.partner].includes(a.id));
  if(q&&q.last!==battle.round){
   if(q.first?.round===battle.round&&q.first.caster!==a.id&&q.first.target!==t.id){
    for(const x of [a,spellActor(q.first.caster)])spellMana(x,effective(x).mp*.08);
    q.last=battle.round;
   }else q.first={caster:a.id,target:t.id,round:battle.round};
  }
 }
 switch(s.name){
  case '암탄':if(spellMindRatio(t)<.5)spellMind(t,-.05);break;
  case '암흑 폭발':if(spellState(t,'조명'))spellMind(t,-.05);break;
  case '공허탄':if((spellLedger(a).assumeThreshold||t.current.mp>=max.mp*.75))spellMana(t,-max.mp*.05);break;
  case '사기':if(l.revived)l.healCut=.2;break;
  case '죽음의 손길':if((spellLedger(a).assumeThreshold||t.current.hp<=max.hp*.25))healBody(a,damage*.3);break;
  case '사신의 낫':if(spellAlive(t)&&(spellLedger(a).assumeThreshold||t.current.hp<=max.hp*.1))spellHarm(a,t,s,spellBoss(t)||isImmune(t,'instantDeath')?max.hp*.03:max.hp,true);break;
 }
 return ['dark','void','death','light','holy','life'].includes(s.element);
}
function spellSpiritDamage(a,t,s,kind,n,crit){
 const l=spellLedger(t);
 if(crit&&spellState(a,'섬광'))n/=1.5;
 if(crit&&battle.testimony?.side===a.side&&battle.testimony.element===s.element){n*=1.2;battle.testimony=null;}
 if(s.element==='death'&&spellState(t,'죽음의 문턱')&&t.current.hp<=effective(t).hp*.1)return 0;
 if(l.glow===battle.round&&s.element!=='light'&&spellState(t,'빛의 낙인')){n*=1.25;l.glow=null;}
 if(s.element==='holy'){
  const q=battle.spellQueue?.find(x=>x.left&&x.name==='신성한 맹약'&&[x.target,x.partner].includes(t.id));
  if(q)n*=1-.05*q.count;
 }
 const shell=spellState(t,'공허의 껍질'),light=spellState(t,'광휘의 방패'),sun=spellState(t,'태양의 방패');
 if(shell&&kind==='magic'&&n>0&&!spellState(t,'영혼 절단')&&!spellState(t,'효과 박탈')){shell.left=0;spellMana(t,Math.min(n*.2,effective(t).mp*.15));n*=.8;}
 if(light&&['dark','void'].includes(s.element)){
  const blocked=Math.min(n,light.pool);n-=blocked;l.blocked+=blocked;light.pool-=blocked;
 }
 if(sun&&['dark','void','death'].includes(s.element)){sun.left=0;n*=.6;l.lightResist=battle.round+2;}
 if(l.lightResist>battle.round&&s.element==='light')n*=.9;
 const martyr=spellState(t,'순교자의 방패');
 if(martyr&&n>=t.current.hp&&martyr.source!==t.id&&spellAlive(spellActor(martyr.source))&&s.name!=='공간 절단'&&!spellState(spellActor(martyr.source),'빙결 사슬')&&!spellState(spellActor(martyr.source),'밤의 사슬')&&!(s.element==='water'&&spellState(a,'물길 개척'))){
  if(spellState(t,"빛의 사슬"))spellLedger(spellActor(martyr.source)).revealed=battle.round+1;
  martyr.left=0;damagePart(spellActor(martyr.source),'torso',Math.floor(n),true);return 0;
 }
 return n;
}
function spellSpiritStatus(t,spec,source){
 const l=spellLedger(t),bad=spellBad(spec);
 if(bad){
  const courage=spellState(t,'결의'),ego=spellState(t,'자아 고정');
  if(spec.id==='fear'&&courage&&!courage.count){courage.count++;return null;}
  if(['confusion','control'].includes(spec.id)&&ego){ego.left=0;spellMind(t,-.1);return null;}
  if(spec.id==='fear'&&l.fearGuard){l.fearGuard=false;return null;}
  if(spec.id==='bleeding'&&spellState(t,'지혈')||l.cleanse?.id===spec.id&&l.cleanse.until>battle.round){
   spec={...spec,stacks:(spec.stacks||1)-1};if(!spec.stacks)return null;
  }
  const nullify=spellState(t,'무효의 손길');
  if(nullify&&source&&source.side!==t.side&&MAGIC[spellLedger(source).lastSpell]?.action==='buff'){nullify.left=0;return null;}
  const cut=(spellState(t,'축복')?.12:0)+(spec.id==='blind'&&l.dazzle>battle.round?.2:0);
  if(cut)spec={...spec,chance:Math.max(0,(spec.chance??1)-cut)};
 }else{
  const shadow=spellState(t,'그림자 속박'),pact=spellState(t,'공백의 계약');
  if(shadow&&(spec.key==='def'||spec.id==='magicEvasion')){shadow.left=0;return null;}
  if(pact&&spec.id!=='stat'){pact.left=0;return null;}
  if(spellState(t,'성왕의 권위')&&l.buffAction===battle.spellSerial)return null;
  const knot=battle.spellQueue?.find(q=>q.left&&q.name==='인과의 매듭'&&q.last!==battle.round&&[q.target,q.partner].includes(t.id));
  if(knot){knot.last=battle.round;const other=spellActor(t.id===knot.target?knot.partner:knot.target);if(other)spellLedger(other).accuracyCurse=battle.round+(spec.turns||3);}
  const spread=spellState(t,'무질서의 전염');
  if(spread&&spread.last!==battle.round){
   const others=spellGroup(t).filter(x=>x!==t);
   if(others.length){spread.last=battle.round;const x=pick(others),key=pick(['str','def','accuracy']);if(key==='accuracy')spellLedger(x).missBonus=.15;else spellStat(t,x,key,-.15,1);}
  }
  l.buffAction=battle.spellSerial;
 }
 return {...spec,sourceId:source?.id??spec.sourceId};
}
function spellHealed(t,amount,excess){
 const grace=spellState(t,'운명의 유예'),enduring=spellState(t,'꺾이지 않는 자');
 if(grace?.lethal)grace.saved+=amount;
 if(enduring&&amount>0)enduring.lethal=false;
 if(battle.rotWorld>battle.round&&excess>0&&stateStacks(t,'magicRot'))damagePart(t,'torso',Math.floor(excess*.1*Math.min(5,stateStacks(t,'magicRot'))));
 const seed=spellState(t,'발아'),forest=spellState(t,'생명의 숲');
 if(seed)seed.count+=amount*.2;
 if(forest&&forest.last!==battle.round&&excess>0&&!battle.sharingHeal){
  const x=living(t.side).filter(x=>x!==t).sort((a,b)=>a.current.hp-b.current.hp)[0];
  if(x){forest.last=battle.round;battle.sharingHeal=true;try{healBody(x,excess*.5);}finally{battle.sharingHeal=false;}}
 }
}
