"use strict";

// 메인 화면은 각 패널을 한 번씩만 그립니다. 패널 렌더링은 게임 시간을 소모하지 않습니다.
let lastLoadedEvent=null;
function render() {
  if(hasRun&&lastLoadedEvent!==currentEvent){lastLoadedEvent=currentEvent;if(typeof ScreenLoading!=="undefined"&&!ScreenLoading.active)return ScreenLoading.run(render);}
  if (!hasRun) return;
  syncThermalStates(player);
  if(currentEvent==='shop_restaurant'){encounterShop=null;if(player.eventStory?.entries?.some(e=>e.text?.includes('식당 주인이 주문서를')))player.eventStory=null;}
  $('save-button').hidden=$('game-screen').hidden;
  $('cooking-toggle').hidden=!chefKitchen()||!!battle||player.dead||$('game-screen').hidden;
  devProtectVitals();
  updateJobAcquisition();
  reconcileSizeEquipment();
  trimAccessoryEquipment(heroBody());
  if (battle?.started) $('game-screen').classList.add('in-combat');else $('game-screen').classList.remove('in-combat');
  clampResources();
  reconcileSkills();
  fitInventoryCapacity();
  updateGoals();
  if(cookingPanelOpen)renderCookingDock();
  syncJournalDiscoveries();
  renderCharacter();
  renderResources();
  renderEquipment();
  renderInventory();
  renderSkills('magic');
  renderSkills('art');
  renderShop();
  if(encounterShop)renderMerchantWarning($('shop'));
  $('shop-description').textContent=currencyText($('shop-description').textContent);
  renderCrafting();
  renderRuneForge();
  renderCharacterNotes();
  renderJobs();
  renderWorld();
  renderParty();
  renderEvent();
  renderBattle();
  renderItemChanges();
  renderGameMessage();
  flushJourneyAutosave();
  syncPlayerPortrait();
  syncMusic();
  if(typeof GuideHUD!=='undefined')GuideHUD.sync();
}
function renderCharacter() {
  const stats = getStats(),
    time = timeInfo();
  const jobLabel=document.createElement('span');
  jobLabel.textContent=JOBS[player.job].name;
  const identity=document.createElement('span'),origin=document.createElement('span');identity.textContent=player.name+" / ";origin.textContent=" / "+SOCIALS[player.social]+" / "+player.raceName+' '+age()+'세';
  $('job-name').replaceChildren(identity,jobLabel,origin);
  $('time-text').textContent = `${time.calendarYear}년 ${time.month}월 ${time.monthDay}일 / ${String(time.hour).padStart(2, '0')}:${String(time.minute).padStart(2,'0')} / ${time.period}`;
  $('weather-text').textContent=weatherText();$('weather-details').textContent=weatherDetailsText()+'\n'+thermalComfortText();
  $('time-text').title=`여행 ${Math.floor(player.elapsedHours/24)}일 ${player.elapsedHours%24}시간`;
  $('elapsed-text').hidden=true;
  $('elapsed-text').textContent = `여행 ${Math.floor(player.elapsedHours / 24)}일 ${player.elapsedHours % 24}시간`;
  const states = player.states.map(id => STATE_LABELS[id] + (id === 'disease' ? ` ${player.diseaseStacks}스택` : id==='lingeringBleed' ? " / "+Object.keys(player.bleedingWounds).map(part=>BODY_PARTS[part]+' '+Math.ceil((player.bleedingWounds[part]-player.elapsedHours)/24)+'일').join(', ') : '')).join(', ') || '정상';
  $('state-text').textContent = '상태: ' + (player.dead ? '사망' : states) + ([...missingParts()].length ? ' / 결손 ' + [...missingParts()].map(id => BODY_PARTS[id] + (congenitalParts(player).has(id) ? '(선천)' : '')).join(', ') : '');
  renderPurse();
  $('stat-points').textContent = player.statPoints;
  $('stat-points').dataset.available=String(player.statPoints>0);
  const levelFields=['adventure','smith','chef','baker','pastryChef','brewer','preserver','restaurateur'],field=levelFields.includes(player.displayedLevel)?player.displayedLevel:'adventure';
  const smith=field==='smith',cook=field==='chef',trade=foodCareer(field),xp=smith?player.smithXP:cook?chefState().xp:trade?foodLife().xp[field]||0:player.xp,progress=levelProgress(xp,smith||field==='adventure'?1:0);
  const levelSelect=document.createElement('select');levelSelect.id='displayed-level-select';levelSelect.setAttribute('aria-label','표시할 레벨');
  for(const id of levelFields){const option=document.createElement('option');option.value=id;option.textContent=({adventure:'모험가',smith:'대장장이',chef:'요리',baker:'제빵',pastryChef:'제과',brewer:'양조',preserver:'식품 가공',restaurateur:'식당 경영'})[id];levelSelect.append(option);}
  levelSelect.value=field;levelSelect.addEventListener('change',()=>{player.displayedLevel=levelSelect.value;renderCharacter();if(typeof GuideHUD!=='undefined')GuideHUD.sync();});
  $('fame-text').replaceChildren(levelSelect,document.createTextNode(' 레벨 '+progress.level+((cook||trade)?" / "+foodRank(progress.level)+'급':'')+" / 경험치 "+progress.current+'/'+progress.next+" / "+((cook||trade)?'요리사 명성 '+chefState().fame:smith?'대장장이 명성 '+player.smithFame:'명성 '+player.fame)));
  $('power-text').textContent = `전투력 ${combatPower()}`;
  const capacity = limits();
  $('capacity-text').textContent = `물품 ${inventoryCount()}/${capacity.inventory} / 마법 ${player.activeMagic.length}/${capacity.magic} / 전투술 ${player.activeArts.length}/${capacity.art}`;
  const root = $('stats');
  root.replaceChildren();
  for (const [key, definition] of Object.entries(STAT_DEFS)) {
    if(key==='sanity' && traitOn('psychopath')) continue;
    const row=button(`${definition.label} ${stats[key]}`,()=>raiseStat(key),!!battle||player.dead||player.statPoints<=0);
    row.className='stat-row';row.dataset.stat=key;
    row.setAttribute('aria-label',definition.label+' '+stats[key]+' / 클릭하여 증가');
    root.append(row);
  }
}
function renderResources() {
  const hero = heroBody(),
    stats = getStats();
  $('resources').replaceChildren(bodyFigure(hero), resourceBar('스테미너 SP', player.current.sp, stats.sp, 'sp-bar'), resourceBar('마나 MP', player.current.mp, stats.mp, 'mp-bar'), ...(!traitOn('psychopath')?[resourceBar('정신력', player.current.sanity, stats.sanity, 'sp-bar')]:[]), resourceBar('피로도', player.fatigue, 100, 'fatigue-bar'));
}
let shownEquipmentLayer = 2;
let selectedEquipmentPart = null;

