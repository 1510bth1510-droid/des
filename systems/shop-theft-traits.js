'use strict';

// Only named characters have persistent affinity in the existing relationship model.
function initialAffinity(){return traitOn('goodFirstImpression')?10:0;}

function resetResidenceTraits(){
  player.residenceTraits={home:player.region,region:player.region,regionSince:player.elapsedHours,awaySince:null,lastDay:Math.floor(player.elapsedHours/24)};
  return player.residenceTraits;
}
function residenceState(){
  if(!player.residenceTraits){
    const home=REGIONS[player.visited?.[0]]?player.visited[0]:player.region;
    player.residenceTraits={home,region:player.region,regionSince:player.elapsedHours,awaySince:player.region===home?null:player.elapsedHours,lastDay:Math.floor(player.elapsedHours/24)};
  }
  return player.residenceTraits;
}
function residenceRegionChanged(region){
  const r=residenceState();
  if(r.region!==region){r.region=region;r.regionSince=player.elapsedHours;}
  if(region===r.home)r.awaySince=null;
  else r.awaySince??=player.elapsedHours;
}
function residencePenalties(){
  const r=residenceState(),away=r.awaySince===null?0:player.elapsedHours-r.awaySince,stay=player.elapsedHours-r.regionSince;
  return {
    homesickness:traitOn('homesickness')&&r.awaySince!==null&&away>=2*HOURS_PER_YEAR?1+Math.floor((away-2*HOURS_PER_YEAR)/HOURS_PER_YEAR):0,
    wanderlust:traitOn('wanderlust')&&stay>=10*24?1+Math.floor((stay-10*24)/(5*24)):0
  };
}
function tickResidenceTraits(){
  const r=residenceState();if(r.region!==player.region)residenceRegionChanged(player.region);
  const day=Math.floor(player.elapsedHours/24);if(day<=r.lastDay)return;r.lastDay=day;
  const losses=residencePenalties(),sum=losses.homesickness+losses.wanderlust;
  if(!sum||recoveringSanity||player.dead)return;
  const previous=player.current.sanity;changeSanity(-sum,'residence');
  if(player.current.sanity<previous)worldNotes.push([losses.homesickness?'향수병':null,losses.wanderlust?'방랑벽':null].filter(Boolean).join(" / ")+'으로 마음이 지쳤다.');
}
function validResidenceTraits(p){
  const r=p.residenceTraits;if(r==null)return true;
  return typeof r==='object'&&!Array.isArray(r)&&!!REGIONS[r.home]&&r.region===p.region&&Number.isFinite(r.regionSince)&&r.regionSince>=0&&r.regionSince<=p.elapsedHours&&(r.awaySince===null||Number.isFinite(r.awaySince)&&r.awaySince>=0&&r.awaySince<=p.elapsedHours)&&((r.region===r.home)===(r.awaySince===null))&&Number.isSafeInteger(r.lastDay)&&r.lastDay>=0&&r.lastDay<=Math.floor(p.elapsedHours/24);
}

