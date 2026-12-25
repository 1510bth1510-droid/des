"use strict";

// systems/inventory.js: 관련 기능을 한 곳에 모아 관리합니다.
function playerCombatActor() {
  return battle?.actors.find(a => a.player) || {
    player: true,
    statuses: [],
    missing: player.missing
  };
}
function inventoryCount(inv = player.inventory) {
  return Object.entries(inv).reduce((n,[id,v])=>n+(v>0 ? isStackableGood(id) ? 1 : v : 0),0);
}
function limits() {
  const s = getStats();
  return devAdjustLimits({
    inventory: Math.max(1, 5 + s.inventorySlots+(genuineCount('starterPouch')>0?originConfig().pouchCapacity:0)),
    magic: Math.max(1, 1 + Math.floor(Math.max(0, s.mp - 50) / 50) + s.magicSlots),
    art: Math.max(2, 2 + Math.floor(Math.max(0, s.sp - 100) / 50) + (s.artSlots || 0)),
    magicComplexity: Math.max(0, s.wis + s.magicPower),
    artComplexity: Math.max(0, s.dex)
  });
}
function shopTier(id, grade = null) {
  const supplyPower=Math.max(combatPower(),['inn','tavern','restaurant','general','peddler','bookstore','apothecary'].includes(id)?chefLevel()*8:0);
  const tiers=(SHOPS[id]?.stockTiers||[]).filter(t=>t&&Number.isFinite(t.cash));
  return (grade===null?null:tiers.find(t=>t.grade===grade)) || tiers.filter(t=>supplyPower>=(t.minPower||0)).sort((a,b)=>(b.minPower||0)-(a.minPower||0))[0] || [...tiers].sort((a,b)=>(a.minPower||0)-(b.minPower||0))[0] || {grade:5,minPower:0,cash:0,offers:[]};
}

