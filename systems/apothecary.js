"use strict";

const ORIENTATIONS={same:'동성애자',opposite:'이성애자',none:'무성애자',both:'양성애자'};
const COMBAT_DRUGS=new Set(['meth','methyl','fentanyl','carfentanil','ergogen','thanatosin','sensitron','agresin','hemostatin','berserkin','overdron','arcanosan','necrogen']);
const ADDICTION={fentanyl:3,carfentanil:1,ergogen:10,overdron:3};
function drugActive(actor,key) {
  return !!(actor?.drugEffects?.[key] || (actor?.player||actor===player) && (battle?.drugs?.[key] || player.newLife.outdoorDrugs?.drugs?.[key]));
}
function addicted(key) {
  return (player.drugDoses[key]||0)>=ADDICTION[key];
}
function drugImmunity(actor,id) {
  return id==='pain' && ['fentanyl','carfentanil','berserkin'].some(key=>drugBenefitActive(actor,key)) ||
    id==='fear' && ['thanatosin','berserkin'].some(key=>drugBenefitActive(actor,key));
}
function applyDrugStats(stats,actor) {
  const strength=Math.max(1+4*drugPotency(actor,'berserkin'),1+4*drugPotency(actor,'arcanosan'),1+2*drugPotency(actor,'overdron'),1+.5*drugPotency(actor,'agresin'));
  stats.str*=strength;stats.def*=1+29*drugPotency(actor,'carfentanil');stats.magicPower*=1+4*drugPotency(actor,'arcanosan');
}
function doseDrug(id,exposure=false) {
  const key=id.slice(5), actor=battle ? heroBody() : null;
  if ((!exposure&&!genuineCount(id)) || player.dead || !canUseCombatItem(actor)) return;
  if (COMBAT_DRUGS.has(key) && !battle && !exposure) return notify('전투 중에만 사용 가능.');
  if (key==='immunosin' && !player.diseaseStacks) return notify('줄일 질병 스택이 없습니다.');
  if (drugActive(actor,key)) return notify('이미 이 전투에서 같은 약을 복용했습니다.');
  if(!exposure)addGood(id,-1);
  const potency=recordDrugDose(actor,key);
  if(potency<1)notify(GOODS[id].name+" / 영구 내성으로 유효 효과 "+Math.round(potency*100)+'%');
  player.drugDoses[key]=(player.drugDoses[key]||0)+1;
  if (COMBAT_DRUGS.has(key)) {if(battle)(battle.drugs ||= {})[key]=true;else {const active=player.newLife.outdoorDrugs||={until:player.elapsedHours+4,drugs:{}};active.drugs[key]=true;active.until=player.elapsedHours+4;}}
  if (key==='carfentanil' && Math.random()<.9) {die('카펜타닐의 부작용으로 사망했습니다.');render();return;}
  if (key==='neuroactin') {
    player.stats.wis+=growthAmount('wis',potency);
    player.stats.dex=Math.max(0,player.stats.dex-2);
  }
  if (key==='osteon') {
    if (Math.random()<.3) player.stats.hp=Math.max(1,player.stats.hp-10);
    else player.stats.def+=growthAmount('def',potency);
  }
  if (key==='immunosin' && player.diseaseStacks>0) {
    if(environmentHash(player.runId+key+player.drugDoses[key])<potency)player.diseaseStacks--;
    if (!player.diseaseStacks) player.states=player.states.filter(id=>id!=='disease');
  }
  if (key==='thanatosin' && player.drugDoses[key]>=10 && !traitOn('psychopath')) player.traits.push('psychopath');
  if (actor) {
    actor.statuses=actor.statuses.filter(status=>!drugImmunity(actor,status.id));
    if (key==='methyl'&&drugBenefitActive(actor,'methyl')) actor.asleep=false;
    finishCombatItemTurn(GOODS[id].name+' 복용');
  }
  clampResources();
  render();
}
function applyWithdrawal(actor) {
  if (!actor.player) return;
  if (!drugImmunity(actor,'pain') && !isImmune(actor,'pain') && !hasFlag(actor,'painImmune')) {
    const escalating=addicted('carfentanil') && !drugActive(actor,'carfentanil');
    const persistent=addicted('fentanyl') && !drugActive(actor,'fentanyl');
    const withdrawal=actor.statuses.find(s=>s.id==='pain' && s.withdrawal);
    if (escalating || persistent && !withdrawal) {
      if (withdrawal) withdrawal.stacks+=2;
      else actor.statuses.push({id:'pain',stacks:(escalating?2:0)+(persistent?1:0),part:'torso',turns:0,withdrawal:true,permanent:true,addedRound:battle.round});
    }
  }
  if (drugBenefitActive(actor,'hemostatin')) {
    for (const status of actor.statuses) if (status.id==='bleeding') status.stacks--;
    actor.statuses=actor.statuses.filter(s=>s.stacks>0);
  }
}
function staminaDrugGain(actor,amount) {
  if (!battle || amount<=0) return amount;
  if (drugActive(actor,'ergogen')) return amount*(1+2*drugPotency(actor,'ergogen'));
  if(!actor.player)return amount;
  return addicted('ergogen') ? Math.round(amount*Math.max(0,100-battle.round)/100) : amount;
}
function finishDrugEffects(encounter) {
  const drugs=encounter.drugs || {};
  if (encounter.drugsSettled) return;
  encounter.drugsSettled=true;
  preserveBattleBleeding(encounter);
  if (drugs.meth) player.stats.wis=Math.max(0,player.stats.wis-Math.max(1,Math.ceil(player.stats.wis*.05)));
  if (drugs.arcanosan && Math.random()<.3) {
    player.magicSealed=true;
    const hero=heroBody();
    for (const part of ['leftArm','rightArm','leftHand','rightHand']) {
      const limb=hero.body.parts[part];
      if (limb?.hp>0) damagePart(hero,part,limb.hp,true);
    }
  }
  if (drugs.berserkin) changeSanity(-50);
  if (drugs.necrogen && !player.dead) checkDeath('네크로젠의 효과가 사라지자 손상된 중요 부위가 버티지 못했습니다.');
}
function medicineCategory(item) {
  return /^(불법 )?약제(법)?$/.test(item?.category || '');
}
function medicineShopAllows(item,shop) {
  return item.category.startsWith('불법') ? shop==='blackMarket' || currentEvent==='fenceVisit' && shop==='peddler' : shop==='apothecary';
}
function recordFenceTrade(amount) {
  if (currentEvent!=='fenceVisit' || amount<=0) return;
  player.fenceTrade+=amount;
  if (player.fenceTrade>=500 && !player.visitedServices.includes('central_town:blackMarket')) {
    player.visitedServices.push('central_town:blackMarket');
    if (!player.visited.includes('central_town')) player.visited.push('central_town');
    encounterShop.shop+=" \"암시장에 가 보시죠. 지도에 위치를 표시했습니다.\"";
  }
}
function learnMedicine(id) {
  const key=id.slice(8);
  if (battle || player.dead || !genuineCount(id) || player.medicineRecipes.includes(key) || !GOODS['drug_'+key]) return;
  addGood(id,-1);recordLanguageReading(id);
  player.medicineRecipes.push(key);
  render();
}
function craftMedicine(key) {
  const id='drug_'+key;
  if (battle || player.dead || !player.medicineRecipes.includes(key) || !GOODS[id] || genuineCount('apothecaryHerbs')<2) return;
  const remaining={...player.inventory,apothecaryHerbs:player.inventory.apothecaryHerbs-2};
  if (!canAddGood(id,remaining)) return notify('가방에 공간이 필요합니다.');
  addGood('apothecaryHerbs',-2);
  addGood(id);
  render();
}
function canRomance(id) {
  if(age()<18)return false;
  const gender=NAMED[id]?.gender, own=player.appearance?.gender;
  const orientation=player.orientation;
  if (!gender || !own || !ORIENTATIONS[orientation] || orientation==='none' || namedDead(id) || affinity(id)<NAMED_AFFINITY.romance) return false;
  if (id==='lily' && (!Number.isFinite(player.lily.metAt) || lilyAge()<18)) return false;
  return orientation==='both' || (orientation==='same' ? own===gender : own!==gender);
}
function renderRomance(root,id,available=()=>sceneCompanion()===id,refresh=render) {
  if (!id || namedDead(id)) return;
  if (player.namedState[id]?.romance) {
    root.append(paragraph(NAMED[id].name+" / 연인"));
    return;
  }
  if (available() && canRomance(id)) root.append(button(NAMED[id].name+'에게 마음을 전하기',()=>{
    if (!battle && available() && canRomance(id)) {
      namedRecord(id).romance=true;
      recordJourney(NAMED[id].name+'과 연인이 되었습니다.');
      refresh();
    }
  }));
}


