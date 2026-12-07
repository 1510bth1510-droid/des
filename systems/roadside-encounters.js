'use strict';

function roadsideCropPool(region=player.region,hours=player.elapsedHours){
 const season=climateSeason(region,hours).name;
 return Object.entries(CONTENT_DATA.settings.roadsideCrops||{}).filter(([id,seasons])=>{
  const item=GOODS[id],production=item?.production,supply=item?.regionalSupply;
  const regions=[production?.primary,production?.secondary,...(supply?.primary||[]),...(supply?.secondary||[])];
  return production?.method==='재배 중심'&&regions.includes(region)&&seasons.includes(season);
 }).map(([id])=>id);
}
function roadsideEncounterAllowed(event){
 if(event===EVENTS.injuredTraveler)return regionalFieldAvailable();
 if(event===EVENTS.roadsideField)return regionalFieldAvailable()&&roadsideCropPool().length>0;
 return true;
}
function startRoadsideEncounter(id){
 if(id==='injuredTraveler')player.roadPerson={kind:'traveler',race:rollResidentRace(currentRegion())};
 if(id==='roadsideField'){
  const crops=roadsideCropPool();player.newLife.roadsideField=null;
  if(!crops.length){appendEventStory('response','고랑에는 아직 수확할 작물이 없었다.');return;}
  const item=pick(crops),season=climateSeason(player.region).name;
  player.newLife.roadsideField={item,region:player.region,season,amount:1+Math.floor(Math.random()*3)};
  appendEventStory('response',currentRegion().name+'의 '+season+'. 밭에는 '+GOODS[item].name+'이(가) 여물어 있었다.');
 }
}
function travelerTreatment(){
 if(doctorInParty())return {kind:'doctor',label:'동료 의사에게 치료를 맡긴다'};
 if(genuineCount('medicalCloth'))return {kind:'item',id:'medicalCloth',label:'의료용 천 1개로 치료한다'};
 const magic=player.knownMagic.find(id=>MAGIC[id]?.action==='heal'&&player.current.mp>=MAGIC[id].cost&&hasElementTalent(heroBody(),MAGIC[id].element));
 if(magic)return {kind:'magic',id:magic,label:MAGIC[magic].name+'으로 치료한다 / 마나 '+MAGIC[magic].cost};
 const potion=Object.keys(player.inventory).find(id=>genuineCount(id)&&/물약/.test(GOODS[id]?.name||'')&&GOODS[id].effects?.restore?.hp>0);
 return potion?{kind:'item',id:potion,label:GOODS[potion].name+' 1개로 치료한다'}:null;
}
function treatInjuredTraveler(){
 if(currentEvent!=='injuredTraveler'||battle||player.dead)return;
 const method=travelerTreatment();if(!method)return;
 clearItemChanges();
 if(method.kind==='item')addGood(method.id,-1);
 if(method.kind==='magic')player.current.mp-=MAGIC[method.id].cost;
 changeFame(2);spendTime(1,2);if(player.dead)return;
 lifeFinish('상처를 돌보고 피가 멎을 때까지 곁을 지켰다. 여행자는 조심스럽게 다리를 뻗었다. "다음 마을까지는 갈 수 있겠어요. 고맙습니다." 짐을 다시 멘 뒤에야 당신을 붙잡던 손을 놓았다.');
}
function attackInjuredTraveler(){
 if(currentEvent!=='injuredTraveler'||battle||player.dead)return;
 attackEncounter();
 if(battle)for(const actor of battle.actors.filter(a=>a.side==='enemy'))for(const part of Object.values(actor.body.parts))part.hp=Math.min(part.hp,Math.max(1,Math.floor(part.max*.4)));
 render();
}
function stealRoadsideCrop(){
 if(currentEvent!=='roadsideField'||battle||player.dead)return;
 const field=player.newLife.roadsideField;
 if(!field||!GOODS[field.item]||field.region!==player.region)return;
 // Clear before time/reward callbacks: the same field cannot be harvested twice.
 player.newLife.roadsideField=null;clearItemChanges();
 const caught=Math.random()<.25;
 player.stats.up+=2;if(caught){changeFame(-2);gainWorldState('wanted');}
 withItemSource('event',()=>{for(let n=0;n<field.amount;n++)fieldReward(field.item);});
 spendTime(1,3);if(player.dead)return;
 lifeFinish(GOODS[field.item].name+' '+field.amount+'개를 챙겼다. '+(caught?'밭 너머에서 주인이 소리쳤다. 당신의 얼굴을 똑똑히 보았다는 말이 뒤따랐다.':'고랑을 빠져나오며 흙 묻은 손을 옷자락에 닦았다.'));
}
function renderRoadsideEncounter(root){
 if(currentEvent==='injuredTraveler'){
  const method=travelerTreatment();
  root.append(button('습격한다',attackInjuredTraveler),button(method?.label||'치료한다 / 치료 수단이 필요하다',treatInjuredTraveler,!method),button('그냥 지나간다',lifeLeave));return true;
 }
 if(currentEvent==='roadsideField'){
  root.append(button('서리한다',stealRoadsideCrop,!player.newLife.roadsideField),button('그냥 지나간다',lifeLeave));return true;
 }
 return false;
}
function validateRoadsideEncounterState(owner){
 const field=owner.newLife?.roadsideField;
 if(field==null)return;
 if(!GOODS[field.item]||!Object.hasOwn(CONTENT_DATA.settings.roadsideCrops||{},field.item)||!REGIONS[field.region]||typeof field.season!=='string'||!Number.isInteger(field.amount)||field.amount<1||field.amount>3)throw Error('길가의 밭 기록');
}
