"use strict";

function recordMorielTrade(amount, soldId = null, boughtId = null) {
  if (encounterShop?.id !== 'moriel') return;
  const ledger = player.morielTrade ||= {total:0, sold:{}};
  ledger.total += amount;
  updateAffinityMilestones();
  if (soldId) ledger.sold[soldId] = (ledger.sold[soldId] || 0) + 1;
  if (boughtId && morielCarriedCount(boughtId)>0) {
    ledger.boughtBack ||= {};
    ledger.boughtBack[boughtId]=(ledger.boughtBack[boughtId] || 0)+1;
  }
}

function recordMorielConsumption(actor, id, amount = 1) {
  if (actor.namedId !== 'moriel' || actor.side !== 'enemy') return;
  const spent = player.morielTrade.spent ||= {};
  spent[id] = (spent[id] || 0) + amount;
}

const MORIEL_GRADE_POWER={5:0,4:150,3:350,2:650,1:800};
function morielCarriedCount(id) {
  const ledger=player.morielTrade || {};
  return Math.max(0,(ledger.sold?.[id] || 0)-(ledger.boughtBack?.[id] || 0)-(ledger.spent?.[id] || 0));
}
function morielStock(power=combatPower()) {
  const count=generateShopStock(shopTier('peddler'),'peddler').length;
  const pool=Object.entries(GOODS).filter(([id,item])=>
    id!=='lilyBread' && ['item','equipment'].includes(item.kind) &&
    !item.rightHeldId && !item.qualityBase && !item.donor && !item.harvestSource && !item.recipeSource &&
    power>=(MORIEL_GRADE_POWER[item.grade] ?? 0) && shopStockAllowed(id,'moriel',power) && Math.random()<shopSupplyChance(item)).map(([id])=>id);
  const fresh=rollWeaponBatch(reserveUniqueStock(capShopStock(pool,count)));
  const carried=Object.keys(player.morielTrade?.sold || {}).filter(id=>GOODS[id])
    .flatMap(id=>Array(morielCarriedCount(id)).fill(id));
  return [...carried,...fresh];
}

function rankCombatSkills(actor, kind, ids) {
  const db = kind === 'art' ? ARTS : MAGIC;
  const limits = actorLimits(actor);
  let complexity = 0;
  const candidates = [...new Set(ids)].filter(id => {
    const skill = db[id];
    if (!skill || !weaponAllowed(actor, skill)) return false;
    if (kind === 'magic' && !hasElementTalent(actor, skill.element)) return false;
    if (skill.action === 'heal' && !phaseHealingAllowed(actor)) return false;
    return canFundSkill(actor, kind, skill.cost || 0);
  }).sort((a,b) => {
    const score = id => (db[id].damage || 0) * (db[id].hits || 1) * (db[id].powerScale || 1);
    return score(b) - score(a) || (db[a].grade || 5) - (db[b].grade || 5);
  });
  const selected = [];
  for (const id of candidates) {
    const cost = db[id].complexity || 0;
    if (selected.length >= limits[kind]) break;
    if (complexity + cost > limits[kind + 'Complexity']) continue;
    selected.push(id);
    complexity += cost;
  }
  return selected;
}

function morielTemplate(base,visitStock=[]) {
  const sold = player.morielTrade?.sold || {};
  const stats = {...base.stats};
  const inventory={};
  for (const id of Object.keys(sold)) {
    const count=morielCarriedCount(id);
    if (GOODS[id] && count>0) inventory[id]=count;
  }
  const displayed={};
  for (const id of visitStock) if (GOODS[id]) displayed[id]=(displayed[id] || 0)+1;
  for (const [id,count] of Object.entries(displayed)) inventory[id]=Math.max(inventory[id] || 0,count);
  for (const id of base.equipped || []) inventory[id] = (inventory[id] || 0) + 1;
  const knownArts = new Set(base.knownArts), knownMagic = new Set(base.knownMagic);
  const traits = new Set(base.traits);
  const craftKnowledge = {knownRecipes:[], knownRefining:[], smithKnowledge:false};
  for (const [id, n] of Object.entries(sold)) {
    const item = GOODS[id];
    const e = item?.effects;
    if (!e) continue;
    learnCraftKnowledge(e, craftKnowledge);
    for (const skill of e.learnArts || []) if (ARTS[skill]) knownArts.add(skill);
    for (const skill of e.learnMagic || []) if (MAGIC[skill]) {
      if(MAGIC[skill].schoolMagic){for(const root of magicRoots(MAGIC[skill].element))traits.add('element_'+root);const learner={traits:[...traits],knownMagic:[...knownMagic]};if(learnSchoolMagic(learner,skill,0).success)knownMagic.add(skill);}else if(!MAGIC[skill].npcMagic)knownMagic.add(skill);
    }
    if (e.learnArts?.length || e.learnMagic?.length || /책|서적|교본/.test(item.category || '')) {
      for (const [stat, amount] of Object.entries(e.stats || {})) stats[stat] = (stats[stat] || 0) + amount * n;
    }
  }
  const shell = {...base, stats, traits:[...traits], missing:[], statuses:[], equipped:[]};
  const gear = Object.keys(inventory).filter(id => GOODS[id].kind === 'equipment' && equipmentFits(shell,id));
  const isWeapon = id => GOODS[id].weaponType && GOODS[id].weaponCategory !== 'shield';
  const rating = id => {
    const item = GOODS[id];
    const bonus = Object.values(item.bonuses || {}).reduce((sum, n) => sum + n, 0);
    return (isWeapon(id) ? weaponAttackPower(shell, {damage:0}, item) * 4 : (item.bonuses?.def || 0) * equipmentCoverage(id).length) + bonus;
  };
  gear.sort((a,b) => rating(b) - rating(a) || GOODS[a].grade - GOODS[b].grade);
  const weapon = gear.find(id => isWeapon(id) && (GOODS[id].weaponType !== 'musket' || inventory.gunpowder && inventory.musketBall));
  shell.equipped = validEquipment([...(weapon ? [weapon] : []), ...gear.filter(id => !isWeapon(id))], shell);
  for (const id of shell.equipped) {
    const count = inventory[id];
    const item = GOODS[id];
    if (count > 1 && !isAccessory(id)) {
      const extra = 1 - .5 ** (count - 1);
      for (const [stat, bonus] of Object.entries(item.bonuses || {})) {
        stats[stat] = (stats[stat] || 0) + bonus * extra;
      }
      if (id === weapon) stats.morielWeaponPower = (materialForGood(item)?.flatAttack || item.weaponPower || 0) * extra;
    }
    if (--inventory[id] === 0) delete inventory[id];
  }
  shell.current = {hp:stats.hp, sp:stats.sp, mp:stats.mp};
  return {...base, stats, inventory, equipped:shell.equipped, traits:shell.traits, craftKnowledge, morielWeaponId:weapon,
    knownArts:[...knownArts], knownMagic:[...knownMagic],
    arts:rankCombatSkills(shell,'art',knownArts), magic:rankCombatSkills(shell,'magic',knownMagic)};
}
