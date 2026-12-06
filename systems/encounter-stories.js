"use strict";

function spendMinutes(minutes) {
  if (!Number.isSafeInteger(minutes) || minutes<0 || devFlag('freezeTime')) return;
  const total=player.clockMinutes+minutes;
  player.clockMinutes=total%60;
  spendTime(Math.floor(total/60));
}
function refreshMaruStock() {
  if (currentEvent!=='maruTrading' || encounterShop?.id!=='peddler' || encounterShop.refused || player.dead || battle || pendingLoot.length) return;
  spendMinutes(5);
  if (player.dead || forceSleep()) {render();return;}
  encounterShop=makeEncounterShop('peddler');
  render();
}
function storyEventAllowed(event) {
  if (event===EVENTS.lostChild) return !player.childEscort && player.childResolved!==true && !travelAtSea() && !player.tower?.inside;
  if (event===EVENTS.rescueAdventurer) return !player.adventurerRescue && !travelAtSea() && !player.tower?.inside &&
    rescueEnemyPool().length>0;
  if (event===EVENTS.maruTrading) return !travelAtSea();
  return true;
}
function acceptLostChild() {
  if (currentEvent!=='lostChild' || player.childEscort || player.allies.length>=MAX_COMPANIONS || player.dead || battle) return;
  player.allies.push('lostChild');
  player.positions[player.allies.length]='back';
  player.childEscort={started:player.eventCount,due:player.eventCount+10,dead:false,ribbon:false};
  appendEventStory('response','아이는 당신의 외투 자락을 붙듭니다. 부모를 찾을 때까지 함께 걷습니다.');
  arrive('camp',{keepChanges:true});render();
}
function syncLostChild(actors=null) {
  const child=player.childEscort;
  if (!child || child.dead) return;
  const index=player.allies.indexOf('lostChild');
  const actor=index<0?null:actors?.find(a=>a.id==='ally-'+index) || companionActor(index);
  if (index>=0 && actor?.current.hp>0 && !actor.body?.fatal) return;
  if (index<0) { player.childEscort=null;return; }
  child.dead=true;child.due=player.eventCount+10;
  if (!battle) return;
  log('보호하던 아이가 쓰러졌습니다.');
}
function discoverChildParents() {
  const child=player.childEscort;
  if (!child) return false;
  syncLostChild();
  if(!player.childEscort)return false;
  if (child.dead && !child.ribbon && !child.ribbonDeclined && currentEvent!=='childAftermath') {
    arrive('childAftermath',{keepLocation:true});render();return true;
  }
  if (player.eventCount<child.due || currentEvent==='childParents') return false;
  EVENTS.childParents.text=child.dead
   ? '길 저편에서 아이를 부르던 부모가 당신 앞에 멈췄다. 시선이 당신 뒤의 빈 길을 찾았다. 아직 대답하지 못한 물음이 두 사람 사이에 남았다.'
   : '부모가 부른 이름에 아이의 움직임이 멎었다. 서로를 알아보는 눈길이 길을 가로질렀다. 부모는 아이에게 다가오며 당신을 함께 바라보았다.';
  if (!arrive('childParents',{keepLocation:true})) return false;
  appendEventStory('response',child.dead?(child.ribbon?'부모의 시선이 당신이 가져온 머리끈에 멎었다.':'부모는 아이가 어디 있는지 다시 물었다.'):'아이가 부모에게로 나서려다 당신 곁에서 잠깐 멈췄다.');
  render();return true;
}
function takeChildRibbon(take=true) {
  const child=player.childEscort;
  if (!child?.dead || currentEvent!=='childAftermath') return;
  if (take && !child.ribbon) {withItemSource('event',()=>addImportant('childHairRibbon'));child.ribbon=true;}
  if (!take) child.ribbonDeclined=true;
  arrive('camp',{keepChanges:true});render();
}
function finishChildEscort(extort=false) {
  const child=player.childEscort;
  if (!child || currentEvent!=='childParents' || battle || player.dead) return;
  const alive=!child.dead;
  if (extort && !alive) return;
  const index=player.allies.indexOf('lostChild');
  if(index>=0){
    const actor=companionActor(index);
    withItemSource('event',()=>{for(const id of [...actor.equipped,...bagItems(actor.inventory)])fieldReward(id);});
    removeEscortedChild(index);
  }
  if (child.ribbon) withItemSource('event',()=>addImportant('childHairRibbon',-1));
  const reward=extort?500:alive?100:child.ribbon?20:0;
  player.gold+=reward;
  changeFame(extort?-45:alive?12:child.ribbon?3:0);
  player.stats.up=Math.max(0,player.stats.up+(extort?35:alive?-3:0));
  player.childEscort=null;player.childResolved=true;
  EVENTS.childReunion.text=extort
   ? '부모가 돈을 내놓는 동안 아이가 곁에 서 있었다. 주머니를 쥔 손가락이 풀리지 않아 동전이 두 번에 걸쳐 떨어졌다. 값을 확인한 뒤에야 가족이 서로에게 다가섰다.'
   : alive?'아이가 부모 곁으로 돌아갔다. 머리와 어깨를 살피던 손이 아이를 끌어안았다. 고맙다는 말은 숨을 고른 뒤에야 당신에게 닿았다.'
   : '아이의 죽음을 들은 부모가 말을 멈췄다. 다시 이름을 부르려던 입술이 다물렸다. 당신이 돌아온 길에서 더 기다릴 소식은 남아 있지 않았다.';
  arrive('childReunion',{keepLocation:true,keepChanges:true});
  appendEventStory('response',extort?'부모는 당신에게 더 말을 붙이지 않았다.':alive?"부모가 고개를 숙였다. \"찾아주셔서 고맙습니다.\"":'부모가 마지막으로 아이를 본 장소를 물었다.');
  if(reward)appendEventStory('response','사례금 '+reward+'동화');
  recordJourney(extort?'아이를 돌려주는 대가로 돈을 빼앗음':alive?'길 잃은 아이를 가족에게 인도함':'보호하던 아이의 사망 소식을 가족에게 전함');
  render();
}
function rescueEnemyPool() {
  const cap=combatPower()*1.05;
  return Object.keys(CONTENT_DATA.tables.enemies).filter(id=>{
    const enemy=ENEMIES[id];
    return enemy.points>0 && enemy.attacksHumans!==false && !enemy.race && !enemy.namedId && encounterEnemyPower(id)<=cap && !enemy.towerPattern && !enemy.mirrorHero;
  });
}
function startAdventurerRescue() {
  if (currentEvent!=='rescueAdventurer' || player.adventurerRescue || battle || player.dead) return;
  const enemies=rescueEnemyPool();if(!enemies.length)return;
  const template=copy(SOCIAL_NPCS.adventurer5);
  template.name=pick(ARENA_NAMES)+" / 모험가";
  template.inventory={smallHealingPotion:1,travelBread:1};
  template.reward=null;
  const stats=template.stats;
  const target=Math.max(60,Math.min(600,combatPower()*.7));
  const scale=target/Math.max(1,combatPower(stats));
  for(const key of Object.keys(stats))if(key!=='up')stats[key]=Math.max(key==='magicPower'?0:1,Math.round(stats[key]*scale));
  player.adventurerRescue={phase:'fight',enemy:pick(enemies),template,body:null,reward:60+Math.floor(Math.random()*61),reportRegion:null};
  player.travel=null;
  arrive('rescueAdventurerFight',{keepLocation:true});
  startBattle(player.adventurerRescue.enemy,{adventurerRescue:true});
  render();
}
function addRescueGuest(options) {
  if (!options.adventurerRescue || !player.adventurerRescue) return;
  const actor=makeActor(player.adventurerRescue.template,'ally','rescue');
  actor.id='rescue-guest';actor.autoRescue=true;
  for(const part of Object.values(actor.body.parts)) part.hp=Math.max(1,Math.floor(part.max*.45));
  battle.adventurerRescue=true;
  battle.actors.push(actor);
}
function rescueGuestTurn(actor) {
  const target=living('enemy')[0];
  if ((!actor.autoRescue&&!actor.autoBattleAlly) || !target) return;
  const skill=activeSkills(actor,'art').find(id=>ARTS[id].action==='attack'&&usable(actor,'art',id)) || 'basic';
  const part=target.body.parts.torso?.hp>0?'torso':Object.keys(target.body.parts).find(id=>target.body.parts[id].hp>0);
  if (!part || !usable(actor,'art',skill) || doAction(actor,target,'art',skill,part)===false) actor.ap=Math.max(0,actor.ap-100);
}
function finishRescueCombat(encounter,won) {
  if (!encounter.adventurerRescue) return false;
  const rescue=player.adventurerRescue;
  if (!rescue) return false;
  const guest=encounter.actors.find(a=>a.autoRescue);
  rescue.body=guest?packCompanion(guest):null;
  rescue.alive=!!(guest?.current.hp>0&&!guest.body.fatal);
  rescue.phase=won?'aftermath':'escaped';
  if (!won) {player.adventurerRescue=null;return false;}
  // 승리 전리품을 고른 뒤에도 후속 선택지로 복귀합니다.
  player.battleAftermath=null;
  EVENTS.rescueAdventurerAfter.text=rescue.alive
   ? '적의 움직임이 멎자 모험가가 몸을 받치던 무기를 낮췄다. 가쁘던 숨이 조금씩 고르게 돌아왔다. 살아남았다는 사실을 확인한 뒤에야 그가 당신을 보았다.'
   : '먼지가 가라앉은 자리에서 적과 모험가의 움직임이 함께 멎었다. 당신이 도우러 들어왔던 자리에 쓰러진 몸이 남았다. 이긴 뒤에 돌려줄 대답은 없었다.';
  arrive('rescueAdventurerAfter',{keepLocation:true,keepChanges:true});
  pendingLoot.push(...encounter.dropLoot);
  lootOrigin='field';
  if(rescue.alive)appendEventStory('response',rescue.template.name+" 쪽에서 목소리가 들렸다. \"길드까지 같이 가 주십시오. 보수는 나눕시다.\"");
  else appendEventStory('response','모험가는 끝내 일어나지 못했다. 주인을 잃은 장비가 시신 가까이에 남아 있었다.');
  return true;
}
function departRescueGuild(report) {
  const rescue=player.adventurerRescue;
  if(currentEvent!=='rescueAdventurerAfter'||!rescue||pendingLoot.length||battle||player.dead)return;
  if(!rescue.alive && !report){
    withItemSource('event',()=>offerLoot([...rescue.body?.equipped||[],...bagItems(rescue.body?.inventory||{})]));
    player.stats.up+=7;changeFame(-5);
    player.adventurerRescue=null;
    if(pendingLoot.length){player.battleAftermath=null;currentEvent='loot';lootOrigin='companion';}
    else arrive('camp',{keepChanges:true});
    render();return;
  }
  rescue.phase='guild';
  if(!rescue.alive&&!player.importantItems.rescuedAdventurerCard)withItemSource('event',()=>addImportant('rescuedAdventurerCard'));
  const guild=Object.keys(REGIONS).filter(id=>regionKnown(id)&&resolveAreaId(id,'guild')&&journeyRoute(player.region,id)?.every(edge=>edge.mode==='land'))
    .sort((a,b)=>regionDistance(player.region,a)-regionDistance(player.region,b))[0];
  if(!guild){rescue.phase='aftermath';appendEventStory('response','알려진 육로에 길드가 없습니다. 항로를 통해 길드가 있는 지역으로 향할 수 있습니다.');render();return;}
  rescue.reportRegion=guild;
  setDestination(guild,'guild');
}
function resolveRescueGuild() {
  const rescue=player.adventurerRescue;
  if(!rescue || rescue.phase!=='guild')return;
  if(rescue.alive){
    const reward=Math.floor(rescue.reward/2);player.gold+=reward;changeFame(5);
    appendEventStory('response',rescue.template.name+'가 의뢰 보수 '+rescue.reward+'동화 중 절반인 '+reward+"동화를 건넵니다. \"덕분에 돌아왔습니다.\"");
  }else{
    if(player.importantItems.rescuedAdventurerCard)addImportant('rescuedAdventurerCard',-1);
    player.stats.up=Math.max(0,player.stats.up-3);changeFame(3);
    appendEventStory('response','시신을 묻은 위치와 마지막 전투를 전합니다. 접수원이 등록증 위에 사망 표시를 남깁니다.');
  }
  player.adventurerRescue=null;
}
function renderEncounterStories(root) {
  if(currentEvent==='maruTrading'){
    root.append(button("다른 곳을 둘러보기 / 5분",refreshMaruStock),button('상회를 떠나기',()=>{arrive('camp');render();}),button('습격하기',attackEncounter));return true;
  }
  if(currentEvent==='lostChild'){
    root.append(button('잠시 보호하며 부모를 찾아주기',acceptLostChild,player.allies.length>=MAX_COMPANIONS),button('그냥 지나가기',()=>{arrive('camp');render();}));return true;
  }
  if(currentEvent==='childAftermath'){
    root.append(button('머리끈 줍기',()=>takeChildRibbon(true)),button('그대로 떠나기',()=>takeChildRibbon(false)));return true;
  }
  if(currentEvent==='childParents'){
    const child=player.childEscort;
    if(!child){root.append(button('길을 나서기',()=>{arrive('camp');render();}));return true;}
    root.append(button(child.dead?'죽음을 전하고 머리끈 건네기':'아이를 부모에게 돌려보내기',()=>finishChildEscort()));
    if(!child.dead)root.append(button('아이를 붙잡고 돈을 요구하기',()=>finishChildEscort(true)));return true;
  }
  if(['childReunion','rescueAdventurerGuild'].includes(currentEvent)){
    root.append(button('길을 나서기',()=>{arrive('camp');render();}));return true;
  }
  if(currentEvent==='rescueAdventurer'){
    root.append(button('모험가 돕기',startAdventurerRescue),button('그냥 지나가기',()=>{arrive('camp');render();}));return true;
  }
  if(currentEvent==='rescueAdventurerAfter'){
    const rescue=player.adventurerRescue;if(!rescue)return false;
    root.append(button(rescue.alive?'함께 길드로 향하기':'시신을 묻고 등록증을 챙겨 길드에 사망 신고하기',()=>departRescueGuild(true)));
    if(!rescue.alive)root.append(button('모험가의 장비와 물품을 챙겨 떠나기',()=>departRescueGuild(false)));
    return true;
  }
  return false;
}

function removeEscortedChild(index) {
  player.allies.splice(index,1);
  player.positions.splice(index+1,1);
  const saved={};
  for(const [key,value]of Object.entries(player.allyData||{})){
    const i=Number(key);if(i!==index)saved[i>index?i-1:i]=value;
  }
  player.allyData=saved;
}
function validateStoryState(owner) {
  const integer=n=>Number.isSafeInteger(n)&&n>=0;
  if(owner.clockMinutes!==undefined&&(!integer(owner.clockMinutes)||owner.clockMinutes>=60))throw Error('시각의 분');
  const child=owner.childEscort;
  if(child && (!integer(child.started)||!integer(child.due)||typeof child.dead!=='boolean'||typeof child.ribbon!=='boolean'))throw Error('아이 보호 기록');
  const rescue=owner.adventurerRescue;
  if(rescue && (!['fight','aftermath','guild','escaped'].includes(rescue.phase)||!ENEMIES[rescue.enemy]||
    !rescue.template?.stats||!Number.isFinite(rescue.reward)||rescue.reportRegion!==null&&!REGIONS[rescue.reportRegion]))throw Error('모험가 구조 기록');
}
