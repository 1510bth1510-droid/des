'use strict';
// Birth time is part of identity: shops, pantries, loot and save files cannot reset egg age.
function goldenEggId(born=player.elapsedHours){return 'goldEgg|'+Math.floor(born);}
function goldenEggBorn(id){const m=/^goldEgg\|(-?\d+)$/.exec(String(id));return m?Number(m[1]):null;}
function goldenEggStage(id){
 const born=goldenEggBorn(id);if(born===null||born>player.elapsedHours)return null;
 const age=player.elapsedHours-born,rule=CONTENT_DATA.settings.evolution.goldenEgg;
 if(age>=rule.spentAfterHours||(player.evolutionEggDamage?.[id]||0)>=6)return 'spent';
 return age>=rule.goldAfterHours?'gold':'fresh';
}
function goldenEggGood(id){
 const stage=goldenEggStage(id);if(!stage)return;
 const key={fresh:'goldenSunfishEggFresh',gold:'goldenSunfishEggGold',spent:'goldenSunfishEggSpent'}[stage];
 const base=CONTENT_DATA.tables.goods[key];
 return {...base,eggBorn:goldenEggBorn(id),eggStage:stage,description:base.description+" / 산란 후 "+Math.floor((player.elapsedHours-goldenEggBorn(id))/24)+'일',...(stage==='spent'?{category:'폐기물',foodTags:[],calories:0,effects:{}}:{})};
}
function tickEvolutionEggs(){
 const ids=new Set([...Object.keys(player.inventory||{}),...pendingLoot,...(encounterShop?.stock||[]),...Object.values(player.chef?.sites||{}).flatMap(s=>Object.keys(s.pantry||{}))].filter(id=>goldenEggBorn(id)!==null));
 if(!ids.size)return;
 const weather=weatherAt();if(weather.temperature>-2&&weather.temperature<38)return;
 player.evolutionEggDamage||={};for(const id of ids)player.evolutionEggDamage[id]=(player.evolutionEggDamage[id]||0)+1;
}
function evolutionObservationAllowed(event){
 if(!event?.evolutionField)return true;
 return !travelAtSea()&&!player.mine&&(player.location==='gate'||!!player.travel);
}
function evolutionSpecimenPool(){
 return Object.entries(CONTENT_DATA.settings.meat.creatures).filter(([id])=>CONTENT_DATA.settings.evolution.profiles[id]?.materialIds?.length&&(CONTENT_DATA.settings.meat.species[id]?.regions||[]).includes(player.region)).map(([id])=>id);
}
function renderEvolutionEvent(root){
 if(currentEvent!=='evolution_specimens')return false;
 const pool=evolutionSpecimenPool();
 if(!pool.includes(player.evolutionSpecimen))player.evolutionSpecimen=pool.length?pick(pool):null;
 const source=player.evolutionSpecimen,profile=CONTENT_DATA.settings.evolution.profiles[source];
 if(profile){
  root.append(paragraph(profile.name+" / "+profile.description),button('원물 한 개를 받는다',()=>{
   if(battle||player.dead||currentEvent!=='evolution_specimens')return;
   const id='bioSpecimen_'+source;
   if(!canAddGood(id))return notify('가방 공간이 부족합니다.');
   fieldReward(id);player.evolutionSpecimen=null;appendEventStory('response','손질 전의 원물을 받아 챙겼다.');currentEvent='evolution_specimenTaken';render();
  }));
 }else root.append(paragraph('지금은 남은 원물이 없었다.'));
 root.append(button('떠난다',()=>{arrive('camp');render();}));return true;
}
function prepareEvolutionSpecimen(id){
 const source=GOODS[id]?.biologicalSpecimen,r=CONTENT_DATA.settings.evolution.profiles[source];
 if(!r||!genuineCount(id)||battle||player.dead)return false;
 const products=['meat|'+source,...r.materialIds],bag={...player.inventory};bag[id]--;if(!bag[id])delete bag[id];
 for(const item of products)bag[item]=(bag[item]||0)+1;
 if(inventoryCount(bag)>limits().inventory)return notify('손질한 물품을 담을 공간이 부족합니다.');
 addGood(id,-1);withItemSource('event',()=>products.forEach(item=>addGood(item)));spendTime(1,2);render();return true;
}
// Extra senses improve close-range tracking only; none grant global blindness immunity.
function evolutionTrackingBonus(actor,target,skill){
 if(skill.attackRange==='ranged')return 0;
 const senses=ENEMIES[actor.templateId]?.sensoryAdaptations||[];
 if(senses.some(x=>['vibration','echolocation'].includes(x)))return .03;
 if(senses.includes('infrared')&&!raceHasAncestor(actorRaceInfo(target).id,'undead')&&actorRaceInfo(target).id!=='automaton')return .03;
 return 0;
}

// Body drawings and hit regions follow the new body, not a humanoid template.
BODY_PLANS.longlegBrowser={weights:{head:8,neck:10,torso:30,frontLeftLeg:6,frontRightLeg:6,hindLeftLeg:18,hindRightLeg:18,tail:4},vital:['head','neck','torso'],drawing:{head:[[16,5,5,5]],neck:[[13,8,4,5]],torso:[[4,8,11,8]],frontLeftLeg:[[13,16,1.5,26]],frontRightLeg:[[10,16,1.2,23]],hindLeftLeg:[[3,16,4,26]],hindRightLeg:[[7,16,3,23]],tail:[[0,10,2,18]]}};
BODY_PLANS.seaweedJelly={weights:{torso:60,...Object.fromEntries(Array.from({length:10},(_,i)=>['tentacle'+(i+1),4]))},vital:['torso'],drawing:{torso:[[3,32,15,8]],...Object.fromEntries(Array.from({length:10},(_,i)=>['tentacle'+(i+1),[[1+i*2,3+(i%3)*2,1.4,30-(i%3)*2]]]))}};

