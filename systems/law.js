"use strict";

const LAW_STEALTH_AGILITY = 15;
const PRISON_KEY_DEXTERITY = 18;

function nearestCity(region) {
  const candidates = Object.keys(REGIONS).filter(id => REGIONS[id].areas?.prison);
  const country=REGIONS[region]?.country;
  const local=candidates.filter(id=>REGIONS[id].country===country);
  return (local.length?local:candidates).sort((a,b)=>regionDistance(region,a)-regionDistance(region,b))[0] || 'central_town';
}
function jurisdiction(region = player.region) {
  const place=REGIONS[region];
  if (place?.country) return place.country;
  const city=REGIONS[nearestCity(region)];
  return city?.continent===place?.continent ? city?.country || null : null;
}
function lawRecord(country = jurisdiction()) {
  return country ? player.crimeRecords[country] : null;
}
function syncLocalWarrants(previousCountry = jurisdiction()) {
  const country = jurisdiction();
  // 옛 저장본에서는 상태만 저장했습니다.
  if (previousCountry && !lawRecord(previousCountry)) {
    const bounty = player.states.includes('bounty');
    if (bounty || player.states.includes('wanted')) {
      const karma = Math.max(0,getStats().up);
      player.crimeRecords[previousCountry] = {bounty:bounty ? bountyForCrime(karma) : 0, fine:karma*10, wanted:true};
    }
  }
  const record = lawRecord(country);
  player.states = player.states.filter(id => id !== 'wanted' && id !== 'bounty');
  if (record?.bounty > 0) player.states.push('bounty');
  else if (record?.wanted) player.states.push('wanted');
}
function recordCrime(kind, country = jurisdiction()) {
  if (!country) return;
  const up = Math.max(0,getStats().up);
  const record = player.crimeRecords[country] ||= {bounty:0,fine:0,wanted:false};
  record.wanted = true;
  record.fine = Math.max(record.fine,up*10);
  if (kind === 'bounty') record.bounty = Math.max(record.bounty,bountyForCrime(up));
  syncLocalWarrants();
}
function clearLocalWarrant(kind) {
  const record = lawRecord();
  if (!record) return;
  if (kind === 'bounty') record.bounty = 0;
  else { record.fine = 0; record.wanted = false; }
  syncLocalWarrants();
}
function renderLawPayments(root, townHall = false) {
  syncLocalWarrants();
  const record = lawRecord();
  if (!record?.wanted && !record?.bounty) {
    if (townHall) root.append(paragraph('이 나라에서 미납한 현상금이나 벌금이 없습니다.'));
    return;
  }
  root.append(paragraph(`현상금 ${record.bounty}동화 / 벌금 ${record.fine}동화`));
  if (record.bounty > 0) {
    const amount=moneyField('납부할 현상금',Math.min(player.gold,record.bounty),Math.min(player.gold,record.bounty));
    root.append(amount.wrap,button('현상금 납부하기',()=>payLawAmount('bounty',amount.get()),player.gold<1));
  }
  if (townHall && record.wanted) root.append(button(`벌금 ${record.fine}동화 납부하기`,() => payLawAmount('fine',record.fine),player.gold<record.fine));
}
function payLawAmount(kind, amount) {
  if (battle || player.dead || !['guildHall','cityHall'].includes(currentEvent)) return;
  const record = lawRecord();
  if (!record || !Number.isSafeInteger(amount) || amount > player.gold) return;
  if (kind === 'bounty') {
    if (amount <= 0 || amount > record.bounty) return notify('납부할 현상금을 확인하세요.');
    record.bounty -= amount;
  } else {
    if (currentEvent !== 'cityHall' || !record.wanted || amount !== record.fine) return;
    record.fine = 0; record.wanted = false;
  }
  player.gold -= amount;
  syncLocalWarrants();
  render();
}
function checkTownGate(previousRegion, entry = {}) {
  if (previousRegion === player.region) return false;
  syncLocalWarrants(jurisdiction(previousRegion));
  const record=lawRecord();
  if (!REGIONS[player.region]?.settlementType) return false;
  const caughtIllegal=illegalGoods().length>0&&Math.random()<.12;
  if(guardFavor(previousRegion,entry,caughtIllegal))return true;
  if(caughtIllegal&&customsGate(previousRegion,entry,true))return true;
  if(!(record?.wanted || record?.bounty>0))return false;
  player.gateEntry = {...entry,origin:previousRegion};
  arrive('lawGate',{keepLocation:true});
  return true;
}
function resumeGateEntry() {
  const entry = player.gateEntry;
  player.gateEntry = null;
  if (entry?.quest) {
    const active = player.guild.active;
    if (active) { active.stage='objective'; player.location='quest'; arrive('questSite'); }
  } else if (entry?.service) enterFacility(entry.service,entry.service==='blackMarket');
  else {
    EVENTS.regionDiscovery.text=REGIONS[player.region].name+'의 안쪽 길이 열렸다. 통행을 확인한 경비는 다음 사람 쪽으로 돌아섰다. 문을 지나온 당신 앞에 다른 갈림길이 이어졌다.';
    arrive('regionDiscovery',{keepLocation:true});
  }
  render();
}
function passTownGate(sneak) {
  if(sneak&&isIntoxicated())return;
  if (currentEvent !== 'lawGate' || battle || !player.gateEntry) return;
  if (sneak && stealthSucceeds(getStats().agi >= LAW_STEALTH_AGILITY || traitOn('unnoticed'))) return resumeGateEntry();
  arrive('lawFight',{keepLocation:true});
  startBattle(['gateGuard','gateGuard'],{capture:true});
  render();
}
function arrestPlayer() {
  if(!player.prison){if(!player.states.includes('prisonBrand'))player.states.push('prisonBrand');player.worldStatusStacks.prisonBrand=(player.worldStatusStacks.prisonBrand||0)+1;}
  const former = player.prison;
  const escortOrigin=player.region,escortArea=player.location;
  const town = former?.town || nearestCity(player.region);
  const stash = former?.stash || {inventory:{},equipped:[],accessorySlots:{},important:{}};
  for (const [id,n] of Object.entries(player.importantItems)) stash.important[id]=(stash.important[id]||0)+n;
  for (const [id,n] of Object.entries(player.inventory)) stash.inventory[id]=(stash.inventory[id]||0)+n;
  for(const bag of [player.droppedCoins,player.overflowGoods])for(const[id,n]of Object.entries(bag))stash.inventory[id]=(stash.inventory[id]||0)+n;
  player.droppedCoins={};player.overflowGoods={};
  stash.equipped.push(...player.equipped);
  Object.assign(stash.accessorySlots,player.accessorySlots);
  const from = jurisdiction();
  player.prison = {town, stash, releaseAt:player.elapsedHours+Math.ceil(Math.max(0,getStats().up)*8), key:false, encounters:null};
  player.inventory={}; player.equipped=[]; player.accessorySlots={}; player.importantItems={};
  player.travel=null; player.gateEntry=null;
  const horse=player.newLife.horse;let escortTotal;try{player.newLife.horse=false;escortTotal=travelCost(escortOrigin,town,escortArea,'prison');}finally{player.newLife.horse=horse;}
  if(!Number.isFinite(escortTotal))escortTotal=0;
  if(escortTotal>0){player.prison.escort={origin:escortOrigin,originArea:escortArea,total:escortTotal,remaining:escortTotal,step:0};player.prison.sentenceHours=Math.ceil(Math.max(0,getStats().up)*8);arrive('prisonEscort',{keepLocation:true});return;}
  movePlayerToRegion(town); player.location='prison';
  if (!player.visited.includes(town)) player.visited.push(town);
  if (!player.openContinents.includes(REGIONS[town].continent)) player.openContinents.push(REGIONS[town].continent);
  syncLocalWarrants(from);
  arrive('prisonCell',{keepLocation:true});
}
function prisonExit(escape, recover = false) {
  const prison = player.prison;
  if (!prison || battle || player.dead) return;
  if (escape ? currentEvent !== 'prisonEscape' || prison.encounters !== 0 : currentEvent !== 'prisonCell' || player.elapsedHours < prison.releaseAt) return;
  if (recover) {
    player.inventory=prison.stash.inventory;
    player.equipped=prison.stash.equipped;
    player.accessorySlots=prison.stash.accessorySlots;
    player.importantItems=prison.stash.important;
  }
  player.prison=null;
  player.location='gate';
  if (escape) {
    player.stats.up=Math.max(0,player.stats.up+5);
    recordCrime('bounty');
  }
  EVENTS.prisonReleased.text=escape?'감옥의 문과 발소리가 멀어졌다. 당신은 붙잡히던 자리에서 벗어났지만 끝내지 않은 형기를 뒤에 남겼다. 새로운 수배서가 그 빈자리를 찾게 될 터였다.':'간수가 형기를 확인하고 문을 열었다. 압류품을 돌려받은 뒤 당신은 문밖으로 나왔다. 닫히는 빗장 너머에 복역한 시간이 남았다.';
  arrive('prisonReleased',{keepLocation:true});
  render();
}
function prisonAdvance() {
  const prison=player.prison;
  if (!prison || battle || player.dead) return;
  if (currentEvent==='prisonCell' && prison.key) {
    prison.encounters=Math.floor(Math.random()*4);
    arrive('prisonEscape',{keepLocation:true});
  } else if(currentEvent!=='prisonEscape') return;
  if (prison.encounters>0) startBattle(['gateGuard'],{capture:true,prisonGuard:true,solo:true,notice:'복도를 지키던 간수가 무기를 뽑았습니다.'});
  render();
}
function trainAtLodging(stat, hours) {
  const prison = false;
  const arena = hours===3 && currentEvent==='arenaLodging' && player.arena;
  if ((!prison && !arena) || !STAT_DEFS[stat] || battle || player.dead) return;
  if (prison && player.elapsedHours>=prison.releaseAt || arena && player.elapsedHours+hours>arena.readyAt) return;
  spendTime(hours);
  if (player.dead) return;
  player.stats[stat]++;
  clampResources();
  render();
}
function renderTraining(root,hours,disabled=false) {
  for (const [stat,def] of Object.entries(STAT_DEFS)) root.append(button(`${def.label} 훈련 / ${hours}시간 / +1`,()=>trainAtLodging(stat,hours),disabled));
}
function renderLawEvent(root) {
  if(currentEvent==='prisonEscort'&&player.prison?.escort){renderPrisonEscort(root);return true;}
  if (currentEvent==='lawGate') {
    root.append(button('정문으로 들어가기',()=>passTownGate(false)),button('숨어 들어가기',()=>passTownGate(true)));
  } else if (currentEvent==='lawFight' && player.gateEntry) {
    root.append(button('검문소를 지나가기',resumeGateEntry));
  } else if (currentEvent==='cityHall') {
    renderLawPayments(root,true);
    root.append(button('시청에서 나오기',()=>{arrive('camp');render();}));
  } else if (currentEvent==='prisonCell' && player.prison) {
    const prison=player.prison;
    const remaining=Math.max(0,prison.releaseAt-player.elapsedHours);
    root.append(paragraph(`남은 수감 시간 ${remaining}시간`));
    root.append(button("자기 / 8시간",prisonSleep),button('석방까지 기다리기',prisonWait),button('탈옥하기',attemptPrisonEscape));
  } else if (currentEvent==='prisonEscape' && player.prison) {
    if (player.prison.encounters>0) root.append(button('복도를 계속 지나가기',prisonAdvance));
    else root.append(button('곧장 탈옥하기',()=>prisonExit(true)),button('압류물 보관소에 들렀다 탈옥하기',()=>prisonExit(true,true)));
  } else return false;
  return true;
}