function buy(id,confirmed=false) {
  if (player.dead) return;
  const g = GOODS[id];
  const price=shopPurchasePrice(g);
  if (!g || battle || encounterShop?.refused || hasBattleAftermath() || !encounterShop || EVENTS[currentEvent]?.shop !== encounterShop.id || !encounterShop.stock.includes(id) || !shopStockAllowed(id, encounterShop.id) || player.gold < price) return notify("현재 구매할 수 없습니다.");
  const settlement=merchantSettlement(id,false,confirmed);if(!settlement)return;
  encounterShop.stock.splice(encounterShop.stock.indexOf(id), 1);
  // Physical tender and change were settled atomically above.
  if (encounterShop.counterfeits) {
    // Item count is already part of the settlement.
    encounterShop.counterfeits[id]=(encounterShop.counterfeits[id] || 0)+1;
    announceItem(id,1);
  } else {player.inventory[id]--;if(!player.inventory[id])delete player.inventory[id];addGood(id);}
  recordMorielTrade(settlement.paid/2,null,id);
  recordFenceTrade(settlement.paid/2);
  render();
  notify(g.name + " 구매 완료");
}
function sell(id,confirmed=false) {
  if (player.dead) return;
  const g = GOODS[id],
    price = itemSalePrice(g);
  if(!g)return;
  if (battle || encounterShop?.refused || hasBattleAftermath() || !encounterShop || EVENTS[currentEvent]?.shop !== encounterShop.id) return notify("물품 판매는 상점에서만 가능합니다.");
  if (!genuineCount(id)) return;
  if (GOODS[id]?.coinTicks || GOODS[id]?.banknote) return notify('주화와 어음은 은행에서 취급합니다.');
  if (!shopAccepts(id)) return notify("이 상점은 해당 종류의 물품을 매입하지 않습니다.");
  if((encounterShop.soldCount||0)>=(encounterShop.buybackLimit??20))return notify('이 상점의 이번 방문 매입 한도에 도달했습니다.');
  
  const settlement=merchantSettlement(id,true,confirmed);if(!settlement)return;
  announceItem(id,-1);
  encounterShop.soldCount=(encounterShop.soldCount||0)+1;
  if (encounterShop.id==='moriel' || shopStockAllowed(id, encounterShop.id)) encounterShop.stock.push(id);
  recordMorielTrade(settlement.paid/2, id);
  recordFenceTrade(settlement.paid/2);

  // Payment is held as physical coin stacks.
  render();
  notify(g.name + " 판매 완료");
}
function equipStandardItem(id, remove = false, hand = null) {
  const source = GOODS[id]?.rightHeldId || id;
  if (!remove && hand === 'leftHand') id = 'leftHeld_' + source;
  if (player.dead) return;
  if (battle && !canBattleEquip(heroBody())) return notify("전투 장비 교체 특성과 자신의 차례가 필요합니다.");
  const g = GOODS[id];
  if (!g || g.kind !== "equipment" || (remove ? !player.equipped.includes(id) : !genuineCount(source))) return;
  if(!remove && equipmentIssue(heroBody(),id))return notify(equipmentIssue(heroBody(),id));
  if (!remove && g.prosthetic && !prostheticAllowed(g.prosthetic)) return notify("해당 팔과 손 또는 다리와 발이 모두 결손이어야 합니다.");
  if (!remove && !g.prosthetic && g.slots.some(s => slotBlocked(s))) return notify("결손 또는 빙결 부위에는 장비를 장착할 수 없습니다.");
  const accessoryBefore={...player.accessorySlots};
  const inv = {
      ...player.inventory
    },
    eq = [...player.equipped];
  if (remove) {
    player.equipped = player.equipped.filter(x => x !== id);
    addGood(source);
  } else {
    const overlap = player.equipped.filter(x => equipmentSlotsOverlap(GOODS[x],g));
    addGood(source, -1);
    for (const x of overlap) {
      player.equipped = player.equipped.filter(y => y !== x);
      addGood(GOODS[x].rightHeldId || x);
    }
    player.equipped.push(id);
  }
  trimAccessoryEquipment(heroBody());
  if (inventoryCount() > limits().inventory) {
    player.accessorySlots=accessoryBefore;
    player.inventory = inv;
    player.equipped = eq;
    return notify("가방 용량 초과.");
  }
  checkDeath();
  if(battle) {if(g.weaponType)heroBody().musketState={stage:0};if(!remove)applyRelicCurse(heroBody());finishCombatItemTurn('장비 교체');}
  render();
  notify("장비를 변경했습니다. 칸/복잡도를 초과한 기술은 자동 해제됩니다.");
}
function skillConfig(kind) {
  return kind === "magic" ? {
    db: MAGIC,
    known: player.knownMagic,
    active: player.activeMagic,
    resource: "mp"
  } : {
    db: ARTS,
    known: player.knownArts,
    active: player.activeArts,
    resource: "sp"
  };
}
function weaponTypes(actor) {
  return [...equippedItems(actor).filter(id => GOODS[id] && !GOODS[id].slots.some(slot => slotBlocked(slot, actor))).map(id => GOODS[id].weaponCategory).filter(Boolean), 'unarmed'];
}
function weaponAllowed(a, skill) {
  const disarm=spellState(a,'무장 해제');
  if(disarm&&!disarm.fixed&&skill?.requiredWeaponType&&skill.requiredWeaponType!=='unarmed')return false;
  if (!anatomicalSkillAllowed(a,skill))return false;
  if (!skill || (skill.requiredNamed && a.namedId!==skill.requiredNamed) || !lukantaArtAllowed(a,skill)) return false;
  if (battle?.arenaWeapon) {
    if (skill===ARTS.basic || skill===ARTS.guard) return !!weaponForSkill(a,skill);
    if (skill.requiredWeaponType!==battle.arenaWeapon) return false;
  } else if (battle?.arena && !skill.innate && skill!==ARTS.basic && skill!==ARTS.guard && !['knuckle','unarmed'].includes(skill.requiredWeaponType)) return false;
  if (skill===ARTS.lilyBreadArt && a.namedId!=='lily' || skill===MAGIC.steinMend && a.namedId!=='stein') return false;
  if (skill===ARTS.monster_tidal && a.namedId!=='stein' && a.templateId!=='seaSerpent') return false;
  if (a.mirrorDefense && skill.requiredWeaponType) return true;
  if (devFlag('requirements') && devPartyActor(a)) return true;
  if (skill.requiredWeaponType) return !!weaponForSkill(a,skill) && Object.entries(weaponForSkill(a,skill).material==='wood'?{}:skill.minStats||{}).every(([k,n])=>(effective(a)[k]||0)>=n);
  if (skill.requiredAbility && !actorAbilities(a).has(skill.requiredAbility)) return false;
  if (skill === ARTS.basic) {
    const lost = missingParts(a.player ? null : a),
      frozen = frozenParts(a);
    return ['leftArm', 'rightArm'].some(part => !lost.has(part) && !frozen.has(part));
  }
  if (skill.requiredCategory) return equippedItems(a).some(id => GOODS[id].category === skill.requiredCategory && !GOODS[id].slots.some(slot => slotBlocked(slot, a)));
  return !skill.allowedWeapons || skill.allowedWeapons.includes('any') || skill.allowedWeapons.some(t => weaponTypes(a).includes(t));
}
function drinkBlessedWater(actor,bag=player.inventory){
 if(!battle||!actor||!canUseCombatItem(actor)||!(bag.blessedWater>0))return false;
 if(spellState(actor,'성수 축성'))return notify('이미 성수의 보호를 받고 있습니다.');
 if(bag===player.inventory){
  if(!genuineCount('blessedWater'))return false;
  addGood('blessedWater',-1);
 }else if(!--bag.blessedWater)delete bag.blessedWater;
 const id='spell_holy_4_4';
 spellPlan(actor,actor,id,MAGIC[id],99);
 finishCombatItemTurn('성수 마시기');render();return true;
}
function usePlayerItem(id) {
  if(id==='blessedWater'&&battle)return drinkBlessedWater(heroBody());
  if(GOODS[id]?.magicBook)return readSchoolBook(id);
  if(id==='apricusAcid')return useApricusAcid();
  if(id==='snakeOil')return useSnakeOil(id);
  if(traitOn('cannibal')&&isFood(id)&&!GOODS[id]?.donor)return;

  if (GOODS[id]?.abv!==undefined) return drinkAlcohol(id);
  if (spoilageItemLocked(id)) return;
  if (player.dead || !canUseCombatItem()) return;
  if (id==='ecologyDictionary' || id==='fieldBomb') return fieldItem(id);
  if (id==='tobacco') return smokeTobacco();
  if (id.startsWith('drug_')) return doseDrug(id);
  if (id.startsWith('formula_')) return learnMedicine(id);
  if (GOODS[id]?.donor && traitOn('cannibal')) return consumeKinPart(id);
  const g = GOODS[id];
  if (!g || !genuineCount(id) || g.kind !== "item" || !g.effects) return;
  if ((g.effects.learnMagic || []).some(id => !hasElementTalent(heroBody(), MAGIC[id]?.element))) return notify('이 마법을 배우려면 해당 속성의 재능이 필요합니다.');
  const e = g.effects,
    s = getStats();
  const useful = (e.towerTalent && !traitOn('element_'+e.towerTalent)) || knowledgeUseful(e) || Object.entries(e.restore || {}).some(([k, n]) => n > 0 && (k === "hp" && player.body ? Object.values(player.body.parts).some(p => p.hp > 0 && p.hp < p.max) : player.current[k] < s[k])) || Object.keys(e.stats || {}).length || (e.addStates || []).length || (e.removeStates || []).some(x => player.states.includes(x) || battle?.actors[0].statuses.some(st => st.id === x)) || (e.learnMagic || []).some(x => !player.knownMagic.includes(x)&&hasElementTalent(heroBody(),MAGIC[x]?.element)) || (e.learnArts || []).some(x => !player.knownArts.includes(x));
  if (!useful) return notify("지금은 효과가 없습니다.");
  if (!canPay({...e, goods:{...e.goods,[id]:(e.goods?.[id]||0)-1}})) return notify("자원이 부족합니다.");

  addGood(id, -1);
  recordLanguageReading(id);
  applyEffects(e);
  if (battle) for (const state of e.removeStates || []) battle.actors[0].statuses = battle.actors[0].statuses.filter(st => st.id !== state || st.permanent);
  finishCombatItemTurn();
  render();
  notify(g.name + (battle ? " 사용 / 행동력 100 소모" : " 사용"));
}
function reconcileSkills() {
  const l = limits();
  for (const kind of ['magic', 'art']) {
    const c = skillConfig(kind);
    for (let i = c.active.length - 1; i >= 0; i--) if (kind === 'art' && !weaponAllowed(playerCombatActor(), c.db[c.active[i]]) || kind === 'magic' && (c.db[c.active[i]].action === 'heal' && !phaseHealingAllowed(playerCombatActor()) || !hasElementTalent(playerCombatActor(), c.db[c.active[i]].element))) c.active.splice(i, 1);
    while (c.active.length > l[kind] || c.active.reduce((n, id) => n + c.db[id].complexity, 0) > l[kind + 'Complexity']) c.active.pop();
  }
}
function toggleSkill(kind, id) {
  if (player.dead || battle) return;
  const c = skillConfig(kind),
    l = limits(),
    skill = c.db[id];
  if (c.active.includes(id)) c.active.splice(c.active.indexOf(id), 1);else {
    if (!c.known.includes(id) || !skill) return;
    if (kind === 'magic' && !hasElementTalent(playerCombatActor(), skill.element)) return notify('해당 속성의 재능이 필요합니다.');
    if (kind === 'magic' && skill.action === 'heal' && !phaseHealingAllowed(playerCombatActor())) return notify('현재 회복 규칙에 따라 치유 마법을 장착할 수 없습니다.');
    if (kind === 'art' && !weaponAllowed(playerCombatActor(), skill)) return notify('필요 무기 미장착.');
    if (c.active.length >= l[kind] || c.active.reduce((n, x) => n + c.db[x].complexity, 0) + skill.complexity > l[kind + 'Complexity']) return notify('칸 또는 복잡도 한도가 부족합니다.');
    c.active.push(id);
  }
  render();
}
function usable(a, kind, id, release=false) {
  if(a.player && kind==='magic' && player.magicSealed) return false;
  const skill = (kind === 'magic' ? MAGIC : ARTS)[id];
  if (kind==='magic' && ['towerStop','towerCurse'].includes(id) && a.current.mp<skill?.cost) return false;
  if (!skill || !strangeCreatureSkillAllowed(a,skill) || !weaponSkillReady(a, skill) || (!release && !combatSpellAllowed(a,skill)) || !release && !(devFlag('freeAP')&&devPartyActor(a)) && a.ap<spellActionCost(a,skill,kind)) return false;
  const bypass = devFlag('ignoreStatus') && devPartyActor(a),
    requirements = devFlag('requirements') && devPartyActor(a);
  return (skill.action !== 'heal' || skill===ARTS.lilyBreadArt || skill.requiredNamed==='wanderingDoctor' || skill===ARTS.lukantaBreath || skill===ARTS.stitchwormSuture && a.templateId==='bestiary_156' || requirements || phaseHealingAllowed(a)) && (kind !== 'magic' || hasElementTalent(a, skill.element)) && activeSkills(a, kind).includes(id) && (bypass || !blocked(a) && !(kind === 'magic' ? hasStatus(a, 'silence') : skill.creatureAction!=='escapeMouth'&&hasStatus(a, 'blind')) && !customStatusFlag(a, kind === 'magic' ? 'blockMagic' : 'blockArts')) && weaponAllowed(a, skill) && (devFlag('freeSkills') && devPartyActor(a) || (kind==='art'&&skill.action==='attack'&&!!spellState(a,'신경 교란')) || canFundSkill(a, kind, kind==='art'?spellStaminaCost(a,skill):spellCost(a,skill)));
}
function announceItem(id, n, important = false) {
  if (!hasRun || equipmentTransfer || !n) return;
  if(itemChangeSource!=='event'){showItemToast(id,n,important);return;}
  const old = itemChanges.find(x => x.id === id && x.important === important && Math.sign(x.n) === Math.sign(n));
  if (old) old.n += n;else itemChanges.push({
    id,
    n,
    important
  });
  renderItemChanges();
}
function addGood(id, n = 1) {
  if(n>0)id=meatAcquisitionId(id);
  if(n>0&&['goldenSunfishEggFresh','goldenSunfishEggGold','goldenSunfishEggSpent'].includes(id))id=resolveItemSpec(id);
  if (n>0) discoverJournalEntry('items',id,GOODS[id]);
  if(n>0 && GOODS[id]?.uniqueKey){player.uniqueOwned ||= {};player.uniqueOwned[GOODS[id].uniqueKey]=true;}
  const count = player.inventory[id] || 0;
  trackPerishableFood(id,n,count);
  if(n>0&&Number.isFinite(GOODS[id]?.portionBorn)&&player.roadside.foodAges[id])player.roadside.foodAges[id].splice(-n,n,...Array(n).fill(GOODS[id].portionBorn));
  player.inventory[id] = count + n;
  trackFoundFood(id,n);
  if(n>0)recordPlant(id);
  if (!player.inventory[id]) delete player.inventory[id];
  announceItem(id, n);
}
function changeEquipment(id, remove = false, slot = null) {
  if (!remove && !genuineCount(GOODS[id]?.rightHeldId || id)) return;
  equipmentTransfer = true;
  try {
    if(!remove&&(GOODS[id]?.adaptiveSlots||GOODS[id]?.clothBase))return openClothPlacement(id);
    if (isAccessory(id)) return changeAccessory(id, remove, slot);
    equipStandardItem(id, remove, slot);
  } finally {
    equipmentTransfer = false;
  }
}
function use(id) {
  if(id==='blessedWater'&&battle)return drinkBlessedWater(battle.actors.find(a=>a.id===battle.activeId));
  if(GOODS[id]?.magicBook){if(!battle&&player.allies.length&&!itemTargetChosen){openItemTargets(id);return;}const actor=battle?.waiting?battle.actors.find(a=>a.id===battle.activeId&&a.side==="ally"):!itemTargetChosen||itemTargetIndex===null?heroBody():companionActor(itemTargetIndex);return readSchoolBook(id,actor||heroBody());}
  if(id==='apricusAcid')return useApricusAcid();
  if(studyForeignBook(id))return;
  if(id==='dryWood')return notify('부싯돌 또는 틴더박스를 사용하면 불을 피울 때 마른나무를 사용합니다.');
  if(['flint','tinderbox'].includes(id))return useCookingIgniter(id);
  if(id==='oldDebtBond')return notify(GOODS[id].description+'\n'+debtAddress());
  if(id==='necronomicon')return useNecronomicon();
  if(['crackedWatch','blankNotebook','wornDice','starterPouch','oldDebtBond'].includes(id))return notify(GOODS[id].description);
  sanitizeFoodRecovery(GOODS[id]);
  if(GOODS[id]?.coinTicks)return notify('주화는 거래에서 지불하거나 은행에서 환전합니다.');
  if(GOODS[id]?.banknote)return notify(GOODS[id].description);
  if(GOODS[id]?.cookingGrade)return readCookbook(id);
  if(id==='snakeOil')return useSnakeOil(id);
  if(spoilageItemLocked(id))return;
  if(GOODS[id]?.plant)return usePlant(id);
  if(traitOn('cannibal')&&isFood(id)&&!GOODS[id]?.donor)return notify('동족의 신체만 먹을 수 있습니다.');
  if (GOODS[id]?.abv!==undefined) return drinkAlcohol(id);
  if(GOODS[id]?.donor&&traitOn('cannibal'))return consumeKinPart(id);
  if(GOODS[id]?.cookingIngredients||GOODS[id]?.cookedComposition||id==='dish_cockatriceUnsafe')return eatDish(id);
  if (spoilageItemLocked(id)) return;
  if (!canUseCombatItem() || !genuineCount(id)) return;
  if (isFood(id) && !battle && mealScene()) return eatAtMeal(id);
  if(isFood(id)){if(!genuineCount(id)||!canUseCombatItem())return;consumeMealFood(id);if(battle)finishCombatItemTurn();render();return;}
  if (id==='glassBottle') return captureStitchworm();
  if (id==='medicalCloth') return openBleedingTargets();
  if (id==='ecologyDictionary' || id==='fieldBomb') return fieldItem(id);
  if (id==='tobacco') return smokeTobacco();
  if (id.startsWith('drug_')) return doseDrug(id);
  if (id.startsWith('formula_')) return learnMedicine(id);
  if (GOODS[id]?.donor && traitOn('cannibal')) return consumeKinPart(id);
  if (!battle && !player.allies.length) itemTargetIndex = null;
  if (!battle && !itemTargetChosen && player.allies.length) {
    openItemTargets(id);
    return;
  }
  if (GOODS[id]?.effects?.restore?.hp || GOODS[id]?.effects?.restoreLimb) {
    openHealingChoice(id);
    return;
  }
  const actor = battle?.waiting ? battle.actors.find(a => a.id === battle.activeId && a.side === "ally") : itemTargetIndex === null ? null : companionActor(itemTargetIndex);
  if (!actor || actor.player) return usePlayerItem(id);
  const g = GOODS[id],
    e = g?.effects;
  if (!g || g.kind !== "item" || !e || !player.inventory[id]) return;
  const stats = effective(actor);
  const useful = knowledgeUseful(e) || Object.entries(e.restore || {}).some(([k, n]) => n > 0 && (k === "hp" ? Object.values(actor.body.parts).some(p => p.hp > 0 && p.hp < p.max) : actor.current[k] < stats[k])) || Object.keys(e.stats || {}).length || (e.addStates || []).length || (e.learnMagic || []).some(x => !actor.knownMagic.includes(x)) || (e.learnArts || []).some(x => !actor.knownArts.includes(x)) || (e.removeStates || []).some(x => actor.statuses.some(s => s.id === x) || (actor.states || []).includes(x));
  if (!useful) return notify("동료에게 적용할 효과가 없습니다.");
  addGood(id, -1);
  for (const [k, n] of Object.entries(e.stats || {})) actor.stats[k] = (actor.stats[k] || 0) + (actor.player ? growthAmount(k, n) : gainAmount(n, actor.traits || []));
  clampActor(actor);
  for (const [k, n] of Object.entries(e.restore || {})) {
    if (k === "hp") healBody(actor, n);else actor.current[k] = clamp(actor.current[k] + n, 0, effective(actor)[k]);
  }
  actor.knownMagic = [...new Set([...actor.knownMagic, ...(e.learnMagic || []).filter(id => hasElementTalent(actor, MAGIC[id]?.element))])];
  actor.knownArts = [...new Set([...actor.knownArts, ...(e.learnArts || [])])];
  actor.states = [...new Set([...(actor.states || []), ...(e.addStates || []).filter(id => racialWorldStateAllowed(actor, id))])];
  for (const state of e.removeStates || []) {
    actor.statuses = actor.statuses.filter(s => s.id !== state || s.permanent);
    actor.states = (actor.states || []).filter(s => s !== state);
  }
  if (actor.current.hp <= 0 || DEATH_STATS.some(k => effective(actor)[k] <= 0)) {
    actor.current.hp = 0;
    if (battle) {
      battle.waiting = false;
      pumpBattle();
    }
  }
  finishCombatItemTurn();
  if (!battle && itemTargetIndex !== null) {
    saveCompanion(itemTargetIndex, actor);
    if (actor.current.hp <= 0) {
      const recovered = finishCompanions(player.allies.map((_, i) => companionActor(i)));
      if (recovered.length) offerLoot(recovered);
      $("companion-dialog").close();
    }
  }
  render();
  notify(`${g.name}을(를) ${actorName(actor)}에게 사용했습니다.`);
}
function shopAccepts(id, shop = encounterShop?.id) {
 const item=GOODS[id];if(!item||item.coinTicks||item.banknote||!shop)return false;
 const source=encounterShop?.id===shop?encounterShop:shop;
 return shopTagsAllow(id,source,'buyTags');
}
const BAG_STOCK_POWER = {5:0, 4:150, 3:300, 2:500, 1:800};
// 가방은 등급별로 해금하고, 그 밖의 1급 물품은 후반 상점 재고로 제한합니다.
function shopStockAllowed(id, shop, power = combatPower()) {
  const tagShop=encounterShop&&encounterShop.id===shop&&encounterShop.fence?encounterShop:shop;
  if(!shopTagsAllow(id,tagShop))return false;
  if (!regionalStockAllowed(id,shop)) return false;
  if (shop==='wandering') return !!GOODS[id]?.originContinents && !GOODS[id].originContinents.includes(currentRegion().continent);
  if (shop === 'usedBooks') return usedBook(id);
  if (id.startsWith('towerTalent_')) return false;
  const item = GOODS[id];
  if (item?.coinTicks || item?.banknote) return false;
  if (!item) return false;
  if (shop==='moriel' && morielCarriedCount(id)>0 || encounterShop?.fence || item.civilianClothing) return true;
  if(item.cookingGrade||item.regionalIngredient||item.cookingIngredients)return true;
  const threshold = item.bonuses?.inventorySlots > 0
    ? BAG_STOCK_POWER[item.grade] ?? 0
    : item.grade === 1 ? 800 : 0;
  return power >= threshold;
}
function generateShopStock(tier, shop) {
  if(shop==='wandering')return foreignTraderStock();
  if (shop === 'usedBooks') return usedBookStock();
  if (shop===UCUS_SHOP) return capShopStock(Object.keys(GOODS).filter(id=>GOODS[id].ucus),tier.maxStock ?? 5);
  const power = combatPower();
  if (shop === 'moriel') return morielStock(power);
  const tagCandidates=shopTagStock(tier,shop,power);
  const stock = [...tagCandidates,...rawShopStock(tier)].filter(id => shopStockAllowed(id, shop, power) &&
    (!mealHouse(shop) || !isSeafood(id) || portMeals()));
  const cap = tier.maxStock ?? 20;
  const ammo = ['gunpowder','musketBall'].filter(id => stock.includes(id)).slice(0, cap);
  for (const id of ammo) stock.splice(stock.indexOf(id), 1);
  const tagged=tagCandidates.filter(id=>stock.includes(id)).slice(0,Math.max(0,cap-ammo.length));
  const remainder=stock.filter(id=>!tagged.includes(id));
  const result=[...ammo,...tagged,...capShopStock(remainder,Math.max(0,cap-ammo.length-tagged.length))];
  return mealHouse(shop)?appendLocalAlcohol(result,cap):result;
}
function capShopStock(stock,max){stock=[...stock];for(let i=stock.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[stock[i],stock[j]]=[stock[j],stock[i]];}return stock.slice(0,Math.max(0,Math.floor(max)));}
function rawShopStock(tier) {
  if (tier.offers) return tier.offers.map(o=>({...o,id:shopOfferId(o)})).filter(o => GOODS[o.id] && Math.random() < (o.chance ?? 1)*shopSupplyChance(GOODS[o.id])*regionalOfferChance(GOODS[o.id])).flatMap(o => Array((o.min ?? 1) + Math.floor(Math.random() * ((o.max ?? o.min ?? 1) - (o.min ?? 1) + 1))).fill(o.id));
  return [...new Set((tier.stock || []).map(meatAcquisitionId))].filter(id => GOODS[id] && Math.random() < .65*regionalOfferChance(GOODS[id])).flatMap(id => Array(1 + Math.floor(Math.random() * Math.max(1, Math.min(5, GOODS[id].grade + Math.floor(combatPower() / 250))))).fill(id));
}
function isAccessory(id) {
  const slots = GOODS[id]?.slots || [];
  return slots.length === 1 && /^accessory[1-9][0-9]*$/.test(slots[0]);
}
function changeAccessory(id, remove, slot) {
  if (player.dead || battle && !canBattleEquip(heroBody())) return;
  player.accessorySlots = player.accessorySlots || {};
  if (!slot) slot = remove ? Object.keys(player.accessorySlots).find(s => player.accessorySlots[s] === id) : accessorySlotNames().find(s=>!player.accessorySlots[s]);
  if (!remove && !equipmentFits(heroBody(), id)) return notify('악세사리의 장비 규격이 맞지 않습니다.');
  if (!slot || !/^accessory[1-9][0-9]*$/.test(slot) || !remove && Number(slot.slice(9))>accessoryCapacity()) return notify('악세사리 칸 미선택.');
  const old = player.accessorySlots[slot];
  if (remove) {
    if (old !== id) return;
    if (inventoryCount() >= limits().inventory) return notify('가방 공간이 부족합니다.');
    player.equipped.splice(player.equipped.indexOf(id), 1);
    delete player.accessorySlots[slot];
    addGood(id);
    if (inventoryCount() > limits().inventory) {
      addGood(id, -1);
      player.equipped.push(id);
      player.accessorySlots[slot] = id;
      return notify('장비를 벗으면 가방 공간이 부족합니다.');
    }
  } else {
    if (!player.inventory[id]) return;
    if (old) {
      const oldIndex = player.equipped.indexOf(old);
      if (oldIndex >= 0) player.equipped.splice(oldIndex, 1);
      addGood(old);
    }
    addGood(id, -1);
    player.accessorySlots[slot] = id;
    player.equipped.push(id);
    if (inventoryCount() > limits().inventory) {
      player.equipped.pop();
      delete player.accessorySlots[slot];
      addGood(id);
      if (old) {
        addGood(old, -1);
        player.equipped.push(old);
        player.accessorySlots[slot] = old;
      }
      return notify('가방 공간이 부족합니다.');
    }
  }
  checkDeath();
  if(battle)finishCombatItemTurn('장비 교체');
  render();
}
function healingActor() {
  return battle?.waiting ? battle.actors.find(a => a.id === battle.activeId && a.side === 'ally') : itemTargetIndex === null ? heroBody() : companionActor(itemTargetIndex);
}
function canRestoreLimb(a, part, allowCongenital = false) {
  if (bodyRecoveryBlocked(a)) return false;
  if (!allowCongenital && congenitalParts(a).has(part)) return false;
  if (!a?.body?.parts[part] || (vitalParts(a).includes(part) && !isZakd(a)) || a.body.parts[part].hp > 0) return false;
  const side = part.startsWith('left') ? 'left' : part.startsWith('right') ? 'right' : '';
  if(part.endsWith('Arm')&&a.body.parts[side+'Shoulder']?.hp<=0)return false;
  if (part.endsWith('Hand') && a.body.parts[side + 'Arm']?.hp <= 0) return false;
  if (part.endsWith('Foot') && a.body.parts[side + 'Leg']?.hp <= 0) return false;
  return true;
}
function openHealingChoice(id, recipient=null) {
  const actor = recipient || healingActor(),
    g = GOODS[id];
  if (!actor || !player.inventory[id]) return;
  const root = $('healing-parts');
  root.replaceChildren();
  for (const [part, p] of Object.entries(actor.body.parts)) {
    const eligible = isZakd(actor) && zakdIsPotion(id) ? canRestoreLimb(actor,part) || p.hp>0 : isZakd(actor) && g.effects.restore?.hp ? p.hp>0 : g.effects.restoreLimb ? canRestoreLimb(actor, part) : p.hp > 0 && (!bodyRecoveryBlocked(actor) && (actor.player && traitOn('painInsensitivity') || p.hp < p.max) || (g.effects.restore.mp||0)>0 && actor.current.mp<effective(actor).mp);
    root.append(button(`${BODY_PARTS[part]} / ${actor.player && traitOn('painInsensitivity') ? (p.hp<=0?'결손':'결손 없음') : p.hp+'/'+p.max}${g.effects.restoreLimb && congenitalParts(actor).has(part) ? " / 선천 결손: 일반 재생 불가" : ''}`, () => applyHealingItem(id, part, recipient), !eligible));
  }
  $('healing-dialog').showModal();
}
function applyHealingItem(id, part, recipient=null) {
  sanitizeFoodRecovery(GOODS[id]);
  if (!canUseCombatItem()) return;
  const a = recipient || healingActor(),
    g = GOODS[id],
    p = a?.body?.parts[part];
  if (!p || !genuineCount(id)) return;
  if (recipient && !battle?.actors.includes(recipient)) return;
  if (isZakd(a) && g.effects.restore?.hp) {
    if (!applyZakdPotion(a,id,part,battle?.actors.find(actor=>actor.id===battle.activeId) || heroBody())) return;
  } else if (g.effects.restoreLimb) {
    if (!restoreBodyPart(a, part)) return;
  } else {
    const mana=g.effects.restore.mp || 0, maxMana=effective(a).mp;
    if (p.hp <= 0 || (bodyRecoveryBlocked(a) || p.hp >= p.max) && (!mana || a.current.mp>=maxMana)) return;
    if (!bodyRecoveryBlocked(a)) p.hp = Math.min(p.max, p.hp + g.effects.restore.hp);
    if (mana) a.current.mp=Math.min(maxMana,a.current.mp+mana);
  }
  addGood(id, -1);
  finishCombatItemTurn();
  if (!battle && itemTargetIndex !== null) saveCompanion(itemTargetIndex, a);
  $('healing-dialog').close();
  render();
  notify(`${g.name} 사용 / ${BODY_PARTS[part]}`);
  if (itemTargetIndex !== null && player.allies[itemTargetIndex] && $('companion-dialog').open) showCompanion(player.allies[itemTargetIndex], itemTargetIndex);
}

