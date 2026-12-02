'use strict';
// Hourly energy accounting. Hunger is internal; the existing world status is its visible consequence.
function nutritionState(){return player.nutrition||={hunger:(player.worldStatusStacks?.hunger||0)*CONTENT_DATA.settings.nutrition.mealEnergy,hours:0,intake:0,under:0,over:0,balanced:0,nextPrompt:0,history:[]};}
function syncEnergyHunger(){const n=nutritionState(),cfg=CONTENT_DATA.settings.nutrition,count=Math.min(4,Math.floor(n.hunger/cfg.mealEnergy));if(count){if(!player.states.includes('hunger'))player.states.push('hunger');player.worldStatusStacks.hunger=count;}else clearMealState('hunger');}
function nutritionHour(){const n=nutritionState(),cfg=CONTENT_DATA.settings.nutrition;if(recoveringSanity){n.intake+=cfg.dailyNeed/24;n.hunger=Math.max(0,n.hunger-cfg.dailyNeed/24);}else n.hunger=Math.min(cfg.dailyNeed*4,n.hunger+cfg.dailyNeed/24);n.hours++;
 if(n.hours%24===0){const ratio=n.intake/cfg.dailyNeed;n.history.push(Math.round(n.intake));if(n.history.length>7)n.history.shift();n.under=ratio<cfg.lowRatio?n.under+1:0;n.over=ratio>cfg.highRatio?n.over+1:0;n.balanced=ratio>=cfg.lowRatio&&ratio<=cfg.highRatio?n.balanced+1:0;n.intake=0;
  const remove=id=>player.traits=player.traits.filter(t=>t!==id);
  if(n.under>=cfg.traitDays){remove('nutritionObese');if(!traitOn('nutritionThin')){player.traits.push('nutritionThin');worldNotes.push('열량 부족이 이어져 마름 상태가 되었습니다.');}}
  if(n.over>=cfg.traitDays){remove('nutritionThin');if(!traitOn('nutritionObese')){player.traits.push('nutritionObese');worldNotes.push('열량 과잉이 이어져 비만 상태가 되었습니다.');}}
  if(n.balanced>=cfg.recoveryDays){remove('nutritionThin');remove('nutritionObese');}
 }syncEnergyHunger();}
function consumeEnergy(value){const kcal=Math.max(0,Number(value)||0),n=nutritionState();n.intake+=kcal;n.hunger=Math.max(0,n.hunger-kcal);syncEnergyHunger();return kcal;}
function consumeFoodEnergy(id){return consumeEnergy(GOODS[id]?.calories);}
function applyNutritionStats(s){if(traitOn('nutritionThin'))s.def*=.85;if(traitOn('nutritionObese')){s.agi*=.85;s.sp*=.8;s.cha*=.85;}return s;}
function lifespanForDraft(d=draft){return raceInfo(d).life*(d.traits?.includes('longevity')?1.5:1);}
function migrateNewNeeds(){
 nutritionState();languageState();
 if(!player.lifespanRules){if(traitOn('ageless')&&!traitOn('longevity'))player.traits.push('longevity');if(traitOn('longevity'))player.lifespan*=1.5;player.lifespanRules=1;}
}
function localLanguage(region=player.region){return CONTENT_DATA.settings.languages.byContinent[REGIONS[region]?.continent]||'west';}
function languageState(){return player.languages||={native:localLanguage(),read:{west:[],east:[],central:[]}};}
function languageThreshold(){const config=CONTENT_DATA.settings.languages;return traitOn('languageTalent')?(config.talentedBooksRequired??3):(config.booksRequired??5);}
function knowsLanguage(id){const s=languageState();return s.native===id||(s.read[id]?.length||0)>=languageThreshold();}
function speaksLocalLanguage(){return knowsLanguage(localLanguage());}
function recordLanguageReading(id){const book=GOODS[id],lang=book?.bookLanguage;if(!lang)return;const s=languageState(),before=knowsLanguage(lang);s.read[lang]||=[];if(!s.read[lang].includes(id))s.read[lang].push(id);if(!before&&knowsLanguage(lang))notify(CONTENT_DATA.settings.languages.names[lang]+'를 사용할 수 있게 되었습니다.');}
function studyForeignBook(id){
 const g=GOODS[id];if(!g?.bookLanguage||!id.startsWith('language_')||knowsLanguage(g.bookLanguage))return false;
 if(!genuineCount(id)||player.dead)return true;if(battle){notify('알아보지 못하는 언어의 책은 전투 중 해독할 수 없습니다.');return true;}
 const s=languageState();if(s.read[g.bookLanguage]?.includes(id)){notify('이미 언어 공부에 사용한 책입니다. 다른 제목의 책이 필요합니다.');return true;}
 addGood(id,-1);recordLanguageReading(id);spendTime(.5);render();notify(g.name+'을 해독하며 읽었습니다. '+CONTENT_DATA.settings.languages.names[g.bookLanguage]+' '+s.read[g.bookLanguage].length+'/'+languageThreshold()+'권');return true;
}
function isNarrativeNavigation(text){return /^(계속$|돌아|닫기|.*떠나|.*나오기|.*돌아가기|.*이동하기|길.*나서|목적지|전투 시작|기습에 대응|.*지나가기|.*석방|복도를 계속|.*탈옥)/.test(String(text));}
function spokenAction(text){return /대화|설득|흥정|중재|질문|묻기|물어|이야기|설명.*듣|교사|수업.*받|신청|진술|강의|언어/.test(String(text));}
function wealthChoice(c,seen=new Set(),depth=0){if(!c)return false;const e=c.effects||{};if(e.gold>0||Object.values(e.goods||{}).some(n=>n>0)||Object.values(e.important||{}).some(n=>n>0)||e.foundGoods?.length||c.betStart||c.betSettle)return true;if(c.outcomes?.some(o=>wealthChoice(o,seen,depth)))return true;
 if(c.nextEvent&&depth<3&&!seen.has(c.nextEvent)){const next=EVENTS[c.nextEvent];if(!next)return false;seen.add(c.nextEvent);if(next.enemy||next.enemies?.length||next.enemyGroups?.length||next.shop)return true;return (next.choices||[]).some(v=>wealthChoice(v,new Set(seen),depth+1));}return false;}
