"use strict";
function magicParents(element){
 const family=Object.values(MAGIC_FAMILIES).find(f=>f.includes(element));
 return family&&family.indexOf(element)>0?[family[family.indexOf(element)-1]]:MAGIC_COMPOUNDS[element]||[];
}
function magicRoots(element){const p=magicParents(element);return p.length?[...new Set(p.flatMap(magicRoots))]:[element];}
function magicTraits(actor){return actor===player||actor?.player?player.traits:actor?.traits||[];}
function magicKnown(actor){return actor===player||actor?.player?player.knownMagic:actor?.knownMagic||[];}
function schoolMastered(actor,element){const spells=Object.entries(MAGIC).filter(([,s])=>s.schoolMagic&&s.element===element);return spells.length>0&&spells.every(([id])=>magicKnown(actor).includes(id));}
function magicLearningIssue(actor,id){
 const s=MAGIC[id], traits=magicTraits(actor),known=magicKnown(actor);
 if(!s?.schoolMagic)return '일반 마법서로 습득할 수 없는 고유 주문입니다.';
 if(known.includes(id))return '이미 습득한 마법입니다.';
 if(!hasElementTalent(actor,s.element))return '해당 속성의 재능이 필요합니다.';
 if(traits.includes('magic_genius'))return '';
 const learned=new Set(known);
 const count=(element,grade)=>{
  let n=0,total=0;
  const prefix='spell_'+element+'_'+grade+'_';
  while(MAGIC[prefix+(total+1)]?.schoolMagic){
   total++;
   if(learned.has(prefix+total))n++;
  }
  return [n,total];
 };
 const missing='마법서의 내용을 이해하지 못했습니다. ';
 // A root school can also open through its base school two grades ahead.
 function unlocked(el,grade){
  const [n,total]=count(el,grade);
  if(s.grade===1)return total>0&&n===total;
  if(n)return true;
  const parents=magicParents(el);
  return grade>1&&parents.length>0&&parents.every(p=>unlocked(p,grade-1));
 }
 const level=Math.max(1,s.grade-1);
 for(const p of magicParents(s.element)){
  if(unlocked(p,level))continue;
  const [n,total]=count(p,level);
  const alt=s.grade>2?magicParents(p).map(el=>MAGIC_LABELS[el]+'속성 '+(level-1)+'급').join(' + '):'';
  return missing+'선행 속성 '+MAGIC_LABELS[p]+'속성 '+level+'급 '+n+'/'+(s.grade===1?total:1)+(alt?' 또는 '+alt:'')+' 필요';
 }
 if(s.grade<5){
  const [n,total]=count(s.element,s.grade+1),need=Math.min(3,total);
  if(n<need)return missing+MAGIC_LABELS[s.element]+'속성 '+(s.grade+1)+'급 '+n+'/'+need+'개 습득';
 }
 return '';
}
function magicStudyChance(actor,id){const roots=magicRoots(MAGIC[id]?.element),traits=magicTraits(actor);return traits.includes('magic_genius')||roots.every(el=>traits.includes('magic_gift_'+el))?1:.7;}
function learnSchoolMagic(actor,id,roll=Math.random()){
 const issue=magicLearningIssue(actor,id);
 if(issue)return {success:false,issue};
 if(roll>=magicStudyChance(actor,id))return {success:false,issue:'마법서의 내용을 이해하지 못했습니다. 다시 읽을 수 있습니다.',attempt:true};
 const known=magicKnown(actor);known.push(id);
 return {success:true,attempt:true,issue:MAGIC[id].name+' 습득'};
}
function readSchoolBook(id,actor=heroBody()){
 const g=GOODS[id],spell=g?.effects?.learnMagic?.[0];
 if(!g?.magicBook||!genuineCount(id)||player.dead||!canUseCombatItem())return false;
 const result=learnSchoolMagic(actor,spell);
 if(result.attempt){recordLanguageReading(id);finishCombatItemTurn();if(actor!==player&&!actor.player&&!battle&&itemTargetIndex!==null)saveCompanion(itemTargetIndex,actor);render();}
 notify(result.issue);return result.success;
}
function magicBookLabel(id,actor=heroBody()){
 const g=GOODS[id];
 return g?.magicBook&&magicKnown(actor).includes(g.effects.learnMagic[0])?' (습득)':'';
}
function magicClean(target,ids){
 if(spellState(target,'자아의 절대성'))return;
 if(ids.includes('magicRot')&&stateStacks(target,'magicRot')>=5)spellRotSeed(target);
 if(battle&&target.id&&ids.includes('poison')){spellCleanPoison(target,99);ids=ids.filter(x=>x!=='poison');}
 const prior=battle&&target.id?spellBuffs(target,true).length:0;
 const removed=ids.includes('burning')&&target.statuses?.some(x=>x.id==='burning'&&!x.permanent);
 target.statuses=(target.statuses||[]).filter(s=>s.permanent||!ids.includes(s.id));
 if(prior)spellCurseRemoval(target,prior);
 if(removed)spellBurnEnded(target,false);
 const owner=target.player?player:target;
 owner.states=(owner.states||[]).filter(id=>!ids.includes(id));
 for(const id of ids){delete owner.worldStatusStacks?.[id];delete owner.worldStatusHours?.[id];}
}
function magicCombatEffect(a,t,skill,damage=0){
 const code=skill.overhaulEffect;if(!code)return;
 const c=code.endsWith('All')?code.slice(0,-3):code,r=6-skill.grade,turns=skill.effectTurns||2+Math.floor(r/2);
 const st=(id,stacks=1,duration=turns,extra={})=>addStatus(t,{id,stacks,turns:duration,chance:1,...extra},a);
 const stat=(key,amount)=>st('stat',1,turns,{key,amount:skill.grade===1?amount*10:amount});
 const clear=ids=>magicClean(t,ids);
 const resource=(k,n)=>{t.current[k]=clamp((t.current[k]||0)+n,0,effective(t)[k]||100);};
 const ids={wet:'wet',burn:'burning',cold:'magicCold',charge:'magicCharge',poison:'poison',rot:'magicRot',curse:'magicCurse'};
 if(c==='washPoison'){
  spellCleanPoison(t,1);
  return;
 }
 if(c==='waterShot'||c==='tidal'){
  if(!hasStatus(t,'wet'))st('wet',1,3);
  else if(c==='waterShot')resource('sp',-Math.floor(effective(t).sp*.08));
  else {t.guarding=false;t.guardProfile=null;}
  return;
 }
 if(ids[c]){st(ids[c],r,turns,{part:'torso'});return;}
 if(c.startsWith('long')){const key=c.slice(4).toLowerCase();if(ids[key])st(ids[key],r,turns+3,{part:'torso'});return;}
 if(c.endsWith('Burst')){const key=c.slice(0,-5),id=ids[key];if(id){if(id==='magicCharge'&&hasStatus(t,id))spellLedger(t).chargeUsed=battle.round;clear([id]);}else if(c==='isolateBurst')clear(['magicIsolation']);return;}
 switch(c){
 case 'clean':clear((t.statuses||[]).filter(s=>s.id!=='stat'?!BATTLE_STATUSES[s.id]?.beneficial:s.amount<0).map(s=>s.id).concat(['poisoned','curse','wet']));break;
 case 'dry':clear(['wet','worldWet']);t.garmentWetness={};if(t.player)player.garmentWetness={};break;
 case 'warm':clear(['frozen','magicCold','chilly','hypothermia','wet']);break;
 case 'cool':clear(['burning','overheated','heatstroke']);break;
 case 'air':clear(['blind','poison']);break;
 case 'sight':clear(['blind']);st('magicFocus');break;
 case 'reveal':clear(['magicEvasion','magicWard']);break;
 case 'focus':st('magicFocus');break;
 case 'evasion':st('magicEvasion');break;
 case 'waterWard':st('magicWard_water');break;
 case 'cleanseTide':{
  const wet=battle.actors.filter(x=>x.current.hp>0&&hasStatus(x,'wet'));
  for(const x of wet)magicClean(x,['wet']);
  healBody(t,Math.floor(effective(t).hp*Math.min(.2,.03*wet.length)));
  resource('mp',Math.floor(effective(t).mp*Math.min(.2,.02*wet.length)));break;
 }
 case 'future':{
  const l=spellLedger(t);l.borrowStart=battle.round;l.borrowUntil=battle.round+4;l.debt={};
  for(const k of ['mp','sp']){l.debt[k]=Math.floor(effective(t)[k]*.3);resource(k,l.debt[k]);}
  break;
 }
 case 'ward':st('magicWard');break;
 case 'wardFire':st('magicWard_fire');break;
 case 'wardIce':st('magicWard_ice');break;
 case 'wardDark':st('magicWard_dark');break;
 case 'heavyWard':st('magicWard');stat('def',r+2);st('magicSlow');break;
 case 'defUp':stat('def',r+2);break;
 case 'attackUp':stat('str',r+2);break;
 case 'firePower':stat('magicPower',r+2);break;
 case 'haste':st('magicHaste');break;
 case 'steadfast':clear(['stun','bound','fear','control','magicSlow']);st('magicWard');break;
 case 'reflect':st('magicWard');st('magicReflect');break;
 case 'blind':case 'blindHit':st('blind');break;
 case 'slow':st('magicSlow');break;
 case 'bound':st('bound');break;
 case 'stun':st('stun',1,1);break;
 case 'freeze':if(stateStacks(t,'magicCold')>=2)st('stun',1,1);else st('magicCold',r);break;
 case 'paralyze':if(stateStacks(t,'magicCharge')+stateStacks(t,'poison')>=2)st('stun',1,1);else st('magicSlow');break;
 case 'fear':case 'control':st(c);break;
 case 'confuse':st('confusion');break;
 case 'weak':case 'fireWeak':st('magicWeak');break;
 case 'attackDown':stat('str',-r);break;
 case 'defDown':stat('def',-r);break;
 case 'magicDown':stat('magicPower',-r);break;
 case 'silence':st('silence');break;
 case 'disarm':st('magicDisarm');break;
 case 'interrupt':t.pendingCast=null;st('silence',1,1);break;
 case 'break':t.guarding=false;t.guardProfile=null;break;
 case 'bleed':st('bleeding',r,turns,{part:'torso'});break;
 case 'drainSP':resource('sp',-r*8);break;
 case 'drainMP':resource('mp',-r*8);break;
 case 'siphon':{const n=Math.min(t.current.mp,r*8);resource('mp',-n);a.current.mp=Math.min(effective(a).mp,a.current.mp+n);break;}
 case 'sanityDrain':if(t.player)changeSanity(-r*8);else resource('sanity',-r*8);break;
 case 'restoreSanity':if(t.player)changeSanity(r*8);else resource('sanity',r*8);break;
 case 'restoreSP':resource('sp',r*10);break;
 case 'restore':resource('mp',r*8);resource('sp',r*8);break;
 case 'restoreAll':resource('mp',r*8);resource('sp',r*8);break;
 case 'calm':clear(['fear','confusion','control']);break;
 case 'antidote':clear(['poison','poisoned','battleFoodPoisoning','foodPoisoning']);break;
 case 'purgeCurse':clear(['battleCurse','curse','magicCurse']);break;
 case 'stopBleed':clear(['bleeding','lingeringBleed']);break;
 case 'regen':st('magicRegen');break;
 case 'healBlock':st('magicHealBlock');break;
 case 'dispel':t.statuses=t.statuses.filter(s=>s.permanent||!(s.id==='stat'?s.amount>0:BATTLE_STATUSES[s.id]?.beneficial));break;
 case 'extendBurn':case 'extendPoison':for(const s of t.statuses)if(s.id===(c==='extendBurn'?'burning':'poison')&&!s.permanent)s.turns=Math.min(12,s.turns+r);break;
 case 'extend':case 'shorten':for(const s of t.statuses)if(!s.permanent)s.turns=clamp(s.turns+(c==='extend'?1:-1),0,12);t.statuses=t.statuses.filter(s=>s.permanent||s.turns>0);break;
 case 'delayed':st('magicDelayed');break;
 case 'position':{const old=spellRow(t);t.position=old==='back'?'front':'back';spellMovement(t,old);break;}
 case 'apDrain':t.ap=Math.max(0,t.ap-r*15);break;
 case 'apGain':t.ap=Math.min(actorAPMax(t),t.ap+r*12);break;
 case 'borrow':t.ap=Math.min(actorAPMax(t),t.ap+100);st('magicBorrow');break;
 case 'mindConvert':if(a.player&&player.current.sanity>=r*5){changeSanity(-r*5);resource('mp',r*10);resource('sp',r*10);}break;
 case 'transferHP':if(a!==t&&a.current.hp>r*8){damagePart(a,'torso',r*8);healBody(t,r*8);}break;
 case 'limb':{const part=Object.keys(t.body?.parts||{}).find(p=>canRestoreLimb(t,p));if(part)restoreBodyPart(t,part);else healBody(t,r*12);break;}
 case 'revive':healBody(t,r*15);break;
 case 'rewind':if(t.magicSnapshot){for(const k of ['mp','sp'])resource(k,t.magicSnapshot[k]-t.current[k]);healBody(t,Math.min(r*15,Math.max(0,t.magicSnapshot.hp-t.current.hp)));}break;
 case 'swap':if(a!==t){const aa=a.statuses.filter(s=>!s.permanent),tt=t.statuses.filter(s=>!s.permanent);a.statuses=[...a.statuses.filter(s=>s.permanent),...tt];t.statuses=[...t.statuses.filter(s=>s.permanent),...aa];}break;
 case 'swapHP':if(a!==t){const x=a.current.hp/effective(a).hp,y=t.current.hp/effective(t).hp;for(const [who,f] of [[a,y],[t,x]]){const delta=Math.floor(effective(who).hp*f-who.current.hp);if(delta>0)healBody(who,delta);else if(delta<0)damagePart(who,'torso',Math.min(-delta,Math.max(0,who.body.parts.torso.hp-1)));}}break;
 case 'invert':for(const s of t.statuses)if(s.id==='stat'&&!s.permanent)s.amount=-s.amount;break;
 case 'randomStat':{const keys=['str','agi','wis','dex','def','magicPower'];stat(keys[Math.floor(Math.random()*keys.length)],r);stat(keys[Math.floor(Math.random()*keys.length)],-r);break;}
 case 'randomMP':resource('mp',(Math.random()<.5?-1:1)*r*5);break;
 case 'randomAP':t.ap=Math.floor(Math.random()*actorAPMax(t));break;
 case 'isolate':case 'isolateSelf':st('magicIsolation',1,2);break;
 }
}
function magicDamageBonus(actor,target,skill){
 const c=skill.overhaulEffect?.replace(/All$/,'');if(!c)return 0;
 if(c==='percent')return Math.min(effective(target).hp*.07,skill.damage*2);
 if(c==='mpDamage')return Math.min(target.current.mp*.15,skill.damage*2);
 if(c==='defDamage')return Math.min(effective(target).def*2,skill.damage*2);
 const id={wetBurst:'wet',burnBurst:'burning',coldBurst:'magicCold',chargeBurst:'magicCharge',poisonBurst:'poison',curseBurst:'magicCurse',isolateBurst:'magicIsolation'}[c];
 return id?Math.min(15,stateStacks(target,id))*Math.max(2,6-skill.grade)*2:0;
}
function magicWardMultiplier(target,element){
 if(element==='water'&&hasStatus(target,'magicWard_water'))return 0;
 let m=hasStatus(target,'magicWard')?.75:1;
 if(hasStatus(target,'magicWeak'))m*=1.2;
 if(['fire','flame'].includes(element)&&hasStatus(target,'magicWard_fire')||element==='ice'&&hasStatus(target,'magicWard_ice')||['dark','death'].includes(element)&&hasStatus(target,'magicWard_dark'))m*=.5;
 if(hasStatus(target,'wet')){if(['thunder','ice'].includes(element))m*=1.25;if(['fire','flame'].includes(element))m*=.75;}
 return m;
}

