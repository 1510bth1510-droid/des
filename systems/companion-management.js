'use strict';

// 동료마다 독립 가방·학습 목록·장착 목록·성장 포인트를 보관합니다.
let companionTab = 'stats';
function actorLimits(actor) {
  const s = effective(actor);
  return devAdjustLimits({
    inventory: Math.max(1, 1 + (s.inventorySlots || 0)),
    magic: Math.max(1, 1 + Math.floor(Math.max(0, s.mp - 50) / 50) + (s.magicSlots || 0)),
    art: Math.max(2, 2 + Math.floor(Math.max(0, s.sp - 100) / 50) + (s.artSlots || 0)),
    magicComplexity: Math.max(0, s.wis + s.magicPower),
    artComplexity: Math.max(0, s.dex)
  });
}
function companionRefresh(index, actor) {
  if (!battle && (actor.current.hp <= 0 || DEATH_STATS.some(k => effective(actor)[k] <= 0))) {
    saveCompanion(index, actor);
    if (actor.namedId) killNamed(actor);
    const recovered = finishCompanions(player.allies.map((_, i) => i === index ? actor : companionActor(i)));
    if (recovered.length) offerLoot(recovered);
    $('companion-dialog').close();
    render();
    return;
  }
  reconcileCompanionSkills(actor);
  saveCompanion(index, actor);
  if (actor.namedId) namedRecord(actor.namedId).snapshot = packCompanion(actor);
  render();
  if ($('companion-dialog').open) showCompanion(player.allies[index], index);
}
function companionRaise(index, key) {
  if (battle || !STAT_DEFS[key]) return;
  const a = companionActor(index);
  if (!a || a.statPoints <= 0) return;
  a.stats[key] += gainAmount(STAT_DEFS[key].step, a.traits);
  a.statPoints--;
  clampActor(a);
  finishCombatItemTurn();
  companionRefresh(index, a);
}
function companionToggleSkill(index, kind, id) {
  if (battle) return;
  const a = companionActor(index),
    db = kind === 'magic' ? MAGIC : ARTS,
    active = kind === 'magic' ? a.magic : a.arts,
    known = kind === 'magic' ? a.knownMagic : a.knownArts,
    skill = db[id],
    cap = actorLimits(a);
  if (!skill || !known.includes(id)) return;
  if (active.includes(id)) active.splice(active.indexOf(id), 1);else {
    if (kind === 'magic' && !hasElementTalent(a, skill.element) || kind === 'art' && !weaponAllowed(a, skill) || active.length >= cap[kind] || active.reduce((n, id) => n + db[id].complexity, 0) + skill.complexity > cap[kind + 'Complexity']) return notify("재능 / 무기 / 장착 수 / 복잡도 조건 미충족.");
    active.push(id);
  }
  companionRefresh(index, a);
}
function transferCompanionItem(index, id, toCompanion = true) {
  if (battle) return;
  const a = companionActor(index);
  if (!a) return;
  const from = toCompanion ? player.inventory : a.inventory,
    to = toCompanion ? a.inventory : player.inventory,
    max = toCompanion ? actorLimits(a).inventory : limits().inventory;
  if (!(toCompanion ? genuineCount(id)>0 : from[id]>0) || inventoryCount(to) >= max) return notify('물품 또는 가방 공간이 부족합니다.');
  from[id]--;
  if (!from[id]) delete from[id];
  to[id] = (to[id] || 0) + 1;
  announceItem(id, toCompanion ? -1 : 1);
  companionRefresh(index, a);
}
function equipCompanionOwned(index, id, remove = false) {
  const a = companionActor(index),
    item = GOODS[id];
  if (!a || !item || item.kind !== 'equipment' || battle && !canBattleEquip(a)) return;
  if(!remove&&(item.adaptiveSlots||item.clothBase)&&!placingCompanionCloth)return openCompanionClothPlacement(index,id,true);
  const bag = copy(a.inventory),
    eq = [...a.equipped];
  if (remove) {
    const i = a.equipped.indexOf(id);
    if (i < 0) return;
    a.equipped.splice(i, 1);
    a.inventory[id] = (a.inventory[id] || 0) + 1;
  } else {
    if (!equipmentFits(a, id)) return notify('동료와 장비 규격이 맞지 않습니다.');
    if (!a.inventory[id] || item.slots.some(slot => slotBlocked(slot, a))) return;
    if (item.prosthetic && !canWearProsthetic(a, item.prosthetic)) return;
    if (isAccessory(id) && a.equipped.filter(isAccessory).length >= accessoryCapacity(a)) return;
    const conflicts = isAccessory(id) ? [] : a.equipped.filter(other => !isAccessory(other) && equipmentSlotsOverlap(GOODS[other],item));
    a.inventory[id]--;
    if (!a.inventory[id]) delete a.inventory[id];
    for (const old of conflicts) {
      a.equipped.splice(a.equipped.indexOf(old), 1);
      a.inventory[old] = (a.inventory[old] || 0) + 1;
    }
    a.equipped.push(id);
  }
  trimAccessoryEquipment(a,a.inventory);
  if (inventoryCount(a.inventory) > actorLimits(a).inventory) {
    a.inventory = bag;
    a.equipped = eq;
    return notify('동료 가방 공간이 부족합니다.');
  }
  clampActor(a);
  finishCombatItemTurn();
  companionRefresh(index, a);
}
function companionUseOwned(index, id, part = null) {
  const a = companionActor(index),
    g = GOODS[id],
    e = g?.effects;
  if (!a || !a.inventory[id] || !e || g.kind !== 'item' || !canUseCombatItem(a)) return;
  if(id==='blessedWater'&&battle)return drinkBlessedWater(a,a.inventory);
  if(g.magicBook){
    const result=learnSchoolMagic(a,e.learnMagic[0]);
    if(result.attempt){finishCombatItemTurn();companionRefresh(index,a);}
    return notify(result.issue);
  }
  if (e.restore?.hp || e.restoreLimb) {
    if (!part) {
      const root = $('healing-parts');
      root.replaceChildren();
      for (const [key, p] of Object.entries(a.body.parts)) {
        const allowed = isZakd(a) && e.restore?.hp ? p.hp>0 || zakdIsPotion(id) && canRestoreLimb(a,key) : e.restoreLimb ? canRestoreLimb(a, key) : p.hp > 0 && p.hp < p.max;
        root.append(button(`${BODY_PARTS[key]} ${p.hp}/${p.max}${e.restoreLimb && congenitalParts(a).has(key) ? " / 선천 결손: 일반 재생 불가" : ''}`, () => {
          companionUseOwned(index, id, key);
          $('healing-dialog').close();
        }, !allowed));
      }
      $('healing-dialog').showModal();
      return;
    }
    const p = a.body.parts[part];
    if (isZakd(a) && e.restore?.hp) {
      if (!applyZakdPotion(a,id,part,a)) return;
    } else if (e.restoreLimb) {
      if (!restoreBodyPart(a, part)) return;
    } else {
      if (!p || p.hp <= 0 || p.hp >= p.max) return;
      p.hp = Math.min(p.max, p.hp + e.restore.hp);
    }
  }
  if ((e.learnMagic || []).some(id => !hasElementTalent(a, MAGIC[id]?.element))) return notify('동료에게 해당 속성 재능이 없습니다.');
  if (!part && !Object.keys(e.stats || {}).length && !(e.addStates || []).length && !(e.removeStates || []).some(id => a.states.includes(id) || a.statuses.some(s => s.id === id)) && !(e.learnMagic || []).some(id => !a.knownMagic.includes(id)) && !(e.learnArts || []).some(id => !a.knownArts.includes(id)) && !Object.entries(e.restore || {}).some(([k, n]) => n > 0 && a.current[k] < effective(a)[k]) && !e.resist) return notify('동료에게 적용할 효과가 없습니다.');
  a.inventory[id]--;
  if (!a.inventory[id]) delete a.inventory[id];
  for (const [k, n] of Object.entries(e.stats || {})) a.stats[k] = (a.stats[k] || 0) + gainAmount(n, a.traits);
  for (const [k, n] of Object.entries(e.restore || {})) if (k !== 'hp') a.current[k] = clamp(a.current[k] + n, 0, effective(a)[k]);
  a.knownMagic = [...new Set([...a.knownMagic, ...(e.learnMagic || [])])];
  a.knownArts = [...new Set([...a.knownArts, ...(e.learnArts || [])])];
  a.states = [...new Set([...a.states, ...(e.addStates || []).filter(id => racialWorldStateAllowed(a, id))])].filter(x => !(e.removeStates || []).includes(x));
  a.statuses = a.statuses.filter(s => !(e.removeStates || []).includes(s.id) || s.permanent);
  if (e.resist) Object.assign(a.resist, e.resist);
  announceItem(id, -1);
  clampActor(a);
  finishCombatItemTurn();
  companionRefresh(index, a);
}
