"use strict";

const COUNTERFEIT_ID='crudeCounterfeit';
function genuineCount(id) {
  return Math.max(0,(player.inventory[id] || 0)-(encounterShop?.counterfeits?.[id] || 0));
}
function stockForVisit(shop) {
  if (shop.id==='peddler' && currentEvent==='shop_peddler' && !player.fraudsterCaught && Math.random()<.2) {
    shop.counterfeits={};
    if (traitOn('detectLies') && !player.fraudsterKnown) shop.shop='말이 앞뒤가 맞지 않습니다. 당신은 눈앞의 보부상이 사기꾼이라는 사실을 알아챘습니다.';
    if (player.fraudsterKnown) shop.shop='보따리를 다시 펼친 얼굴은 전에 모조품을 팔고 사라졌던 바로 그 사기꾼입니다.';
  }
  if (currentEvent==='fenceVisit') {
    shop.fence=true;
    shop.refused=false;
    shop.discount=0;
    shop.shop="\"여기서는 물건의 출처를 묻지 않습니다.\"";
    shop.stock.push(...Object.keys(GOODS).filter(id=>id.startsWith('drug_') && medicineShopAllows(GOODS[id],shop.id)));
    const extra=capShopStock(Object.keys(CONTENT_DATA.tables.goods).filter(id=>id!==COUNTERFEIT_ID && fenceOrderTerms(id)),24)
      .filter(id=>Math.random()<shopSupplyChance(GOODS[id])).slice(0,8);
    shop.stock=[...new Set([...shop.stock,...reserveUniqueStock(extra)])];
    const order=player.fenceOrder;
    if (order) {
      player.fenceOrder=null;
      shop.stock=shop.stock.filter(id=>id!==order.id);
      const terms=fenceOrderTerms(order.id);
      if (terms && Math.random()<terms.chance && reserveUniqueStock([order.id]).length) {
        if (!shop.stock.includes(order.id)) shop.stock.unshift(order.id);
        shop.shop+=" \"부탁한 물건을 구해 뒀습니다. 먼저 보시죠.\"";
      } else shop.shop+=" \"부탁한 물건은 이번에 구하지 못했습니다.\"";
    }
  }
}
function settleCounterfeits() {
  const pending=encounterShop?.counterfeits;
  if (!pending) return;
  delete encounterShop.counterfeits;
  let count=0;
  for (const [id,quantity] of Object.entries(pending)) {
    const loss=Math.min(player.inventory[id] || 0,quantity);
    if (!loss) continue;
    addGood(id,-loss);
    count+=loss;
  }
  if (!count) return;
  addGood(COUNTERFEIT_ID,count);
  player.fraudsterKnown=true;
  recordJourney("보부상 사기 / 구매한 물품 "+count+'개가 조잡한 모조품이었습니다.');
  const message='보따리를 열어 보니 구매한 물건 '+count+'개가 조잡한 모조품이었습니다.';
  worldNotes.push(message);
  notify(message);
}
function fenceOrderTerms(id) {
  const item=GOODS[id];
  if (!item || item.ucus || item.rightHeldId || !['equipment','item'].includes(item.kind) || id===COUNTERFEIT_ID || item.uniqueKey && player.uniqueOwned[item.uniqueKey]) return null;
  const grade=6-clamp(item.grade || 5,1,5);
  const rarity=clamp((item.rarity ?? 1)/(item.demand || 1),0,1);
  const scarcity=1-rarity;
  return {fee:Math.ceil(50+grade*30+item.price*(.1+scarcity*.4)+(item.uniqueKey?500:0)),
    chance:clamp(.95-grade*.1-scarcity*.3-(item.uniqueKey?.15:0),.05,.85)};
}
function placeFenceOrder(id) {
  if (battle || player.dead || !encounterShop?.fence || currentEvent!=='fenceVisit' || player.fenceOrder) return false;
  const terms=fenceOrderTerms(id);
  if (!terms || player.gold<terms.fee) return false;
  player.gold-=terms.fee;
  player.fenceOrder={id};
  recordJourney("장물아비에게 물품 조달 의뢰 / "+GOODS[id].name);
  render();
  return true;
}
function renderFenceOrder(root) {
  if (player.fenceOrder) {
    root.append(paragraph("조달 의뢰 중 / "+GOODS[player.fenceOrder.id]?.name));
    return;
  }
  const search=document.createElement('input');
  search.type='search';
  search.placeholder='찾는 물품 이름 입력';
  search.setAttribute('aria-label','찾는 물품 이름');
  const results=document.createElement('div');
  root.append(paragraph("물품 조달 의뢰 / 수수료 선불, 성공 시 다음 방문의 판매 목록에 표시"),search,results);
  search.addEventListener('input',()=>{
    const query=search.value.trim().toLocaleLowerCase();
    const matches=query ? Object.entries(GOODS).filter(([id,item])=>item.name.toLocaleLowerCase().includes(query) && fenceOrderTerms(id)).slice(0,12) : [];
    results.replaceChildren(...matches.map(([id,item])=>{
      const {fee,chance}=fenceOrderTerms(id);
      return button(item.name+" / "+fee+"G / 성공 "+Math.round(chance*100)+'%',()=>placeFenceOrder(id),player.gold<fee);
    }));
    if (query && !matches.length) results.append(paragraph('검색 결과가 없습니다.'));
  });
}
function fenceVisitAvailable() {
  const {period}=timeInfo();
  return player.stats.up>100 && period==='밤' && !travelAtSea();
}
function captureCandidates() {
  if (!battle?.started || !battle.waiting || battle.sparring || battle.arena || battle.capture || battle.prisonGuard ||
      player.states.some(id=>id==='wanted' || id==='bounty') || lawRecord()?.wanted || lawRecord()?.bounty>0 || !jurisdiction()) return [];
  return living('enemy').filter(actor=>actor.templateId==='cultist' && (actor.current.hp<=effective(actor).hp*.4 || hasStatus(actor,'stun') || ['leftArm','rightArm'].every(part=>actor.body.parts[part]?.hp<=0)) || ['leftLeg','rightLeg'].every(part=>actor.severed?.includes(part) && actor.body.parts[part]?.hp<=0));
}
function captureEnemy(id) {
  const target=captureCandidates().find(actor=>actor.id===id);
  if (!target) return false;
  if (target.templateId==='cultist') {
    battle.cultCaptured=true;
    battle.droppedWeapons=(battle.droppedWeapons||[]).filter(drop=>drop.actorId!==target.id);
    delete battle.bodyTargets?.[target.id];
    battle.actors.splice(battle.actors.indexOf(target),1);
    battleResult();
    render();
    return true;
  }
  const serial=battle.revengeId || ++player.revengeSerial;
  const existing=player.revengeQueue.find(entry=>entry.id===serial);
  const due=player.elapsedHours+(30+Math.floor(Math.random()*91))*24;
  if (existing) existing.due=due;
  else player.revengeQueue.push({id:serial,due,name:target.name,templateId:target.templateId,namedId:target.namedId,
    template:{name:target.name,race:target.race,stats:copy(target.stats),arts:[...target.arts],magic:[...target.magic],
      equipped:[...target.equipped],traits:[...target.traits],resist:copy(target.resist),tail:target.tail,
      inventory:{},reward:copy(target.reward),bodySize:target.bodySize,donorSpecies:target.donorSpecies}});
  if (battle.fraudster) {
    player.fraudsterKnown=true;
    player.fraudsterCaught=true;
  }
  const reward=Math.max(15,Math.ceil((target.reward?.gold || 0)*.75 + combatPower(target.stats)*.1));
  player.gold+=reward;
  recordJourney("경비병에게 인계 / "+target.name+" / 사례금 "+reward+'동화');
  const foeIndex=battle.actors.indexOf(target);
  battle.actors.splice(foeIndex,1);
  if (battle.droppedWeapons) battle.droppedWeapons=battle.droppedWeapons.filter(drop=>drop.actorId!==target.id);
  delete battle.bodyTargets?.[target.id];
  battle.targetId=living('enemy')[0]?.id || null;
  log(target.name+'을(를) 경비병에게 인계했습니다. 사례금 '+reward+'동화');
  if (!living('enemy').length) {
    if (battle.socialLoot) {
      gainWorldState(battle.socialType==='shop' ? 'bounty' : 'wanted');
      battle.socialLoot=null;
    }
    battleResult();
    if (hasBattleAftermath()) appendEventStory('response',target.name+'을(를) 경비병에게 넘기고 사례금 '+reward+'동화를 받았습니다.');
  } else {
    const actor=battle.actors.find(actor=>actor.id===battle.activeId);
    if (actor) {actor.ap=Math.max(0,actor.ap-100);actor.waitedRound=battle.round;}
    battle.waiting=false;
    pumpBattle();
  }
  render();
  return true;
}
function discoverRevenge() {
  if (battle || player.dead || player.prison || player.arena || travelAtSea() || eventBlocked('prisonerRevenge')) return false;
  player.revengeQueue=player.revengeQueue.filter(entry=>!entry.namedId || !namedDead(entry.namedId) && !namedJoined(entry.namedId));
  const entry=player.revengeQueue.find(entry=>entry.due<=player.elapsedHours);
  if (!entry || !arrive('prisonerRevenge',{keepLocation:true}) || currentEvent!=='prisonerRevenge') return false;
  const id=entry.namedId ? 'named:'+entry.namedId : ENEMIES[entry.templateId] ? entry.templateId : 'bandit';
  startBattle(id,{revengeId:entry.id,enemyTemplate:entry.template,ignoreNamedInjuries:true,
    notice:entry.name+"이(가) 길을 막았습니다. \"감옥에서 나오기만 기다렸어. 그때 일, 잊지 않았겠지?\""});
  if (battle?.revengeId!==entry.id) return false;
  // If the player escapes, the same prisoner can return later.
  entry.due=player.elapsedHours+24;
  render();
  return true;
}
