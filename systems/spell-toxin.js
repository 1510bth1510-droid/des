'use strict';
const toxinWards={
 '변질':3,'썩은 손길':2,'부식의 안개':3,'상처 악화':3,'부패 전이':3,'장비 침식':3,'재생 붕괴':3,'부패의 종자':4,
 '허상':99,'환청':99,'시각 왜곡':2,'색채 위장':3,'잔상':2,'환영 무기':3,'감각 교란':99,'공포 환상':3,'미궁의 환각':2,
 '착각의 장막':3,'감각 전도':2,'허구의 군세':3,'실재의 착각':3,'거짓된 세계':2,
 '독 점액':2,'마비독':3,'감각독':3,'독무장':3,'신경독':3,'혈독':3,'맹독 침식':3,'쇠약독':3,'마력독':3,
 '독왕의 낙인':4,'독성 공명':3,'백독불침':3
};
const poisonExtras=['독 점액','마비독','감각독','신경독','혈독','맹독 침식','쇠약독','마력독'];
function spellPoison(a,t,n,inhaled=false){
 if(spellState(t,'백독불침')||inhaled&&spellState(t,'공기 방울'))return;
 const prior=stateStacks(t,'poison');
 if(spellTargetStatus(t,'poison',3,n,a,{inhaled,schoolPoison:true})){
  const st=t.statuses.find(x=>x.id==='poison');
  if(st){st.schoolPoison=true;st.stacks=Math.min(5,prior+n);st.turns=3;}
 }
}
function spellPoisonDamage(t,st){
 const l=spellLedger(t);
 if(l.skipPoison||spellState(t,'백독불침')){l.skipPoison=false;return 0;}
 const dmg=st.stacks*(st.schoolPoison?effective(t).hp*.02:flagValue(t,'poisonDamage',1));
 const reduction=l.poisonGuard?.7:1;l.poisonGuard=false;
 return Math.ceil(dmg*reduction);
}
function spellPoisonHit(t,damage){
 if(!damage)return;
 const weak=spellState(t,'쇠약독'),res=spellState(t,'독성 공명');
 if(weak){
  if(weak.last!==battle.round){weak.count=0;weak.last=battle.round;}
  const n=Math.max(0,Math.min(Math.floor(effective(t).sp*.15)-weak.count,Math.floor(damage*.5)));
  weak.count+=n;t.current.sp=Math.max(0,t.current.sp-n);
 }
 if(res&&res.last!==battle.round&&poisonExtras.filter(name=>spellState(t,name)).length>=3){
  res.last=battle.round;spellPoison(spellActor(res.source),t,1);
 }
}
function spellCleanPoison(t,n=5){
 const st=t.statuses.find(x=>x.id==='poison'&&!x.permanent),block=spellState(t,'맹독 침식');
 if(!st)return 0;
 if(block){block.left=0;spellLedger(t).skipPoison=true;return 0;}
 const removed=Math.min(n,st.stacks);st.stacks-=removed;
 if(!st.stacks)t.statuses.splice(t.statuses.indexOf(st),1);
 const mark=spellState(t,'독왕의 낙인');
 if(mark){
  if(mark.last!==battle.round){mark.last=battle.round;mark.count=0;}
  const cost=Math.min(removed,5-mark.count);mark.count+=cost;spellMind(t,-cost*.04);
 }
 if(spellState(t,'백독불침'))healBody(t,effective(t).hp*.03*removed);
 return removed;
}
function spellRotSeed(t){
 const seed=spellState(t,'부패의 종자'),pool=spellGroup(t).filter(x=>x!==t);
 if(seed&&pool.length){seed.left=0;spellTargetStatus(pick(pool),'magicRot',3,3,spellActor(seed.source));}
}
function spellResolveToxin(a,t,id,s){
 const name=s.name,l=spellLedger(t),rot=t.statuses.find(x=>x.id==='magicRot'),poison=t.statuses.find(x=>x.id==='poison');
 const power=s.damage+effective(a).magicPower*s.powerScale;
 if(toxinWards[name]){
  for(const x of spellMembers(t,s)){
   if(poisonExtras.includes(name)&&spellState(x,'백독불침'))continue;
   const q=spellPlan(a,x,id,s,toxinWards[name]);
   if(name==='장비 침식')q.gear=spellChoices(a,x,s).gear||equippedItems(x)[0];
  }return true;
 }
 switch(name){
  case '부패 감응':log(actorName(t)+' / 부패 '+(rot?.stacks||0)+'중첩 / '+(rot?.turns||0)+'턴');spellLedger(a).rotBonus=true;return true;
  case '유기물 분해':if(l.shield)l.shield=Math.floor(l.shield*.65);else if(t.summoned)spellHarm(a,t,s,effective(t).hp*.35,true);return true;
  case '괴사':{
   const part=battle.bodyTargets?.[t.id]||'torso';
   if(rot?.stacks>=3){rot.stacks-=2;const q=spellPlan(a,t,id,s,3);q.part=part;q.max=t.body.parts[part].max;clampActor(t);}return true;
  }
  case '괴사 확장':{
   const part=battle.bodyTargets?.[t.id]||'torso';
   if(t.body.parts[part].hp<t.body.parts[part].max*.5){
    damagePart(t,part,power);
    const rest=Object.keys(t.body.parts).filter(x=>x!==part&&t.body.parts[x].hp>0&&!vitalParts(t).includes(x));
    if(rest.length)damagePart(t,pick(rest),Math.floor(power/2));
   }return true;
  }
  case '문드러진 생명':
   if(rot?.stacks>=5){magicClean(t,['magicRot']);spellStat(a,t,'hp',spellBoss(t)?-.05:-.2,3);clampActor(t);}return true;
  case '썩어가는 세계':battle.rotWorld=battle.round+4;return true;
  case '가면':{
   const other=spellPartner(a,t,s);if(other)spellPlan(a,t,id,s,2).partner=other.id;return true;
  }
  case '고통의 환영':l.virtualDamage=power;spellMind(t,-Math.min(.15,power*.2/(effective(t).sanity||100)));return true;
  case '기억 위장':l.falseMemory=spellChoices(a,t,s).element||battle.actors.map(x=>spellLedger(x).lastElement).find(el=>el&&el!==l.lastElement);return true;
  case '현실과 환상의 경계':battle.falseBoundary=battle.round+3;return true;
  case '거짓 축복':{
   const amount=Math.ceil(effective(t).str*.15);
   if(spellTargetStatus(t,'stat',3,1,a,{amount,key:'str'}))spellPlan(a,t,id,s,3).amount=amount;
   return true;
  }
  case '독성 감응':log(actorName(t)+' / 중독 '+(poison?.stacks||0)+'중첩 / 면역 '+(isImmune(t,'poison')||hasFlag(t,'poisonImmune')?'있음':'없음'));l.poisonGuard=true;return true;
  case '독성 중화':{
   const n=spellCleanPoison(t,2);t.current.sp=Math.min(effective(t).sp,t.current.sp+Math.floor(n*.04*effective(t).sp));return true;
  }
  case '독성 촉진':if(poison){const dmg=damagePart(t,poison.part||'torso',spellPoisonDamage(t,poison));spellPoisonHit(t,dmg);if(--poison.turns<=0)t.statuses.splice(t.statuses.indexOf(poison),1);}return true;
  case '독의 폭발':if(poison){
   const turns=poison.turns,n=spellCleanPoison(t,poison.stacks);
   if(n)spellHarm(a,t,s,power*Math.min(2.25,n*turns*.15));
  }return true;
  case '만독':{
   if(spellState(t,'백독불침'))return true;
   spellPoison(a,t,3);
   const pool=poisonExtras.filter(key=>!spellState(t,key));
   for(let i=0;i<2&&pool.length;i++){
    const key=pick(pool);pool.splice(pool.indexOf(key),1);
    const [extra,skill]=Object.entries(MAGIC).find(([,x])=>x.schoolMagic&&x.name===key);
    spellPlan(a,t,extra,skill,2);
   }return true;
  }
 }
 return false;
}
function spellToxinHit(a,t,s,damage){
 if(s.name==='독침'||s.name==='맹독 화살')spellPoison(a,t,s.name==='독침'?1:2);
 if(s.name==='부패탄')spellTargetStatus(t,'magicRot',3,1,a);
 if(s.name==='부식액'){
  const id=Object.keys(MAGIC).find(k=>MAGIC[k].schoolMagic&&MAGIC[k].name===s.name);
  spellPlan(a,t,id,s,2);
 }
 return ['poison','illusion','decay'].includes(s.element);
}
function spellAfterAttack(a,t,kind,dealt,s){
 if(!dealt)return;
 if(kind==='art'){
  const venom=spellState(a,'독무장'),phantom=spellState(a,'환영 무기');
  if(venom&&venom.action!==battle.spellSerial){
   venom.action=battle.spellSerial;spellPoison(a,t,1);if(++venom.count>=3)venom.left=0;
  }
  if(phantom&&phantom.last!==battle.round){
   phantom.last=battle.round;
   const ward=spellMarks(t,/흙벽|정전기|뇌전 갑주|허상/)[0];if(ward)ward.left=0;
  }
 }
 const fake=spellState(t,'실재의 착각');if(fake&&fake.source===a.id)fake.left=0;
 const doom=spellState(t,'파멸의 예정');
 if(doom&&s.element){
  doom.elements??=[];if(!doom.elements.includes(s.element))doom.elements.push(s.element);
  if(doom.elements.length>=3){doom.left=0;spellHarm(spellActor(doom.source),t,MAGIC[doom.id],effective(t).hp*.15,true);}
 }
}