function evolutionJournalKnownIds(){
 const profiles=CONTENT_DATA.settings.evolution.profiles,known=new Set(Object.keys(player.journal.enemies).filter(id=>profiles[id]));
 for(const id of Object.keys(player.journal.items)){
  const item=GOODS[id],source=item?.biologicalSpecimen||item?.biologicalMaterial?.sourceId||(id.startsWith('meat|')?id.split('|')[1]:null);
  if(profiles[source])known.add(source);
 }
 return [...known];
}
function renderEvolutionBestiary(root){
 const section=title=>{const box=document.createElement('details'),summary=document.createElement('summary');box.className='item-card';summary.textContent=title;box.append(summary);root.append(box);return box;};
 const races=section('종족');
 for(const [id,r] of Object.entries(RACES)){
  const card=document.createElement('details'),summary=document.createElement('summary');summary.textContent=r.name;card.className='item-card';
  card.append(summary,paragraph('기본 수명 / '+r.life+'년'));
  if(r.description)card.append(paragraph(r.description));
  races.append(card);
 }
 races.append(paragraph('개인의 수명은 혼혈과 특성에 따라 달라질 수 있습니다.'));
 const creatures=section('생물과 조우 기록'),profiles=CONTENT_DATA.settings.evolution.profiles;
 const encounters=player.journal.enemies;
 const ids=[...new Set([...evolutionJournalKnownIds(),...Object.keys(encounters).filter(id=>!id.startsWith('named:'))])];
 const name=id=>ENEMIES[id]?.name||profiles[id]?.name||encounters[id]?.name||id;
 ids.sort((a,b)=>name(a).localeCompare(name(b),'ko'));
 for(const id of ids){
  const r=profiles[id],entry=encounters[id],enemy=id!=='socialEncounter'?ENEMIES[id]:null;
  const card=document.createElement('details'),summary=document.createElement('summary');card.className='item-card';summary.textContent=name(id);card.append(summary);
  if(r){const x=r.discovery;card.append(paragraph('인공어 이름 / '+r.conlangName),paragraph('표기 / '+x.script),paragraph('발음 / /'+x.ipa+'/'),paragraph('최초 기록지 / '+x.place),paragraph(r.description));}
  if(entry){
   card.append(paragraph(entry.day+'일째 / '+(REGIONS[entry.region]?.name||'')+'에서 처음 기록'));
   if(entry.detail)card.append(paragraph(entry.detail));
   const description=enemy?.description||entry.description;if(description&&description!==r?.description)card.append(paragraph(description));
  }
  if(id==='phoenix'){
   const holder=document.createElement('div');holder.className='journal-portrait-frame';
   const portrait=document.createElement('img');portrait.src='assets/phoenix/portrait.png';portrait.alt='피닉스';portrait.className='phoenix-portrait';
   const frame=document.createElement('img');frame.src='assets/phoenix/frame.png';frame.alt='';frame.className='journal-portrait-border';holder.append(portrait,frame);card.append(holder);
  }
  creatures.append(card);
 }
 if(!ids.length)creatures.append(paragraph('아직 기록이 없습니다.'));
}
const EVOLUTION_COMMON_LABELS=Object.fromEntries(Object.values(CONTENT_DATA.settings.evolution.profiles).map(r=>[r.conlangName,r.name]));
const EVOLUTION_OLD_LABEL_PATTERN=new RegExp(Object.keys(EVOLUTION_COMMON_LABELS).sort((a,b)=>b.length-a.length).map(s=>s.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')).join('|'),'g');
function refreshCreatureJournalNames(){
 const profiles=CONTENT_DATA.settings.evolution.profiles;
 const normalize=value=>String(value||'').replace(EVOLUTION_OLD_LABEL_PATTERN,name=>EVOLUTION_COMMON_LABELS[name]);
 for(const entry of player.journal.records)entry.text=normalize(entry.text);
 for(const entry of player.eventStory?.entries||[])entry.text=normalize(entry.text);
 if(battle){battle.notice=normalize(battle.notice);battle.log=(battle.log||[]).map(normalize);}
 for(const category of ['items','enemies'])for(const[id,entry]of Object.entries(player.journal[category])){
  const current=category==='enemies'?ENEMIES[id]:GOODS[id]||IMPORTANT_GOODS[id];
  entry.name=current?.name||normalize(entry.name);entry.description=current?.description||normalize(entry.description);
 }
 for(const id of new Set([...Object.keys(player.inventory),...player.equipped,...pendingLoot])){const item=GOODS[id];if(item){item.name=normalize(item.name);item.description=normalize(item.description);}}
 for(const actor of battle?.actors||[]){if(profiles[actor.templateId])actor.name=profiles[actor.templateId].name;if(actor.harvestSource)actor.harvestSource.name=normalize(actor.harvestSource.name);}
 for(const[id,material]of Object.entries(player.harvestMaterials||{})){
  material.source.name=normalize(material.source.name);
  if(GOODS[id]){GOODS[id].name=normalize(GOODS[id].name);GOODS[id].description=normalize(GOODS[id].description);}
 }
}