function bodyRecoveryBlocked(actor) {
  return !!(actor?.player && player.drugDoses.necrogen)||!!actor?.statuses?.some(s=>s.id==="magicHealBlock"||s.id==="magicIsolation");
}
function drugAPGain(actor,gain) {
  if (actor.player && addicted('overdron') && !drugActive(actor,'overdron')) return 10;
  return gain*(1+2*drugPotency(actor,'meth'));
}
function addSensitronPain(actor,part) {
  if (isImmune(actor,'pain') || hasFlag(actor,'painImmune')) return;
  const existing=actor.statuses.find(s=>s.id==='pain' && s.part===part);
  if (existing) existing.stacks++;
  else actor.statuses.push({id:'pain',part,stacks:1,turns:3,addedRound:battle.round});
}

function drugToleranceOwner(actor){return actor?.player||actor===player||!actor?player:actor;}
function recordDrugDose(actor,key){
 const owner=drugToleranceOwner(actor),day=timeInfo().day,map=owner.drugTolerance||={};
 const record=map[key]||={day,count:0,potency:1};if(record.day!==day){record.day=day;record.count=0;}
 record.count++;const config=CONTENT_DATA.settings.environment,limit=GOODS['drug_'+key]?.dailyToleranceLimit??config.defaultDailyDrugLimit;
 if(record.count>limit)record.potency=Math.max(config.minimumDrugPotency,record.potency-config.toleranceLossPerExcessDose);
 return record.potency;
}
function drugPotency(actor,key){return drugActive(actor,key)?drugToleranceOwner(actor).drugTolerance?.[key]?.potency??1:0;}
function drugBenefitActive(actor,key){const potency=drugPotency(actor,key),r=drugToleranceOwner(actor).drugTolerance?.[key];return potency>=1||potency>0&&environmentHash([player.runId||'',actor?.id||'hero',key,r?.day,r?.count].join('|'))<potency;}