function shopTheftState(){
  const key=player.runId+':'+player.eventCount+':'+currentEvent;
  if(player.shopTheft?.key!==key)player.shopTheft={key,checked:false,attempted:false,selecting:false};
  return player.shopTheft;
}
function shopTheftAvailable(){return !!(hasRun&&!player.dead&&!battle&&!choiceResult&&!hasBattleAftermath()&&!pendingLoot.length&&!hasLooseGoods()&&encounterShop&&!encounterShop.refused&&EVENTS[currentEvent]?.shop===encounterShop.id);}
function shopTheftStock(){
  if(!shopTheftAvailable())return [];
  return [...new Set(encounterShop.stock)].filter(id=>GOODS[id]&&!GOODS[id].coinTicks&&!GOODS[id].banknote&&shopStockAllowed(id,encounterShop.id));
}
function shopTheftChance(){
  const agi=Math.max(0,getStats().agi);
  return clamp(.30+agi*.012+(traitOn('unnoticed')?.15:0)+(traitOn('lucky')?.10:0)-(traitOn('shakyHands')?.15:0)+(stealthBonus()||0)*.5-(isIntoxicated()?.20:0),.05,.95);
}
function attemptShopTheft(id,{forced=false,redraw=true}={}){
  if(!shopTheftAvailable()||shopTheftState().attempted||!shopTheftStock().includes(id))return false;
  const shop=encounterShop,record=shopTheftState();record.attempted=true;record.checked=true;record.selecting=false;
  const chance=shopTheftChance(),success=Math.random()<chance;
  appendEventStory('action',forced?'충동적으로 물건에 손을 댄다.':GOODS[id].name+'을 훔친다.');
  if(success){
    shop.stock.splice(shop.stock.indexOf(id),1);
    const reward=shop.counterfeits?COUNTERFEIT_ID:id;
    withItemSource('event',()=>fieldReward(reward));
    if(shop.counterfeits)player.fraudsterKnown=true;
    appendEventStory('response',shop.counterfeits?'가게 한쪽에서 당신은 집어 온 물건을 살폈다. 겉만 흉내 낸 조잡한 모조품이었다.':'진열대 앞에서 당신의 손이 소매 안으로 돌아왔다. 상인은 다른 물건을 정리하느라 그쪽을 보지 못했다.');
  }else{
    player.stats.up+=2;changeFame(-2);recordCrime('wanted');const crime=lawRecord();if(crime)crime.fine=Math.max(crime.fine,Math.ceil((GOODS[id].price||0)*2),10);
    const named=sceneCompanion();if(named)changeAffinity(named,-15);
    shop.refused=true;shop.shop="\"손에 든 것부터 내려놓으시오. 거래는 끝났소.\"";
    appendEventStory('response','진열대 위에서 당신의 손이 멎었다. 상인은 물건을 도로 가져간 뒤 출입문을 가리켰다. 주변의 시선이 당신에게 모였다.');
  }
  recordJourney((forced?"도벽 / ":"상점 절도 / ")+GOODS[id].name+" / "+(success?'성공':'발각'));
  spendMinutes(5);
  if(redraw)render();return success;
}
function maybeCompulsiveTheft(){
  if(!shopTheftAvailable())return;
  const state=shopTheftState();if(state.checked)return;state.checked=true;
  if(!traitOn('kleptomania')||Math.random()>=.05)return;
  const stock=shopTheftStock();if(!stock.length)return;
  attemptShopTheft(stock[Math.floor(Math.random()*stock.length)],{forced:true,redraw:false});
}
function renderShopTheft(root){
  if(!shopTheftAvailable())return;
  const state=shopTheftState();if(state.attempted)return;
  const stock=shopTheftStock();if(!stock.length)return;
  root.append(button(state.selecting?'훔칠 물건 선택 닫기':'물건 훔치기',()=>{state.selecting=!state.selecting;renderShop();}));
  let targets=stock;
  if(encounterShop.id==='moriel'){const query=morielCatalogSearch.trim().toLowerCase();targets=stock.filter(id=>(GOODS[id].name+' '+(GOODS[id].category||'')).toLowerCase().includes(query)).sort(compareGoods).slice(morielCatalogPage*24,(morielCatalogPage+1)*24);}
  if(state.selecting)for(const id of targets)root.append(button(GOODS[id].name+" / "+Math.round(shopTheftChance()*100)+'%',()=>attemptShopTheft(id),false,{text:'물건을 훔친다',effects:{items:{[id]:1}}}));
}
function validShopTheft(p){const r=p.shopTheft;return r==null||typeof r==='object'&&!Array.isArray(r)&&typeof r.key==='string'&&r.key.length<=220&&['checked','attempted','selecting'].every(k=>typeof r[k]==='boolean');}