function equipmentTouchesPart(item, part) {
  return item.prosthetic === part || item.slots.some(slot => (SLOT_PARTS[slot] || []).includes(part));
}

function renderEquipment() {
  const root = $('equipment');
  const actor = heroBody();
  const locked = player.dead || !!battle && !canBattleEquip(actor);
  const owned = Object.keys(player.inventory).filter(id => GOODS[id]?.kind === 'equipment').sort(compareGoods);
  const worn = player.equipped.filter(id => GOODS[id] && equipmentLayer(GOODS[id]) === shownEquipmentLayer);
  const byPart = Object.fromEntries(Object.keys(actor.body.parts).map(part =>
    [part, worn.filter(id => equipmentTouchesPart(GOODS[id], part))]));
  const tabs = document.createElement('div');
  tabs.className = 'tabs equipment-layer-tabs';
  for (const layer of [1, 2]) {
    const tab = button('레이어 ' + layer, () => {
      shownEquipmentLayer = layer;
      selectedEquipmentPart = null;
      renderEquipment();
    });
    tab.setAttribute('aria-pressed', String(shownEquipmentLayer === layer));
    tabs.append(tab);
  }
  const select = key => {
    selectedEquipmentPart = key;
    renderEquipment();
  };
  const layout = document.createElement('div');
  layout.className = 'equipment-map-layout';
  const map = document.createElement('div');
  map.className = 'equipment-map';
  map.append(bodyFigure(actor, false, {worn: byPart, selected: selectedEquipmentPart, select}));
  const accessories = document.createElement('div');
  accessories.className = 'equipment-accessories';
  const accessorySlots = accessorySlotNames();
  accessories.style.gridTemplateColumns = `repeat(${Math.max(1, Math.ceil(accessorySlots.length / 2))}, minmax(88px, 1fr))`;
  for (const slot of accessorySlots) {
    const id = player.accessorySlots?.[slot];
    const control = button(SLOTS[slot] + " / " + (GOODS[id]?.name || '비어 있음'), () => select(slot));
    control.setAttribute('aria-pressed', String(selectedEquipmentPart === slot));
    accessories.append(control);
  }

  const detail = document.createElement('div');
  detail.className = 'equipment-map-detail';
  const part = selectedEquipmentPart;
  const accessory = part && part.startsWith('accessory');
  if (part) {
    detail.append(paragraph(BODY_PARTS[part] || SLOTS[part], 'equipment-selection-title'));
    const equipped = accessory ? [player.accessorySlots?.[part]].filter(Boolean) : byPart[part] || [];
    for (const id of equipped) {
      detail.append(equipmentLabel(id, GOODS[id].name), button('해제', () => changeEquipment(id, true, accessory ? part : null), locked));
    }
    let available = 0;
    for (const id of owned) {
      const item = GOODS[id];
      if (accessory !== isAccessory(id)) continue;
      if (!accessory && equipmentLayer(item) !== shownEquipmentLayer) continue;
      const clothSlot = item.adaptiveSlots || item.clothBase
        ? CLOTH_SINGLE_SLOTS.find(slot => SLOT_PARTS[slot]?.includes(part)) : null;
      const leftHand = part === 'leftHand' && item.weaponType && item.slots.length === 1 && item.slots[0] === 'rightHand';
      if (!accessory && !clothSlot && !leftHand && !equipmentTouchesPart(item, part)) continue;
      const issue = clothSlot
        ? (slotBlocked(clothSlot, actor) ? '착용 불가 부위' : equipmentIssue(actor, id, [clothSlot]))
        : equipmentIssue(actor, leftHand ? 'leftHeld_' + id : id);
      detail.append(button(item.name + (issue ? " / " + issue : ' 장착'), () => {
        if (clothSlot) placeCloth(id, clothSlot);
        else changeEquipment(id, false, accessory ? part : leftHand ? 'leftHand' : null);
      }, locked || !!issue));
      available++;
    }
    if (!available) detail.append(paragraph('이 부위에 착용할 소유 장비가 없습니다.'));
  } else {
    
    for (const id of new Set(worn.filter(id => !isAccessory(id)))) {
      detail.append(equipmentLabel(id, GOODS[id].name));
    }
  }
  layout.append(map, detail, accessories);
  root.replaceChildren(tabs, layout);
  const candidates = $('equipment-candidates');
  candidates.replaceChildren(...owned.map(id => goodCard(id, 'equipment')));
  if (!owned.length) candidates.append(paragraph('가방에 장착할 장비가 없습니다.'));
}
function renderInventory() {
  $('inventory-count').textContent = inventoryTab === 'important' ? "중요 물품 / 용량 제한 없음" : inventoryCount() + '/' + limits().inventory + "칸 / 장비는 개별, 나머지는 종류별 중첩";
  const tabs = $('inventory-tabs');
  tabs.replaceChildren();
  for (const [id, name] of [['equipment', '장비'], ['item', '아이템'], ['important', '중요 물품']]) {
    const tab = button(name, () => {
      inventoryTab = id;
      render();
    });
    tab.setAttribute('aria-pressed', String(id === inventoryTab));
    tabs.append(tab);
  }
  const root = $('inventory');
  root.replaceChildren();
  if (inventoryTab === 'important') {
    renderImportantItems(root);
    return;
  }
  for (const id of Object.keys(player.inventory).sort(compareGoods).filter(id => player.inventory[id]>0 && GOODS[id].kind === inventoryTab)) for (let i = 0; i < (isStackableGood(id) ? 1 : player.inventory[id]); i++) root.append(goodCard(id, false));
  if (inventoryTab==='item' && !battle) for (const key of player.medicineRecipes) root.append(button(GOODS['drug_'+key].name+" 제조 / 약재 2개",()=>craftMedicine(key),genuineCount('apothecaryHerbs')<2));
  if(inventoryTab==='item'){renderLooseCoins(root);if(!battle){renderCooking(root);renderPlantCrafts(root);}}
  if (!root.children.length) root.append(paragraph('해당 물품이 없습니다.'));
}
let morielCatalogPage = 0;
let morielCatalogSearch = '';
function visibleShopStock() {
  const power = combatPower();
  return [...new Set(encounterShop.stock)].filter(id => shopStockAllowed(id, encounterShop.id, power));
}
function renderMorielCatalog() {
  const root = $('shop');
  const query = morielCatalogSearch.trim().toLowerCase();
  const ids = visibleShopStock().filter(id =>
    (GOODS[id].name + ' ' + (GOODS[id].category || '')).toLowerCase().includes(query)).sort(compareGoods);
  const pageCount = Math.max(1, Math.ceil(ids.length / 24));
  morielCatalogPage = Math.min(morielCatalogPage, pageCount - 1);
  const controls = document.createElement('div');
  controls.className = 'catalog-controls';
  const search = document.createElement('input');
  search.type = 'search';
  search.placeholder = '품목 이름 또는 분류';
  search.setAttribute('aria-label', '모리엘 물품 검색');
  search.value = morielCatalogSearch;
  search.addEventListener('change', () => {
    morielCatalogSearch = search.value;
    morielCatalogPage = 0;
    renderMorielCatalog();
  });
  controls.append(search,
    button('이전', () => { morielCatalogPage--; renderMorielCatalog(); }, morielCatalogPage === 0),
    paragraph(`${morielCatalogPage + 1}/${pageCount}쪽 / ${ids.length}종`),
    button('다음', () => { morielCatalogPage++; renderMorielCatalog(); }, morielCatalogPage + 1 >= pageCount));
  root.replaceChildren(controls, ...ids.slice(morielCatalogPage * 24, (morielCatalogPage + 1) * 24).map(id => goodCard(id,'buy')));
  renderShopTheft(root);
}
function renderShop() {
  $('shop-panel').hidden = encounterShop?.refused || !encounterShop || !!battle || player.dead || hasBattleAftermath() || !!choiceResult || EVENTS[currentEvent]?.shop!==encounterShop.id;
  if (encounterShop?.refused || !encounterShop || battle || player.dead || hasBattleAftermath() || choiceResult || EVENTS[currentEvent]?.shop!==encounterShop.id) return;
  $('shop-title').textContent = currentEvent==='maruTrading'?'마루 상회':SHOPS[encounterShop.id].name;
  $('shop-description').textContent = currencyText(`상인 소지금 ${encounterShop.cash}동화 / 남은 매입 수량 ${Math.max(0,(encounterShop.buybackLimit??20)-(encounterShop.soldCount||0))}개 / 전투력 ${combatPower()} 기준 재고`);
  if (encounterShop.id === 'moriel') {
    $('shop-description').textContent = currencyText(`누적 거래액 ${formatMoney(player.morielTrade?.total||0)} / ${formatMoney(100000)} / 소지금 ${formatMoney(encounterShop.cash)}`);
    renderMorielCatalog();
  } else $('shop').replaceChildren(...visibleShopStock().sort(compareGoods).map(id => goodCard(id, 'buy')));
  if(encounterShop.id!=='moriel')renderShopTheft($('shop'));
  if (encounterShop.id === 'usedBooks') $('shop-description').textContent = SHOPS.usedBooks.description;
  if(kitchenAvailable()&&player.kitchenVisit!==player.eventCount)$('shop').append(button("주방 빌리기 / "+KITCHEN_RENT+'동화',rentKitchen,player.gold<KITCHEN_RENT));
  if (encounterShop.id === 'inn') $('shop').append(button(INN_STAY_HOURS + "시간 숙박 / " + INN_STAY_PRICE + '동화', sleepAtInn, player.gold < INN_STAY_PRICE || player.fatigue <= 20));
  if (encounterShop.fence) { $('shop-title').textContent='장물아비'; renderFenceOrder($('shop')); }
  if(encounterShop.id==='wandering')$('shop-description').textContent="다른 대륙의 물품 / 기준 가격 "+encounterShop.foreignPrice+'배';
  if(encounterShop.bargained)$('shop-description').textContent+=" / 흥정 5% 할인";
  if (encounterShop.discount) $('shop-description').textContent+=" / 구매가 "+Math.round(encounterShop.discount*100)+'% 할인';
  const handling=shopTagPolicy(encounterShop);$('shop-description').textContent+=" / 취급품 "+(handling.includes('*')?'모든 종류':handling.join(" / "));
  $('shop-sell').replaceChildren(...Object.keys(player.inventory).sort(compareGoods).filter(id => shopAccepts(id)).flatMap(id => Array.from({
    length: isStackableGood(id) ? 1 : player.inventory[id]
  }, () => goodCard(id, 'sell'))));
  for (const id of Object.keys(player.inventory).filter(id=>antiqueAtSpecialist(id))) {
    const record=player.antiqueItems[id];
    const cost=Math.ceil(GOODS[record.base].price*.1);
    $('shop').append(button(record.damaged?"수리 / "+GOODS[record.base].name+" / "+cost+'동화':'골동품 감정하기',()=>inspectAntique(id),record.damaged && player.gold<cost));
  }
  if (!$('shop-sell').children.length) $('shop-sell').append(paragraph('이 상점에서 매입할 소지 물품이 없습니다.'));
}
function renderCharacterNotes() {
  $('traits-list').replaceChildren(...player.states.map(id => paragraph(`${WORLD_STATUSES[id]?.name || id}${id === 'hunger' ? " / " + worldStatusCount(player,id) + '스택' : ''}: ${WORLD_STATUSES[id]?.description || ''}`)), ...player.traits.map(id => { const card = document.createElement('article'); card.className = 'trait-card'; card.append(paragraph(TRAITS[id].name, 'trait-title'), traitDescription(TRAITS[id])); return card; }));
  player.appearance = normalizeAppearance(player.appearance);
  const raceDescription = raceInfo({
    ...player.appearance,
    races: player.appearance.races || ['human']
  }).description;
  $('goals-info').replaceChildren(paragraph(raceDescription, 'race-description'), paragraph(actorRaceInfo(heroBody()).mechanicsDescription), paragraph('종족 재능: ' + ([...actorAbilities()].map(id => RACIAL_ABILITIES[id] || id).join(', ') || '없음')), paragraph(`${player.raceName} / ${player.appearance.gender || ''} / ${player.appearance.height || 170}cm / 머리스타일 ${player.appearance.hairStyle} / 머리/털 ${player.appearance.hair || '검정'} / 눈 ${player.appearance.eyes || '갈색'} / 동공 ${player.appearance.pupil} / 피부 ${player.appearance.skin || '흰색'}`), paragraph(`주목표: ${GOALS[player.goal]?.name} / ${GOALS[player.goal]?.description}${player.completedGoals.includes(player.goal) ? ' [달성]' : ''}`), ...player.sideGoals.map(id => paragraph(`부목표: ${SIDE_GOALS[id].name} / ${SIDE_GOALS[id].description}${player.completedSides.includes(id) ? ' [달성]' : ''}`)), paragraph(`동료 ${player.allies.map(id => ALLIES[id].name).join(', ') || '없음'} / 적 ${player.kills}명 처치 / 이벤트 ${player.eventCount}회`));
  if (!player.orientation) $('goals-info').append(fieldSelect('성적 지향','',[['','선택하기'],...Object.entries(ORIENTATIONS)],value=>{if (Object.hasOwn(ORIENTATIONS,value)) {player.orientation=value;render();}}));
  else $('goals-info').append(paragraph("성적 지향 / "+ORIENTATIONS[player.orientation]));
  const grafts=Object.entries(player.grafts).map(([part,race])=>BODY_PARTS[part]+" / "+donorSpecies(race)?.name);
  if (grafts.length) $('goals-info').append(paragraph("이식 부위 / "+grafts.join(' / ')));
}
function renderWorld() {
  const region = currentRegion();
  $('region-text').textContent = `${CONTINENTS[region.continent].name} / ${region.name} / ${serviceName(player.location)}${developer.enabled ? " / 난이도 "+region.difficulty : ""}`;
  const trip = player.travel;
  const destination=$('clock-destination');
  destination.hidden=!trip;
  const facility=trip?.service && trip.service!=='gate' && trip.kind==='world' ? " / "+serviceName(trip.service,trip.destination) : '';
  if (trip) destination.textContent=`목적지 ${trip.kind==='quest' ? player.guild.active?.quest.location || REGIONS[trip.destination].name : REGIONS[trip.destination].name + facility} / 남은 이벤트 ${trip.remaining}회`;
  $('travel-text').textContent = trip ? `${trip.kind === 'quest' ? player.guild.active?.quest.location : REGIONS[trip.destination].name + " / " + serviceName(trip.service, trip.destination)}까지 ${trip.remaining}/${trip.total}이벤트` : '목적지 없음';
  $('sleep-button').textContent = playerFlag('noFatigue', false) ? '1시간 수면' : "1시간 수면 / 피로 -" + 10 * playerFlag('sleep', 1);
  $('job-select').disabled = !!battle || player.dead;
  $('social-select').disabled = !!battle || player.dead;
  $('developer-character').hidden = !developer.enabled;
}
function renderParty() {
  const root = $('companions');
  root.replaceChildren();
  for (const [i, name] of [player.name, ...player.allies.map((id, n) => `${ALLIES[id].name} ${n + 1}`)].entries()) {
    const row = document.createElement('div');
    row.className = 'formation-row';
    row.append(paragraph(name));
    if (i === 0) row.append(button('정보', () => showCompanion(null, -1)));
    if (i > 0) row.append(button('정보', () => showCompanion(player.allies[i - 1], i - 1)));
    const actor=battle?.actors.find(a=>a.id===(i?'ally-'+(i-1):'hero'));
    const current=actor?.position||player.positions[i]||'front';
    for(const [position,label]of [['front','전열'],['back','후열']]){
      const canMove=!battle?.started||!!actor&&battle.waiting&&battle.activeId===actor.id&&actor.current.hp>0&&actor.ap>=100&&actor.waitedRound!==battle.round&&!blocked(actor)&&
        (position!=='front'||phoenixCanAdvance(actor))&&(!isPhoenix(actor)||position!=='back'||['leftWing','rightWing'].every(p=>phoenixHas(actor,p)));
      const choice=button(label,()=>{
        if(battle?.started){if(!canMove||current===position)return;playerChangeBattleFormation(position);}
        else {player.positions[i]=position;if(actor)actor.position=position;render();}
      },player.dead||!canMove||current===position);
      choice.setAttribute('aria-pressed',String(current===position));row.append(choice);
    }
    root.append(row);
  }
}
