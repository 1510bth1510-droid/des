'use strict';

/* 동료 인스턴스·장비·공동 가방. 배열 인덱스로 같은 종류의 동료도 독립 저장합니다. */
let selectedCompanion = null,
  itemTargetIndex = null,
  itemTargetChosen = false;
function actorEquippedStats(actor) {
  const result = {
    ...actor.stats
  };
  for (const id of actor.equipped || []) {
    const item = GOODS[id];
    if (!item || !equipmentFits(actor, id) || item.slots.some(slot => slotBlocked(slot, actor))) continue;
    for (const [key, amount] of Object.entries(item.bonuses || {})) if (key !== 'def' || item.category?.startsWith('보석 장신구')) result[key] = (result[key] || 0) + gainAmount(amount, actor.traits || []);
    result.def += gainAmount(item.runeBonuses?.def||0,actor.traits||[]);
  }
  applyWorldStatusStats(result, actor);
  return result;
}
// 템플릿에서도 양손 무기, 한쪽 손발만 남은 장갑·신발, 악세사리 5개 제한을 적용합니다.
function validEquipment(ids, actor) {
  const selected = [];
  for (const id of [...(ids||[]).filter(id=>!isAccessory(id)),...(ids||[]).filter(isAccessory)]) {
    const item = GOODS[id];
    if (!item || item.kind !== 'equipment' || !equipmentFits(actor, id) || item.slots.some(slot => slotBlocked(slot, actor)) || item.prosthetic && !canWearProsthetic(actor, item.prosthetic)) continue;
    if (isAccessory(id)) {
      if (selected.filter(isAccessory).length < accessoryCapacity(actor,selected)) selected.push(id);
      continue;
    }
    if (!selected.some(other => !isAccessory(other) && equipmentSlotsOverlap(GOODS[other],item))) selected.push(id);
  }
  return selected;
}
function packCompanion(actor) {
  return {
    namedId: actor.namedId || null,
    soulDebt:actor.soulDebt || 0,
    bleedingWounds:copy(actor.bleedingWounds || {}),
    garmentWetness:copy(actor.garmentWetness||{}),regrowthDue:copy(actor.regrowthDue||{}),
    thermalExposure:copy(actor.thermalExposure||null),drugTolerance:copy(actor.drugTolerance||{}),sanity:actor.current.sanity??100,
    race: actor.race || 'human',
    physicalResistance: actor.physicalResistance,
    inventory: copy(actor.inventory || {}),
    knownMagic: [...(actor.knownMagic || actor.magic || [])],
    knownArts: [...(actor.knownArts || actor.arts || [])],
    resist: copy(actor.resist || {}),
    xp: actor.xp || 0,
    statPoints: actor.statPoints || 0,
    awardedLevel: actor.awardedLevel || 0,
    worldStatusStacks: copy(actor.worldStatusStacks || {}),
    worldStatusHours: copy(actor.worldStatusHours || {}),
    body: copy(actor.body),
    stats: copy(actor.stats),
    states: [...(actor.states || [])],
    missing: [...actor.missing],
    congenitalMissing: [...congenitalParts(actor)],
    sp: actor.current.sp,
    mp: actor.current.mp,
    equipped: [...(actor.equipped || [])],
    arts: [...(actor.arts || [])],
    magic: [...(actor.magic || [])],
    traits: [...(actor.traits || [])]
  };
}
function saveCompanion(index, actor) {
  player.allyData = player.allyData || {};
  player.allyData[index] = packCompanion(actor);
}
function companionActor(index) {
  const id = player.allies[index];
  if (!id || !ALLIES[id]) return null;
  const active = battle?.actors.find(a => a.id === `ally-${index}`);
  if (active) return active;
  const actor = makeActor(ALLIES[id], 'ally', index),
    saved = player.allyData?.[index];
  if (saved) {
    applyActorSnapshot(actor, saved);
    actor.stats = copy(saved.stats);
    actor.body = copy(saved.body);
    actor.states = [...(saved.states || [])];
    actor.missing = [...(saved.missing || [])];
    actor.equipped = [...(saved.equipped || [])];
    actor.arts = [...(saved.arts || actor.arts)];
    actor.magic = [...(saved.magic || actor.magic)];
    actor.traits = [...(saved.traits || actor.traits)];
    actor.current = {
      hp: 0,
      sp: saved.sp,
    sanity:saved.sanity??100,
      mp: saved.mp
    };
    attachBodyHP(actor);
  }
  reconcileCompanionSkills(actor);
  actor.position = player.positions?.[index + 1] || 'front';
  if (!saved) saveCompanion(index, actor);
  return actor;
}
function equipCompanion(index, id, remove = false, itemIndex = null) {
  if (player.dead) return;
  const actor = companionActor(index),
    item = GOODS[id];
  if (!actor || !item || item.kind !== 'equipment' || !remove && !genuineCount(id) || battle && !canBattleEquip(actor)) return;
  if(!remove&&(item.adaptiveSlots||item.clothBase)&&!placingCompanionCloth)return openCompanionClothPlacement(index,id);
  if (!remove && (!equipmentFits(actor, id) || item.slots.some(slot => slotBlocked(slot, actor)) || item.prosthetic && !canWearProsthetic(actor, item.prosthetic))) return notify('착용할 수 있는 신체 부위나 물품이 없습니다.');
  const originalBag = copy(player.inventory),
    originalEquipment = [...actor.equipped];
  equipmentTransfer = true;
  try {
    if (remove) {
      const i = itemIndex ?? actor.equipped.indexOf(id);
      if (actor.equipped[i] !== id) return;
      actor.equipped.splice(i, 1);
      addGood(id);
    } else {
      if (isAccessory(id) && actor.equipped.filter(isAccessory).length >= accessoryCapacity(actor)) return notify('현재 악세사리 착용 한도에 도달했습니다.');
      const conflicts = isAccessory(id) ? [] : actor.equipped.filter(other => !isAccessory(other) && equipmentSlotsOverlap(GOODS[other],item));
      addGood(id, -1);
      for (const other of conflicts) {
        actor.equipped.splice(actor.equipped.indexOf(other), 1);
        addGood(other);
      }
      actor.equipped.push(id);
    }
    trimAccessoryEquipment(actor,player.inventory);
    if (inventoryCount() > limits().inventory) {
      player.inventory = originalBag;
      actor.equipped = originalEquipment;
      return notify('가방 공간이 부족합니다.');
    }
    syncBodyMax(actor, effective(actor).hp);
    reconcileCompanionSkills(actor);
    saveCompanion(index, actor);
    if (actor.namedId) namedRecord(actor.namedId).snapshot = packCompanion(actor);
  } finally {
    equipmentTransfer = false;
  }
  if(battle){actor.musketState={stage:0};if(!remove)applyRelicCurse(actor);finishCombatItemTurn('장비 교체');}
  render();
  showCompanion(player.allies[index], index);
}
function openItemTargets(id) {
  if (!GOODS[id]?.effects || !genuineCount(id) || player.dead) return;
  const root = $('item-targets');
  root.replaceChildren(button(player.name, () => useOnTarget(id, null)));
  player.allies.forEach((kind, index) => root.append(button(`${ALLIES[kind].name} ${index + 1}`, () => useOnTarget(id, index))));
  if (!$('item-target-dialog').open) $('item-target-dialog').showModal();
}
function useOnTarget(id, index) {
  if (battle) return;
  itemTargetIndex = index;
  itemTargetChosen = true;
  $('item-target-dialog').close();
  try {
    use(id);
  } finally {
    itemTargetChosen = false;
    if (index !== null && player.allies[index] && $('companion-dialog').open) showCompanion(player.allies[index], index);
  }
}
// 승리·도주 시 생존 동료를 압축 재배열하고, 사망자의 장비만 한 번 반환합니다.
function finishCompanions(actors) {
  const recovered = [],
    ids = [],
    saved = {},
    positions = [player.positions?.[0] || 'front'];
  for (let i = 0; i < player.allies.length; i++) {
    const actor = actors.find(a => a.id === `ally-${i}`) || companionActor(i);
    if (!actor) continue;
    if (actor.current.hp <= 0 || DEATH_STATS.some(key => effective(actor)[key] <= 0)) {
      if (actor.namedId) killNamed(actor);
      recovered.push(...(actor.equipped || []), ...bagItems(actor.inventory));
      actor.equipped = [];
      continue;
    }
    saved[ids.length] = packCompanion(actor);
    ids.push(player.allies[i]);
    positions.push(actor.position || 'front');
  }
  player.allies = ids;
  player.allyData = saved;
  player.positions = positions;
  while (player.positions.length < MAX_COMPANIONS+1) player.positions.push('front');
  return recovered;
}
function offerLoot(items) {
  pendingLoot.push(...items);
  lootOrigin = 'companion';
  if (limits().inventory - inventoryCount() >= pendingLoot.length) {
    while (pendingLoot.length) addGood(pendingLoot.shift());
    lootOrigin = null;
  } else {
    if(!hasBattleAftermath())currentEvent = 'loot';
    typeToken = '';
  }
}
// 숫자가 작은 등급부터, 같은 등급이면 가격순으로 실제 판매 재고의 무기를 착용합니다.
function merchantWeapons(stock, race = 'human') {
  const weapons = [...stock].filter(id => GOODS[id]?.weaponCategory && equipmentFits({
    race, stats: SOCIAL_NPCS.merchant.stats
  }, id)).sort((a, b) => GOODS[a].grade - GOODS[b].grade || (GOODS[b].weaponPower||0) - (GOODS[a].weaponPower||0) || GOODS[b].price - GOODS[a].price);
  if (!weapons.length) return [];
  const topGrade = GOODS[weapons[0]].grade;
  return validEquipment(weapons.filter(id => GOODS[id].grade === topGrade), {
    race,
    stats: SOCIAL_NPCS.merchant.stats,
    missing: [],
    statuses: []
  });
}
function merchantArts(stock, race = 'human') {
  const gear = merchantWeapons(stock, race);
  return ['basic','guard',...new Set(gear.flatMap(id=>Object.keys(ARTS).filter(key=>ARTS[key].grade===5&&ARTS[key].requiredWeaponType===GOODS[id].weaponType)))];
}
function canWearProsthetic(actor, part) {
  const missing = missingParts(actor),
    side = part.startsWith('left') ? 'left' : 'right';
  if(part.endsWith('Arm')&&missing.has(side+'Shoulder'))return false;
  return missing.has(part) && missing.has(side + (part.endsWith('Arm') ? 'Hand' : 'Foot'));
}