function prisonSleep(){
 if(currentEvent!=='prisonCell'||!player.prison||battle||player.dead)return;
 const until=Math.max(0,player.prison.releaseAt-player.elapsedHours);
 if(!until)return prisonExit(false,true);
 spendTime(Math.min(8,until),0,'sleep');
 if(player.dead)return;if(player.elapsedHours>=player.prison.releaseAt)prisonExit(false,true);else{arrive('prisonCell',{keepLocation:true});render();}
}
function prisonWait(){
 if(currentEvent!=='prisonCell'||!player.prison||battle||player.dead)return;
 spendTime(Math.max(0,player.prison.releaseAt-player.elapsedHours),0,'rest');
 if(!player.dead)prisonExit(false,true);render();
}
function prisonEscapeChance(){
 const h=timeInfo().hour,window=(h>=10&&h<11)||(h>=5&&h<6);
 return clamp(.12+getStats().dex*.005+getStats().agi*.003+(window?.35:0)+(traitOn('unnoticed')?.12:0),.05,.95);
}
function attemptPrisonEscape(){
 if(currentEvent!=='prisonCell'||!player.prison||battle||player.dead)return;
 if(player.elapsedHours>=player.prison.releaseAt)return prisonExit(false,true);
 const chance=prisonEscapeChance();spendTime(1);if(player.dead)return;
 if(Math.random()<chance){player.prison.key=true;prisonAdvance();}
 else{appendEventStory('response','복도 끝의 간수가 고개를 돌립니다. 들키기 전에 감방으로 물러납니다.');render();}
}
