"use strict";

// 장비의 방어 보너스는 전신 능력치에 합산하지 않고 해당 피격 부위에서만 더합니다.
function equipmentCoverage(id) {
  const item = GOODS[id];
  return item.defenseParts || [...new Set((item.slots || []).flatMap(slot => SLOT_PARTS[slot] || []))];
}
function equippedItems(actor) {
  const worn=actor.player || actor===player ? player.equipped : actor.equipped || [];
  const weapon=battle?.arenaWeapon;
  const usable=worn.filter(id=>equipmentFits(actor,id) &&
    (!battle?.arena || !GOODS[id]?.weaponType || !weapon && GOODS[id].weaponType==='knuckle'));
  if (weapon) {
    const id=materialVariantId('weapon_'+weapon,'wood');
    if (GOODS[id] && !GOODS[id].slots.some(slot=>slotBlocked(slot,actor))) usable.push(id);
  }
  return usable;
}
function partDefense(actor, part) {
  if (hasFlag(actor, 'fixedDef')) return 1;
  if (actor.mirrorDefense && Object.hasOwn(actor.mirrorDefense,part)) {
    return Math.max(0,actor.mirrorDefense[part]+effective(actor).def-actor.stats.def);
  }
  let defense = effective(actor).def;
  for (const id of equippedItems(actor)) {
    const item = GOODS[id];
    if (item && equipmentCoverage(id).includes(part) && !item.slots.some(slot => slotBlocked(slot, actor))) defense += gainAmount((item.bonuses?.def || 0)-(item.runeBonuses?.def||0), actor.player ? player.traits : actor.traits || []);
  }
  const guardWeapon=GOODS[actor.guardWeaponId],mat=materialForGood(guardWeapon);
  if(actor.guarding && mat)defense=defense*mat.guardDefense+(mat.guardStrength||0)*effective(actor).str;
  return Math.max(0, defense) * (emptySaintActive(actor) ? 2 : 1);
}
function equipmentDefenseScore(actor) {
  if (!actor) return 0;
  const parts = Object.keys(actor.body?.parts || BODY_PARTS).filter(part => !missingParts(actor.player ? null : actor).has(part));
  const base = effective(actor).def;
  return parts.length ? parts.reduce((sum, part) => sum + Math.max(0, partDefense(actor, part) - base), 0) / parts.length : 0;
}
function equipmentSpec(id) {
  const item = GOODS[id];
  if (!item) return '';
  const lines = [`[${item.grade}급] ${item.name}`, item.description || ''];
  lines.push(itemRequirementsText(item));
  if(item.accessoryBonus)lines.push('악세사리 착용 한도 +'+item.accessoryBonus+'칸');
  if(item.runes?.length)lines.push(item.runes.map(id=>CONTENT_DATA.tables.runes[id]?.description).join(" / "));
  if (item.attackRange) lines.push('공격 가능 열: ' + (ATTACK_RANGES[item.attackRange] || '무기 기준'));
  if (item.material)lines.push('소재: '+materialForGood(item)?.name||item.material);
  if (item.weaponCategory) {
    lines.push('무기 분류: ' + WEAPON_CATEGORIES[item.weaponCategory]);
    lines.push('무기 위력 '+item.weaponPower+" / 방어 "+Math.round(item.blockRate*100)+"% / 패링 "+Math.round(item.parryRate*100)+"% / 방어 무시 "+Math.round(item.armorIgnore*100)+'%');
    lines.push('최소 능력치: '+Object.entries(item.minStats||{}).map(([k,n])=>(STAT_DEFS[k]?.label||k)+' '+n).join(" / ")+' (장비 보너스 제외)');
    if(item.innateStatuses?.length)lines.push('기본 효과: '+item.innateStatuses.map(s=>(STATE_LABELS[s.id]||s.id)+' '+Math.round((s.chance??1)*100)+'%').join(" / "));
  }
  for (const [key, value] of Object.entries(item.bonuses || {})) {
    if (key === 'def' && !item.category?.startsWith('보석 장신구')) lines.push(`부위 방어 +${value}: ${equipmentCoverage(id).map(part => BODY_PARTS[part]).join(', ') || '지정 부위 없음'}`);else lines.push(`${STAT_DEFS[key]?.label || {
      inventorySlots: '물품 칸',
      magicSlots: '마법 칸',
      artSlots: '전투술 칸'
    }[key] || key} ${value >= 0 ? '+' : ''}${value}`);
  }
  lines.push('매입가 ' + Math.floor(item.price / 2) + '동화');
  return formatCharacterText(lines.join('\n'));
}
function equipmentLabel(id, text) {
  const wrap = document.createElement('span'),
    tooltip = document.createElement('span');
  wrap.className = 'equipment-tooltip';
  wrap.tabIndex = 0;
  wrap.append(paragraph(text, 'equipment-name'));
  tooltip.className = 'equipment-spec';
  tooltip.setAttribute('role', 'tooltip');
  tooltip.textContent = equipmentSpec(id);
  wrap.append(tooltip);
  return wrap;
}
function hasAttackTarget(actor, skill) {
  if (actor.side !== 'ally' || skill.action !== 'attack') return true;
  const target = pickedTarget(actor, skill),
    part = battle?.bodyTargets?.[target?.id];
  return attackReachable(actor, target, skill) && !!part && !!target?.body?.parts[part] && target.body.parts[part].hp > 0 && target.current.hp > 0;
}
function addImportant(id, count = 1) {
  if (!IMPORTANT_GOODS[id] || id==='identityCard' && count<0) return;
  if (count>0) discoverJournalEntry('items',id,IMPORTANT_GOODS[id]);
  player.importantItems = player.importantItems || {};
  const old = player.importantItems[id] || 0,
    next = Math.max(0, old + count);
  if (next) player.importantItems[id] = next;else delete player.importantItems[id];
  if (next !== old) announceItem(id, next - old, true);
}
function renderItemChanges() {
  const root = $('item-changes');
  root.replaceChildren();
  for (const change of itemChanges) {
    const node = paragraph(`${change.n > 0 ? '+' : "-"} ${(change.important ? IMPORTANT_GOODS[change.id] : GOODS[change.id])?.name || change.id}${Math.abs(change.n) > 1 ? " x" + Math.abs(change.n) : ''}`, 'item-change ' + (change.n > 0 ? 'item-gain' : 'item-loss'));
    root.append(node);
  }
  root.hidden = !itemChanges.length;
}
function clearItemChanges() {
  itemChanges = [];
  renderItemChanges();
}
function moneyIndependentChoice(choice) {
  if (excludedBy(choice.excludeConditions) || choice.anyConditions?.length && !choice.anyConditions.some(meets)) return false;
  if (choice.conditionMode === 'always') return true;
  const conditions = {
      ...(choice.conditions || {})
    },
    hadGold = !!conditions.gold;
  delete conditions.gold;
  const met = meets(conditions);
  return choice.conditionMode === 'forbid' ? !met || hadGold : met;
}
function equipmentFits(actor, id) {
  const item = GOODS[id];
  if (item && (actor.player || actor===player) && traitOn('polydactyly') && !item.weaponType && equipmentCoverage(id).some(part=>/Hand$|Foot$/.test(part))) return false;
  return !!item && item.kind === 'equipment' && meetsWeaponMinimum(actor, item);
}
// 종족 변경·이전 백업에서 맞지 않는 장비를 발견하면 효과를 차단하고 안전하게 회수합니다.
function reconcileSizeEquipment() {
  if (!hasRun || player.dead) return;
  const actors = [heroBody(), ...player.allies.map((_, i) => companionActor(i)).filter(Boolean)];
  for (const actor of actors) {
    const self = actor.player || actor === player,
      owner = self ? player : actor;
    const rejected = (owner.equipped || []).filter(id => !equipmentFits(actor, id));
    if (!rejected.length) continue;
    owner.equipped = owner.equipped.filter(id => equipmentFits(actor, id));
    if (self) {
      for (const slot of Object.keys(player.accessorySlots)) if (!equipmentFits(actor, player.accessorySlots[slot])) delete player.accessorySlots[slot];
    }
    for (const id of rejected) {
      const capacity = self ? limits().inventory : actorLimits(actor).inventory;
      if (inventoryCount(owner.inventory) < capacity) {
        if (self) addGood(id);else owner.inventory[id] = (owner.inventory[id] || 0) + 1;
      } else if (battle) battle.dropLoot.push(id);else {
        pendingLoot.push(id);
        lootOrigin = 'size';
        currentEvent = 'loot';
        typeToken = '';
      }
    }
    if (!self) {
      reconcileCompanionSkills(actor);
      const i = Number(actor.id.replace('ally-', ''));
      if (Number.isInteger(i) && player.allies[i]) saveCompanion(i, actor);
      if (actor.namedId) namedRecord(actor.namedId).snapshot = packCompanion(actor);
    }
  }
}

function stealthBonus() {
  const actor=heroBody();
  return equippedItems(actor).reduce((bonus,id)=>{
    const item=GOODS[id];
    return Math.max(bonus,item?.recipeSource?.type==='armor_lanternSneakSuit' &&
      !item.slots.some(slot=>slotBlocked(slot,actor)) ? item.stealthBonus || 0 : 0);
  },0);
}
function stealthSucceeds(qualified) {
  if(isIntoxicated())return false;
  const bonus=stealthBonus();
  return qualified || bonus>0 && Math.random()<bonus;
}