function canUseCombatItem(actor = null) {
  if (battle?.arena) return false;
  if (!battle) return true;
  const active=battle.actors.find(a=>a.id===battle.activeId && a.side==='ally');
  return !!(battle.started && battle.waiting && active && !active.swallowedBy && active.current.hp>0 && active.ap>=100 && (!actor || active.id===actor.id));
}
function finishCombatItemTurn(label='물품 사용') {
  if (!battle?.waiting) return;
  const active=battle.actors.find(a=>a.id===battle.activeId);
  if (!active) return;
  const slime=spellState(active,'독 점액');
  if(slime&&slime.last!==battle.round){slime.last=battle.round;spellPoison(spellActor(slime.source),active,1);}
  actionNotice(active,label);
  active.ap=Math.max(0,active.ap-100);
  active.guarding=false;
  active.guardProfile=null;
  log(`${actorName(active)}: ${label} / 행동력 100 소모`);
  battle.waiting=false;
  pumpBattle();
}


function useEnemyCombatItem(actor) {
  if(useEnemyDrug(actor))return true;
  if (actor.ap < 100 || blocked(actor)) return false;
  const stats = effective(actor);
  for (const [id, quantity] of Object.entries(actor.inventory || {})) {
    const item = GOODS[id], effects = foodRecoveryEffects(item);
    if (quantity < 1 || item?.kind !== 'item' || !effects) continue;
    if(item.magicBook){const result=learnSchoolMagic(actor,item.effects.learnMagic[0]);if(!result.attempt)continue;actor.ap-=100;if(result.success)actor.magic=rankCombatSkills(actor,"magic",actor.knownMagic);log(actorName(actor)+": "+result.issue);return true;}
    const healing = (effects.restore?.hp || 0) > 0 && actor.current.hp < stats.hp * .65;
    const resources = ['sp','mp'].filter(key =>
      (effects.restore?.[key] || 0) > 0 && actor.current[key] < stats[key] * .35);
    const cures = (effects.removeStates || []).filter(id =>
      actor.states.includes(id) || actor.statuses.some(status => status.id === id && !status.permanent));
    const limb = effects.restoreLimb && Object.keys(actor.body.parts).find(part => canRestoreLimb(actor, part));
    const growth = Object.entries(effects.stats || {}).filter(([key, n]) => key !== 'up' && n !== 0);
    const studied = actor.namedId === 'moriel' && /책|서적|교본/.test(item.category || '');
    const buffs = (effects.addStates || []).filter(id => BATTLE_STATUSES[id]?.beneficial &&
      !actor.statuses.some(status => status.id === id) && !isImmune(actor, id));
    const arts = (effects.learnArts || []).filter(id => ARTS[id] && !actor.knownArts.includes(id));
    const magic = (effects.learnMagic || []).filter(id => MAGIC[id] &&
      hasElementTalent(actor, MAGIC[id].element) && !actor.knownMagic.includes(id));
    if (!healing && !resources.length && !cures.length && !limb && !(growth.some(([,n]) => n > 0) && !studied) && !buffs.length && !arts.length && !magic.length) continue;
    if (--actor.inventory[id] === 0) delete actor.inventory[id];
    recordMorielConsumption(actor, id);
    actor.ap -= 100;
    actor.guarding = false;
    if (healing) healBody(actor, effects.restore.hp);
    for (const key of resources) actor.current[key] = Math.min(stats[key], actor.current[key] + effects.restore[key]);
    for (const state of cures) {
      actor.states = actor.states.filter(id => id !== state);
      actor.statuses = actor.statuses.filter(status => status.id !== state || status.permanent);
      delete actor.worldStatusStacks?.[state];
      delete actor.worldStatusHours?.[state];
    }
    if (limb) restoreBodyPart(actor, limb);
    if (!studied) for (const [key, amount] of growth) actor.stats[key] = (actor.stats[key] || 0) + amount;
    for (const id of buffs) addStatus(actor, {id});
    if (arts.length) { actor.knownArts.push(...arts); actor.arts = rankCombatSkills(actor,'art',actor.knownArts); }
    if (magic.length) { actor.knownMagic.push(...magic); actor.magic = rankCombatSkills(actor,'magic',actor.knownMagic); }
    clampActor(actor);
    actionNotice(actor, item.name + ' 사용');
    log(actorName(actor) + ': ' + item.name + " 사용 / 행동력 100 소모");
    return true;
  }
  return false;
}

function captureStitchworm() {
  if (!battle) return notify('스티치웜 생포: 전투 중 유리병 사용.');
  const actor=battle.actors.find(a=>a.side==='ally' && a.id===battle.activeId);
  const target=living('enemy').find(a=>a.id===battle.targetId && a.templateId==='bestiary_156');
  if (!actor || !canUseCombatItem(actor) || !genuineCount('glassBottle')) return;
  if (!target) return notify('스티치웜 미선택.');
  if (actor.ap<2*Math.max(0,target.ap)) return notify('아군의 행동력이 스티치웜의 두 배 이상이어야 합니다.');
  addGood('glassBottle',-1);
  addGood('capturedStitchworm');
  target.captured=true;
  target.body.fatal=true;
  delete target.pendingCast;
  battle.targetId=living('enemy')[0]?.id || null;
  log(actorName(actor)+" / "+actorName(target)+' 생포');
  finishCombatItemTurn('유리병 사용');
  render();
}