function narrativeChoiceBlocked(c){if(c?.forcedProgress)return false;return traitOn('greed')&&!wealthChoice(c)||traitOn('anosmia')&&/냄새.*맡|향을 맡|후각/.test(c.text||'')||!speaksLocalLanguage()&&(c.conditions?.localLanguage||spokenAction(c.text||''));}
function dynamicChoiceBlocked(text){if(!renderingNarrativeChoices)return false;if(traitOn('anosmia')&&/냄새.*맡|향을 맡|후각/.test(text))return true;if(!speaksLocalLanguage()&&spokenAction(text))return true;return traitOn('greed')&&!isNarrativeNavigation(text)&&!/받|팔|구매|사기|훔|빼앗|습격|습득|포상|일감|품삯|배팅|판돈|전리품|의뢰|장부.*일|거래|상점|가판|돈/.test(text);}
let renderingNarrativeChoices=false;
function addLanguageGreedNotices(root){
 if(battle||player.dead||choiceResult||pendingLoot.length||hasLooseGoods())return;
 if(!speaksLocalLanguage())root.append(paragraph('이곳의 '+CONTENT_DATA.settings.languages.names[localLanguage()]+" 미습득 / 대화 불가."));
 if(traitOn('greed')&&!EVENTS[currentEvent]?.lockWorldActions)root.append(button('품삯을 받을 수 있는 일을 찾아본다',()=>{arrive('greedOpportunity',{keepLocation:true});render();}));
}
function hasPainWitness(){return player.allies.length>0||currentEvent==='prisonEscort'||!!currentRegion()?.settlementType&&!['forest','field','mountain','wilderness'].includes(player.location);}
function publicPleasurePenalty(){player.painReputation||={};if(hasPainWitness()&&player.painReputation.event!==player.eventCount){player.painReputation.event=player.eventCount;changeFame(-1);}}
function biologicalActor(a){const text=[a?.templateId,a?.race,a?.name].join(' ');return !/golem|골렘|automaton|오토마톤|undead|언데드|zombie|좀비|skeleton|스켈레톤|ghost|유령|가고일|석상/i.test(text);}
function recordPainExchange(victim,damage,cause){
 if(!damage||!cause||cause.kind!=='attack'||!battle)return;const attacker=battle.actors.find(a=>actorName(a)===cause.attacker);if(!attacker)return;
 if((victim.player||victim===player)&&traitOn('masochist')&&biologicalActor(attacker)&&!hasFlag(victim,'painImmune')){changeSanity(Math.min(3,Math.max(.5,damage*.1)),'masochism');publicPleasurePenalty();}
 if(attacker.player&&traitOn('sadist')&&biologicalActor(victim)&&!hasFlag(victim,'painImmune')){changeSanity(Math.min(3,Math.max(.5,damage*.1)),'sadism');publicPleasurePenalty();}
}
function tormentPleasure(){if(traitOn('sadist')){changeSanity(3,'sadism');publicPleasurePenalty();}}
