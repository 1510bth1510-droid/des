'use strict';
const flameWards={
 '온기':2,'불꽃 손길':2,'열막':2,'화염 장막':2,'열기 축적':2,'연기 생성':2,'화염 무장':3,'폭발성 화상':2,
 '연옥의 벽':3,'불의 해방':2,'끝없는 불씨':4,'잿빛 대지':4,'작열':2,'가열':3,'불티의 핵':3,'제련의 손':3,
 '홍련':3,'열폭주':99,'재의 낙인':3,'열의 장벽':2,'흑염':3,'홍일':3,'태양의 심장':4
};
function spellMetal(a){
 return equippedItems(a).map(id=>GOODS[id]).filter(g=>g&&/iron|steel|mithril|silver|gold|copper|bronze|adamant|orichalc|metal/.test(g.material||''));
}
function spellCost(a,s){
 if(!s?.schoolMagic||!battle)return s?.cost;
 let cost=s.cost;
 const l=battle.spellLedger?.[a.id];
 if(l?.doubleCost)cost*=2;
 if(s.element==='death'&&l?.harvest)cost*=1-.2*l.harvest;
 const throne=spellState(a,'흑야의 왕좌');
 if(throne&&s.action!=='attack'&&spellMindRatio(a)<spellMindRatio(spellActor(throne.source)))cost*=1.4;
 if(!['fire','flame'].includes(s.element))return Math.ceil(cost);
 if(battle.spellLedger?.[a.id]?.freeFire)return 0;
 return Math.ceil(cost*(s.element==='flame'&&spellState(a,'과열')?1.5:1));
}
function spellHeatAction(a,skill,id,kind){
 const ledger=spellLedger(a);
 ledger.lastAction=battle.round;
 const hot=spellState(a,'작열'),black=spellState(a,'흑염'),core=spellState(a,'불티의 핵');
 if(hot)spellHarm(spellActor(hot.source),a,MAGIC[hot.id],effective(a).hp*Math.min(.12,spellMetal(a).length*.03),true);
 if(core&&skill.action==='guard')core.count=Math.min(2,core.count+1);
 if(kind!=='magic'||!skill.schoolMagic)return skill;
 if(black&&skill.cost)spellHarm(spellActor(black.source),a,MAGIC[black.id],skill.cost*.5,true);
 const stored=spellState(a,'열기 축적');
 if(stored&&skill.action==='attack'&&skill.element!=='fire')stored.count+=Math.floor(skill.cost*.25);
 if(!['fire','flame'].includes(skill.element))return skill;
 let ratio=1,bonus=0;
 ledger.freeFire=false;
 const liberation=spellState(a,'불의 해방'),sun=spellState(a,'홍일');
 if(liberation&&++liberation.count>=3){ledger.freeFire=true;liberation.count=0;}
 if(skill.action==='attack'){
  if(skill.element==='fire'&&stored){bonus=stored.count;stored.count=0;}
  if(sun&&!(battle.noEcho>battle.round)){sun[skill.element]=true;ratio+=.1+.1*Number(!!sun.fire)+.1*Number(!!sun.flame);}
  if(skill.element==='flame'){
   const rush=spellState(a,'열폭주');
   if(rush){ratio+=.8;rush.left=2;rush.name='과열';}
   if(core){ratio+=.3*core.count;core.count=0;}
  }
  if(skill.name==='불꽃 화살'&&!ledger.roundDamage)ratio+=.2;
 }
 return {...skill,hitScale:(skill.hitScale||1)*ratio,heatBonus:bonus};
}
function spellResolveHeat(a,t,id,s){
 const name=s.name,burn=t.statuses.find(x=>x.id==='burning');
 if(flameWards[name]){
  let members=spellMembers(t,s);
  if(name==='화염 장막'||name==='연옥의 벽')members=living(a.side).filter(x=>spellRow(x)===(name==='화염 장막'?'front':'back'));
  if(name==='잿빛 대지')members=battle.actors.filter(spellAlive);
  for(const x of members){
   if(name==='온기')magicClean(x,['hypothermia']);
   spellPlan(a,x,id,s,flameWards[name]);
  }
  return true;
 }
 switch(name){
  case '폭화구':case '열핵 폭발':{
   const q=spellPlan(a,t,id,s,1,name==='폭화구'?'row':'side','start',name==='폭화구'?1:2);
   q.power*=name==='폭화구'?.7:1.05;
   return true;
  }
  case '발화':if(burn){
   if(burn.stacks>=3)spellLedger(a).burn+=spellHarm(a,t,s,burn.stacks,true);
   else{burn.turns++;burn.stacks++;}
  }return true;
  case '연소 전이':if(burn)for(const x of living(t.side))if(x!==t&&spellRow(x)===spellRow(t)&&!hasStatus(x,'burning'))spellTargetStatus(x,'burning',burn.turns,1,a,{part:'torso'});return true;
  case '불길의 포식':{
   const stacks=stateStacks(t,'burning')+stateStacks(a,'burning');
   for(const x of [a,t])magicClean(x,['burning']);
   a.current.mp=Math.min(effective(a).mp,a.current.mp+Math.floor(effective(a).mp*.03*stacks));return true;
  }
  case '용융':{
   if(spellState(t,'제련의 손')||spellState(t,'불괴의 무장'))return true;
   const gear=GOODS[spellChoices(a,t,s).gear]||spellMetal(t).sort((x,y)=>(y.bonuses?.def||0)-(x.bonuses?.def||0))[0];
   if(gear)spellTargetStatus(t,'stat',3,1,a,{key:gear.weaponPower?'str':'def',amount:-Math.ceil((gear.weaponPower||gear.bonuses?.def||0)*.35)});
   return true;
  }
 }
 return false;
}
function spellHeatHit(a,t,s,damage,hits){
 const burn=(x,n)=>spellTargetStatus(x,'burning',n,n,a,{part:'torso'});
 switch(s.name){
  case '불씨':burn(t,1);return true;
  case '화염구':{
   const others=living(t.side).filter(x=>x!==t&&spellRow(x)===spellRow(t));
   if(others.length&&!spellLedger(t).shield&&!hasStatus(t,'magicWard'))spellHarm(a,pick(others),s,(s.damage+effective(a).magicPower*2)*.25);
   return true;
  }
  case '불꽃비':if(hits===2)burn(t,2);return true;
  case '화염 폭풍':if(spellLedger(t).previousAction!==battle.round-1)burn(t,2);return true;
  case '소각':if(spellState(t,'제련의 손')||spellState(t,'불괴의 무장'))return true;
{
   const defense=equippedItems(t).map(id=>GOODS[id]).filter(g=>/wood|cloth|cotton|linen/.test(g?.material)).reduce((n,g)=>n+(g.bonuses?.def||0),0);
   if(defense)spellTargetStatus(t,'stat',3,1,a,{key:'def',amount:-Math.ceil(defense*.2)});return true;
  }
  case '연쇄 대폭발':{
   if(!spellAlive(t)&&hasStatus(t,'burning'))for(const x of living(t.side).filter(x=>spellRow(x)===spellRow(t)).slice(0,3))
    spellHarm(a,x,s,(s.damage+effective(a).magicPower*4)*.7);
   return true;
  }
  case '태양창':if(spellLedger(t).timesHit>=4)spellLedger(t).limitedUntil=battle.round+2;return true;
  case '열충격':{
   const states=['burning','magicCold','frozen'].filter(key=>hasStatus(t,key));
   if(states.length>=2)magicClean(t,states);
   return true;
  }
 }
 return ['fire','flame'].includes(s.element);
}
function spellHeatDamage(a,t,s,kind,damage){
 if(!damage)return damage;
 const l=spellLedger(t);
 if(s.element==='ice'&&spellState(t,'온기'))damage*=.85;
 if(s.element==='fire'&&l.heatShield){damage=Math.max(0,damage-l.heatShield);l.heatShield=0;}
 if(s.element==='flame'&&spellState(t,'가열'))spellState(t,'가열').left=0;
 if(kind==='art'){
  const wall=spellState(t,'열의 장벽');
  if(wall&&spellMetal(a).some(g=>g.weaponPower)){
   wall.left=0;damage*=.65;
   const up=a.statuses.find(x=>x.key==='str'&&x.amount>0&&!x.permanent);if(up&&--up.stacks<=0)a.statuses.splice(a.statuses.indexOf(up),1);
  }
  const weapon=spellState(a,'화염 무장');
  if(weapon)spellHarm(a,t,MAGIC[weapon.id],damage*.2,true);
 }
 if(skillAttackRange(a,s)==='melee'){
  const touch=spellState(a,'불꽃 손길'),curtain=spellState(t,'화염 장막'),wall=spellState(t,'연옥의 벽');
  if(touch){touch.left=0;spellTargetStatus(t,'burning',2,2,a,{part:'torso'});}
  if(curtain&&curtain.last!==battle.round){curtain.last=battle.round;spellTargetStatus(a,'burning',2,2,t,{part:'torso'});}
  if(wall&&wall.last!==battle.round){wall.last=battle.round;spellHarm(t,a,MAGIC[wall.id],effective(a).hp*.04,true);}
 }
 const sun=spellState(t,'태양의 심장');
 if(sun&&['fire','flame'].includes(s.element))sun.count=Math.min(effective(t).hp*.5,sun.count+damage*.3);
 return damage;
}
function spellBurnEnded(t,natural){
 const q=spellState(t,'폭발성 화상'),ember=spellState(t,'끝없는 불씨');
 if(q){
  q.left=0;
  if(natural)for(const x of living(t.side).filter(x=>spellRow(x)===spellRow(t)))spellHarm(spellActor(q.source),x,MAGIC[q.id],q.power*.7);
 }
 if(ember){ember.left=0;spellTargetStatus(t,'burning',1,1,spellActor(ember.source),{part:'torso'});}
}