// Noncombat utility spells select caster and recipient separately; the caster pays MP.
const FIELD_WATER_LIMIT=3;
function returnGateDestinations(){
 if(battle||player.dead||player.mine||player.prison||player.arena||player.tower?.room||
    player.travel?.kind==='quest'||travelAtSea()||smithShiftActive()||choiceResult||
    currentEvent==='lawGate'||EVENTS[currentEvent]?.lockWorldActions||pendingLoot.length||
    hasBattleAftermath()||hasLooseGoods())return [];
 return [...new Set(player.visited)].filter(id=>id!==player.region&&REGIONS[id]?.settlementType&&regionKnown(id)&&resolveAreaId(id,'gate'));
}
function finishFieldCast(s){
 player.current.mp-=s.cost;
 $('item-target-dialog').close();
}
// Event-only spells use event approaches. Never infer field healing from a combat effect.
const FIELD_SPELLS=new Set(['청수','수분 회수','냉각','냉기 보존','온기','공간 주머니','허공의 주머니','귀환문',
 '질풍 보행','구원의 손길','성수 축성','퇴마','정결','치유','지혈','재생','조직 복원','신체 재구성','독성 중화']);
function fieldMagicAvailable(skill){return !!skill?.schoolMagic&&FIELD_SPELLS.has(skill.name);}
function fieldPocketItem(id){
 const g=GOODS[id];
 return g?.kind==='item'&&!g.coinTicks&&!g.banknote&&!g.uniqueKey&&!g.donor&&!perishableFood(id)&&!g.eggStage&&!g.illegal;
}
function fieldPocketAllowed(){
 return !player.prison&&!player.arena&&!player.mine&&!hasBattleAftermath()&&!pendingLoot.length&&
  !hasLooseGoods()&&!choiceResult&&!EVENTS[currentEvent]?.lockWorldActions&&currentEvent!=='lawGate';
}
function openFieldPocket(id,root){
 if(!fieldPocketAllowed())return notify('현재 물품을 옮길 수 없습니다.');
 const remote=MAGIC[id].name==='허공의 주머니';
 if(remote&&!player.allies.length)return notify('물품을 받을 동료가 없습니다.');
 const stored=player.fieldPocket;
 const items=!remote&&stored?[stored]:Object.keys(player.inventory).filter(key=>fieldPocketItem(key)&&genuineCount(key)>0);
 if(!items.length)return notify('옮길 수 있는 비부패 물품이 없습니다.');
 const choose=key=>{
  if(!remote)return castFieldMagic(id,{item:key,retrieve:!!stored});
  root.replaceChildren(...player.allies.map((type,index)=>button(GOODS[key].name+' 전달 / '+ALLIES[type].name+' '+(index+1),()=>castFieldMagic(id,{item:key,index,type}))));
 };
 root.replaceChildren(...items.map(key=>button(GOODS[key].name+(remote?' 전달':stored?' 꺼내기':' 보관'),()=>choose(key))));
 $('item-target-dialog').showModal();
}
function useFieldPocket(s,choice){
 const id=choice?.item;
 if(!fieldPocketAllowed()||!fieldPocketItem(id))return false;
 if(s.name==='허공의 주머니'){
  if(!Number.isInteger(choice.index)||!choice.type||player.allies[choice.index]!==choice.type||!genuineCount(id))return false;
  const actor=companionActor(choice.index);
  if(!actor||!canAddGood(id,actor.inventory,actorLimits(actor).inventory))return notify('동료의 가방에 공간이 없습니다.');
  addGood(id,-1);actor.inventory[id]=(actor.inventory[id]||0)+1;saveCompanion(choice.index,actor);
 }else if(choice.retrieve){
  if(player.fieldPocket!==id)return false;
  if(!canAddGood(id))return notify('가방에 공간이 없습니다.');
  addGood(id,1);player.fieldPocket=null;
 }else{
  if(player.fieldPocket||!genuineCount(id))return false;
  addGood(id,-1);player.fieldPocket=id;
 }
 finishFieldCast(s);render();notify(s.name+' / '+GOODS[id].name+' / MP '+s.cost+' 소모');return true;
}
function openFieldMagic(id){
 const s=MAGIC[id];if(battle||player.dead||player.magicSealed||!fieldMagicAvailable(s)||!player.knownMagic.includes(id))return;
 const root=$('item-targets');
 if(['공간 주머니','허공의 주머니'].includes(s.name))return openFieldPocket(id,root);
 if(s.name==='귀환문'){
  const options=returnGateDestinations();
  if(!options.length)return notify('현재 귀환할 수 있는 다른 방문 정착지가 없습니다.');
  root.replaceChildren(...options.map(region=>button(REGIONS[region].name+' 성문으로 귀환',()=>castFieldMagic(id,region))));
  return $('item-target-dialog').showModal();
 }
 root.replaceChildren(button(player.name,()=>castFieldMagic(id,null)));
 player.allies.forEach((kind,i)=>root.append(button(ALLIES[kind].name+' '+(i+1),()=>castFieldMagic(id,i))));
 if(['성수 축성','냉기 보존','질풍 보행'].includes(s.name))root.replaceChildren(button(s.name+' 사용',()=>castFieldMagic(id,null)));
 else if(s.area==='all'){root.replaceChildren(button('일행 전체',()=>castFieldMagic(id,null)));}
 $('item-target-dialog').showModal();
}
function castFieldMagic(id,index=null){
 const s=MAGIC[id];
 if(battle||player.dead||!fieldMagicAvailable(s)||!player.knownMagic.includes(id)||player.current.mp<s.cost||player.magicSealed)return notify('마법을 사용할 수 없습니다.');
 if(['공간 주머니','허공의 주머니'].includes(s.name))return useFieldPocket(s,index);
 if(s.name==='귀환문'){
  if(!returnGateDestinations().includes(index))return notify('이 거점으로 귀환할 수 없습니다.');
  finishFieldCast(s);
  return finishWorldTravel({destination:index,service:resolveAreaId(index,'gate'),kind:'world'});
 }
 if(s.name==='성수 축성'){
  if(!genuineCount('cookingWater'))return notify('깨끗한 물 1개가 필요합니다. 청수로 만들 수 있습니다.');
  const bag={...player.inventory};
  if(!--bag.cookingWater)delete bag.cookingWater;
  if(!canAddGood('blessedWater',bag))return notify('성수를 담을 가방 공간이 부족합니다.');
  addGood('cookingWater',-1);addGood('blessedWater',1);finishFieldCast(s);
  render();notify('성수 1개 생성 / MP '+s.cost+' 소모');return true;
 }
 const targets=s.area==='all'?[{target:player,index:null},...player.allies.map((_,i)=>({target:companionActor(i),index:i}))]:[{target:index===null?player:companionActor(index),index}];
 if(targets.some(x=>!x.target))return;
 const code=s.overhaulEffect.replace(/All$/,''), rank=6-s.grade;
 let changed=false;
 for(const {target:t,index:i} of targets){
  const clear=ids=>{const before=(t.states||[]).length;magicClean(t,ids);return before!==(t.states||[]).length;};
  if(['청수','독성 중화'].includes(s.name)){
   if(s.name==='청수'){
    const day=timeInfo().day;
    if(player.fieldWater?.day!==day)player.fieldWater={day,count:0};
    if(player.fieldWater.count<FIELD_WATER_LIMIT&&canAddGood('cookingWater')){
     addGood('cookingWater',1);player.fieldWater.count++;changed=true;
    }
   }
   let remaining=s.name==='청수'?1:2;
   for(const state of ['poisoned','foodPoisoning']){
    if(!remaining||!t.states?.includes(state))continue;
    const count=t.worldStatusStacks?.[state]||1;
    if(count>remaining)t.worldStatusStacks[state]-=remaining;
    else{clear([state]);if(state==='foodPoisoning')t.foodPoisoningUntil=0;}
    remaining-=Math.min(count,remaining);changed=true;
   }
  }else if(s.name==='조직 복원')changed=spellRestorePart(t)||changed;
  else if(s.name==='정결'){
   const bad=(t.states||[]).filter(k=>['poisoned','disease','curse','lingeringBleed','foodPoisoning','chilly','overheated','hypothermia','heatstroke','worldWet'].includes(k));
   if(bad.length){
    const removed=[bad[0],bad.at(-1)];
    if(removed.includes('lingeringBleed'))t.bleedingWounds={};
    if(removed.includes('foodPoisoning'))t.foodPoisoningUntil=0;
    changed=clear(removed)||changed;
   }
  }else if(s.name==='구원의 손길')changed=clear(['curse'])||changed;
  else if(s.name==='퇴마')changed=clear(['control','possession'])||changed;
  else if(s.name==='재생'){
   player.fieldRegen??={};
   player.fieldRegen[i===null?'hero':i]={until:player.elapsedHours+3,kind:i===null?'hero':player.allies[i]};
   changed=true;
  }else if(s.name==='냉기 보존'){
   syncPerishableFood();
   for(const ages of Object.values(player.roadside.foodAges))for(let j=0;j<ages.length;j++)if(ages[j]<player.elapsedHours){
    ages[j]+=Math.ceil((player.elapsedHours-ages[j])*.5);changed=true;
   }
  }else if(s.name==='질풍 보행'){
   const trip=player.travel;
   if(trip&&!trip.windWalk&&trip.remaining>1){
    const n=shortenTravel(trip,Math.max(1,Math.floor(trip.remaining*.1)));
    if(n>0){trip.windWalk=true;changed=true;}
   }
  }else switch(code){
  case 'dry':changed=Object.values(t.garmentWetness||{}).some(n=>n>0)||clear(['wet','worldWet'])||changed;t.garmentWetness={};magicClean(t,['wet','worldWet']);break;
  case 'warm':if(t.thermalExposure?.cold>0){t.thermalExposure.cold=0;changed=true;}changed=clear(['worldWet','chilly','hypothermia','wet'])||changed;break;
  case 'cool':if(t.thermalExposure?.hot>0){t.thermalExposure.hot=0;changed=true;}changed=clear(['overheated','heatstroke'])||changed;break;
  case 'stopBleed':changed=clear(['lingeringBleed'])||changed;if(Object.keys(t.bleedingWounds||{}).length){t.bleedingWounds={};changed=true;}break;
  case 'heal':{const before=t.current.hp;healBody(t,s.damage+rank*5);changed=t.current.hp!==before||changed;break;}
  case 'limb':{const part=Object.keys(t.body?.parts||{}).find(p=>canRestoreLimb(t,p));if(part){restoreBodyPart(t,part);changed=true;}break;}
  }
  if(i!==null)saveCompanion(i,t);
 }
 if(!changed){
  if(s.name==='청수')return notify(player.fieldWater.count>=FIELD_WATER_LIMIT?'오늘 물 생성 한도를 모두 사용했습니다.':'물을 담을 가방 공간이 부족합니다.');
  return notify('대상에게 적용할 효과가 없습니다.');
 }
 finishFieldCast(s);render();
 const water=s.name==='청수'?' / 오늘 생성한 물 '+player.fieldWater.count+'개 (최대 '+FIELD_WATER_LIMIT+'개)':'';
 notify(s.name+' 사용 / MP '+s.cost+' 소모'+water);return true;
}
