"use strict";

function changeFame(amount) {
  player.fame=clamp(player.fame+amount*(traitOn('famousMind')?1.5:1),-1000,1000);
}
function fieldReward(id) {
 id=meatAcquisitionId(id);
  if (!id) return;
  if (canAddGood(id)) addGood(id);
  else {pendingLoot.push(id);lootOrigin='field';}
}
function randomFieldGood(predicate) {
  return pick(Object.keys(CONTENT_DATA.tables.goods).filter(id=>predicate(GOODS[id]) && regionalStockAllowed(id,'general') && !GOODS[id].uniqueKey));
}
function fieldItem(id) {
  if (!genuineCount(id) || player.dead || !canUseCombatItem()) return;
  if (id==='ecologyDictionary') {
    if (battle || player.ecologyKnowledge) return;
    addGood(id,-1);
    recordLanguageReading(id);player.ecologyKnowledge=true;
    if(currentEvent==='plantEncounter')refreshPlantObservation();
  } else {
    if (!battle) return notify('전투 중에만 사용 가능.');
    const targets=living('enemy').filter(inFrontLine);
    if (!targets.length) return notify('적 전열에 대상이 없습니다.');
    addGood(id,-1);
    for (const enemy of targets) damagePart(enemy,'torso',Math.max(1,25-partDefense(enemy,'torso')));
    finishCombatItemTurn('폭탄 사용');
  }
  render();
}
function fieldChoice(event,index) {
  if (event==='herbWoman' && index===0 && !genuineCount('apothecaryHerbs')) return false;
  if (event==='herbWoman' && index===1 && genuineCount('apothecaryHerbs')) return false;
  return true;
}
function startFieldEvent(id) {
  if (id==='herbReward' && genuineCount('apothecaryHerbs')) {
    addGood('apothecaryHerbs',-1);
    player.gold+=12;
    player.stats.up=Math.max(0,player.stats.up-3);
    changeFame(3);
    fieldReward(pick(['formula_osteon','formula_immunosin']));
  }
  if (id==='herbSearch') {
    const found=player.ecologyKnowledge || traitOn('keenEye') || getStats().wis>=12;
    appendEventStory('response',found?'비탈 아래에서 약초를 찾아 꾸러미로 묶었습니다.':'쓸 수 있는 약초를 찾지 못했습니다.');
    if (found) fieldReward('apothecaryHerbs');
  }
  if (id==='twoMushrooms') player.mushroomPoison=null;
  if (id==='twoMushrooms' && player.ecologyKnowledge) {
    player.mushroomPoison=[Math.random()<.75,Math.random()<.25];
    const names=['붉은 버섯','푸른 버섯'].filter((_,index)=>player.mushroomPoison[index]);
    appendEventStory('response',names.length ? '사전의 삽화와 대조해 보니 '+names.join('과 ')+'에 독이 있습니다.' : '사전의 삽화와 대조해 보니 두 버섯 모두 먹을 수 있습니다.');
  }
  if (id==='antiqueVisit') {
    const options=Object.keys(CONTENT_DATA.tables.goods).filter(id=>antiqueSpecialty(GOODS[id]) && GOODS[id].grade>=3 && !GOODS[id].uniqueKey);
    player.antiqueStock=Array.from({length:3},()=>pick(options));
  }
  if (id==='abandonedMine' && !player.mine) {
    const minerals=areaAt(player.region,'abandonedMine')?.mineMinerals;
    if (minerals) player.mine={region:player.region,position:0,attempts:0,visited:[0],minerals:[...minerals],nodes:['입구',...Array.from({length:5},()=>pick(['수레','가스','갈림길','적','광맥'])),'출구']};
  }
}
function fieldChoiceReward(event,index) {
  if (event==='marketStall' && index===0) fieldReward(randomFieldGood(item=>item.grade===5 && item.kind==='item' && !medicineCategory(item) && item.category!=='밀수품'));
  if (event==='ravagedTent' && index===0) fieldReward(randomFieldGood(item=>item.kind==='item' && item.grade>=3 && /회복 물약/.test(item.name) && item.effects?.restore?.hp));
  if (event==='ravagedTent' && index===1) fieldReward(randomFieldGood(item=>item.kind==='equipment' && item.grade>=3));
}
function pigeonRaid(previousRegion) {
  if (previousRegion===player.region || !['village','portVillage'].includes(currentRegion().settlementType) || Math.random()>=.04) return false;
  return arrive('pigeonRaid',{keepLocation:true});
}
function antiqueSpecialty(item) {
  if (item?.kind!=='equipment') return null;
  return item.category?.startsWith('보석')?'jeweler':item.civilianClothing?'clothier':item.weaponType || item.materialArmor || item.bonuses?.def?'forge':null;
}
function antiqueAtSpecialist(id) {
  const type=antiqueSpecialty(GOODS[player.antiqueItems[id]?.base]);
  return type && (encounterShop?.id===type || type==='clothier' && encounterShop?.id?.startsWith('clothier') || type==='forge' && ['weaponShop','armorShop'].includes(encounterShop?.id));
}
function buyAntique(index) {
  const base=player.antiqueStock[index], item=GOODS[base];
  if (currentEvent!=='antiqueVisit' || !item || player.dead || battle) return;
  const price=Math.max(1,Math.floor(item.price*.4));
  if (player.gold<price || inventoryCount()>=limits().inventory) return;
  const id='antique_'+(++player.antiqueSerial);
  player.antiqueItems[id]={base,price,damaged:null};
  player.antiqueStock.splice(index,1);
  player.gold-=price;
  addGood(id);
  render();
}
function inspectAntique(id) {
  const record=player.antiqueItems[id], ruinedForge=canRepairRuinedForge(id);
  if (!record || !genuineCount(id) || !(antiqueAtSpecialist(id) || ruinedForge) || battle || player.dead || encounterShop?.refused) return;
  if (record.damaged===null) {
    record.damaged=Math.random()<.3;
    if (record.damaged) {render();return;}
  } else if (record.damaged && !ruinedForge) {
    const cost=Math.ceil(GOODS[record.base].price*.1);
    if (player.gold<cost) return;
    player.gold-=cost;
  }
  addGood(id,-1);
  delete player.antiqueItems[id];
  addGood(record.base);
  if (ruinedForge) spendTime(1);
  render();
}
function mineTorch() {
  return genuineCount('weapon_torch') || equippedItems(heroBody()).includes('weapon_torch');
}
function leaveMine() {
  player.mine=null;
  arrive('mineExit',{keepLocation:true});
  render();
}
const MINE_LINKS=[[1],[0,2,3],[1,4],[1,5],[2,5,6],[3,4,6],[4,5]];
function moveMine(index) {
  const mine=player.mine;
  if (pendingLoot.length || !mine || battle || player.dead || !MINE_LINKS[mine.position]?.includes(index) || !mine.nodes[index]) return;
  mine.position=index;
  if (!mineTorch() && !isImmune(heroBody(),'fear') && !hasFlag(heroBody(),'fearImmune')) {
    changeSanity(-2);
    if (player.dead || currentEvent==='sanityReturn') {player.mine=null;render();return;}
  }
  if (!mine.visited.includes(index)) {
    mine.visited.push(index);
    const type=mine.nodes[index];
    if (type==='출구') return leaveMine();
    if (type==='수레') {fieldReward('material_'+pick(mine.minerals));notify('수레에서 광물을 챙겼습니다.');}
    if (type==='가스') {gainWorldState('disease');notify('갱도 안의 가스에 노출됐습니다.');}
    if (type==='갈림길') {if(traitOn('lucky'))notify('우연히 익숙한 표식을 찾아 헤매지 않고 지나갑니다.');else {spendTime(3,18);notify('갈림길에서 한동안 길을 잃었습니다.');}}
    if (type==='적') {
      const enemies=Object.keys(ENEMIES).filter(id=>ENEMIES[id].points>0 && ENEMIES[id].attacksHumans!==false && encounterEnemyPower(id)<=combatPower()*1.05);
      if (enemies.length && arrive('mineBattle',{keepLocation:true})) {
        const id=pick(enemies);
        const huntFirst=id==='adamantiumKillerBeetle' && !mineTorch() ? 'beetleJaw' : null;
        startBattle(id,{huntFirst,notice:huntFirst?'빈 갑각처럼 보이던 아다만티움 킬러 비틀이 어둠 속에서 갑자기 큰턱을 벌립니다.':EVENTS.mineBattle.text});
      }
    }
  }
  render();
}
function mineOre(mineral) {
  const mine=player.mine;
  if (pendingLoot.length || !mine || battle || player.dead || !mine.minerals.includes(mineral) || mine.position===0 ||
      ![...Object.keys(player.inventory).filter(genuineCount),...equippedItems(heroBody())].some(id=>GOODS[id]?.weaponType==='pickaxe')) return;
  mine.attempts++;
  spendTime(1,3);
  if (player.dead) return render();
  const success=Math.random()<.5;
  if (success) fieldReward('material_'+mineral);
  if (mine.attempts>=5 && Math.random()<.3) {
    withThomasChoice(()=>damagePart(player,'torso',8));
    appendMineCollapse();
    return;
  }
  notify(success?'광물을 캐냈습니다.':'광물을 캐지 못했습니다.');
  render();
}
function appendMineCollapse() {
  player.mine=null;
  if (!checkDeath()) {
    arrive('mineExit',{keepLocation:true});
    appendEventStory('response','갱도가 무너졌습니다. 떨어지는 돌을 피해 밖으로 빠져나옵니다.');
  }
  render();
}
function renderFieldEvent(root) {
  if (currentEvent==='antiqueVisit') {
    player.antiqueStock.forEach((id,index)=>{
      const item=GOODS[id];
      const label={forge:'금속 장비',jeweler:'장신구',clothier:'의상'}[antiqueSpecialty(item)];
      const price=Math.max(1,Math.floor(item.price*.4));
      root.append(button(label+" / "+price+'동화',()=>buyAntique(index),player.gold<price));
    });
  }
  if (currentEvent==='abandonedMine' && player.mine) {
    const mine=player.mine;
    root.append(paragraph('갱도 '+(mine.position+1)+" / 채광 시도 "+mine.attempts+'회'));
    mine.nodes.forEach((name,index)=>{
      if (mineTorch() || index===mine.position || MINE_LINKS[mine.position].includes(index)) root.append(button('갱도 '+(index+1)+" / "+(mineTorch() || mine.visited.includes(index)?name:'어두운 통로'),()=>moveMine(index),!MINE_LINKS[mine.position].includes(index)));
    });
    const pickaxe=[...Object.keys(player.inventory).filter(genuineCount),...equippedItems(heroBody())].some(id=>GOODS[id]?.weaponType==='pickaxe');
    if (pickaxe && mine.nodes[mine.position]!=='입구') for (const id of mine.minerals) root.append(button(GOODS['material_'+id].name+' 채광하기',()=>mineOre(id)));
    if (mine.position===0) root.append(button('갱도에서 나오기',leaveMine));
    disableWorldActions();
    return true;
  }
  return false;
}
