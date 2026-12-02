"use strict";
// Weapon requirements use base stats so the weapon cannot satisfy its own requirement.
function equipmentRequirementStats(actor) {
 const owner=actor?.player||actor===player?player:actor;
 const stats={...(owner?.stats||BASE_STATS)};
 if(actor?.player||actor===player)for(const [k,v]of Object.entries(JOBS[player.job]?.bonuses||{}))stats[k]=(stats[k]||0)+gainAmount(v);
 return stats;
}
function weaponRequirementGaps(actor,item){const stats=equipmentRequirementStats(actor);return Object.entries(item.material==='wood'?{}:item.minStats||{}).filter(([k,n])=>(Array.isArray(stats[k])?stats[k][0]:stats[k]||0)<n).map(([k,n])=>(STAT_DEFS[k]?.label||k)+' '+(Array.isArray(stats[k])?stats[k][0]:stats[k]||0)+' / '+n);}
function meetsWeaponMinimum(actor,item){return weaponRequirementGaps(actor,item).length===0;}
function equipmentIssue(actor,id,slots=GOODS[id]?.slots){
 const g=GOODS[id];if(!g||g.kind!=='equipment')return '장비가 아닙니다.';
 if((actor?.player || actor===player) && traitOn('polydactyly') && !g.weaponType && slots.some(slot=>(SLOT_PARTS[slot]||[]).some(part=>/Hand$|Foot$/.test(part))))return '다지증으로 손발 장비를 착용할 수 없습니다.';
 const gaps=weaponRequirementGaps(actor,g);if(gaps.length)return '능력치 부족: '+gaps.join(" / ");
 if(slots.some(slot=>slotBlocked(slot,actor)))return '결손 또는 빙결 부위에는 착용할 수 없습니다.';
 return '';
}
function weaponForSkill(actor,skill) {
 if(battle?.arenaWeapon && (skill===ARTS.basic || skill===ARTS.guard)) {
  const id=equippedItems(actor).find(id=>GOODS[id].weaponType===battle.arenaWeapon);
  return GOODS[id] || null;
 }
 if(!skill?.requiredWeaponType)return null;
 if (skill.requiredWeaponType === 'unarmed') {
  if (!bareHandsAvailable(actor)) return null;
  return {weaponType:'unarmed',weaponCategory:'unarmed',weaponPower:0,slots:[],bonuses:{},barehand:true};
 }
 const id=equippedItems(actor).find(id=>GOODS[id]?.weaponType===skill.requiredWeaponType && !GOODS[id].slots.some(s=>slotBlocked(s,actor)));
 if(id)return GOODS[id];
 return actor.mirrorDefense ? GOODS['weapon_'+skill.requiredWeaponType] || null : null;
}
function weaponAttackPower(actor,skill,weapon) {
 const s=effective(actor);
 s.dex = handTechnique(actor, weapon, s.dex);
 if(!weapon)return skill.damage+s.str*.8;
 const scale=weapon.weaponCategory==='staff' ? s.wis*1.4+s.magicPower : weapon.weaponCategory==='bow'||weapon.weaponCategory==='throwing'||weapon.style==='thrust' ? s.dex*1.4+s.str*.35 : weapon.style==='heavy' ? s.str*1.7+s.dex*.2 : s.str*1.1+s.dex*.65;
 if(weapon.weaponType==='toyHammer')return 1;
 const mat=materialForGood(weapon);
 const extra = actor.namedId === 'moriel' && weapon === GOODS[actor.morielWeaponId] ? (actor.stats.morielWeaponPower || 0) : 0;
 if(mat?.flatAttack)return (mat.flatAttack*(weapon.quality || 1)+extra+(skill.damage||0))*(skill.powerScale||1);
 return (weapon.weaponPower+extra+scale*(mat?.statScale??(weapon.material==='wood'?.35:1))+skill.damage+(mat?.mpAttack||0)*s.mp)*(skill.powerScale||1);
}
function weaponItemOwner(actor){return actor.player ? player : actor;}
function weaponSkillReady(actor,skill) {
 if (actor.mirrorDefense) return true;
 const thrown=weaponForSkill(actor,skill);
 if(thrown?.weaponCategory==='throwing' && skill.action==='attack' && thrownCount(actor,thrown)<(skill.projectileCount||skill.hits||1))return false;
 if(skill.musketStage===undefined)return true;
 const weapon=weaponForSkill(actor,skill);if(!weapon)return false;
 const state=actor.musketState||{stage:0};
 if((state.stage||0)!==skill.musketStage || state.lastRound===battle?.round)return false;
 const bag=weaponItemOwner(actor).inventory||{};
 return skill.musketStage===0 ? (bag.gunpowder||0)>0 : skill.musketStage===1 ? (bag.musketBall||0)>0 : true;
}
function performMusketLoad(actor,skill) {
 const owner=weaponItemOwner(actor),id=skill.musketStage===0?'gunpowder':'musketBall';
 owner.inventory[id]--;
 if(!owner.inventory[id])delete owner.inventory[id];
 if(actor.player)announceItem(id,-1);
 recordMorielConsumption(actor,id);
 actor.musketState={stage:skill.musketStage+1,lastRound:battle?.round};
 log(`${actorName(actor)}: ${skill.name} / ${GOODS[id].name} 1개 소모`);
}

// Import only reference fields; category enums and narrative text stay intact.
function migrateWeaponIds(value, field = '') {
 const maps={"goods": {"giant_knightBlade": "giant_weapon_longsword", "shield": "weapon_roundShield", "staff": "weapon_staff", "giant_ironLongswordLeft": "giant_weapon_longsword", "smallfolk_sickle": "smallfolk_weapon_whip", "giant_axe": "giant_weapon_hatchet", "bow": "weapon_shortbow", "smallfolk_dagger": "smallfolk_weapon_dagger", "gauntlet": "weapon_gauntlet", "smallfolk_axe": "smallfolk_weapon_hatchet", "giant_greatsword": "giant_weapon_longsword", "giant_holyBlade": "giant_weapon_longsword", "smallfolk_royalBlade": "smallfolk_weapon_longsword", "dagger": "weapon_dagger", "giant_spear": "giant_weapon_spear", "smallfolk_greatsword": "smallfolk_weapon_longsword", "giant_sword": "giant_weapon_longsword", "swordManual": "manual_longsword_g5", "royalBlade": "weapon_longsword", "smallfolk_spear": "smallfolk_weapon_spear", "knightBlade": "weapon_longsword", "sword": "weapon_longsword", "sickle": "weapon_whip", "smallfolk_ironLongswordLeft": "smallfolk_weapon_longsword", "giant_gauntlet": "giant_weapon_gauntlet", "giant_mace": "giant_weapon_mace", "ironLongswordLeft": "weapon_longsword", "smallfolk_shield": "smallfolk_weapon_roundShield", "smallfolk_bow": "smallfolk_weapon_shortbow", "giant_sickle": "giant_weapon_whip", "greatsword": "weapon_longsword", "giant_staff": "giant_weapon_staff", "smallfolk_holyBlade": "smallfolk_weapon_longsword", "axe": "weapon_hatchet", "smallfolk_sword": "smallfolk_weapon_longsword", "giant_shield": "giant_weapon_roundShield", "smallfolk_staff": "smallfolk_weapon_staff", "spear": "weapon_spear", "giant_dagger": "giant_weapon_dagger", "holyBlade": "weapon_longsword", "smallfolk_gauntlet": "smallfolk_weapon_gauntlet", "mace": "weapon_mace", "giant_royalBlade": "giant_weapon_longsword", "smallfolk_knightBlade": "smallfolk_weapon_longsword", "giant_bow": "giant_weapon_shortbow", "smallfolk_mace": "smallfolk_weapon_mace"}, "arts": {"venom": "dagger_g5_technique", "noviceShot": "shortbow_g5_strike", "noviceSwing": "longsword_g5_strike", "basic": "basic", "slash": "longsword_g5_strike", "venomBite": "longsword_g5_technique", "stun": "roundShield_g5_strike", "flurry": "longsword_g5_technique", "guard": "guard", "chakram_special_0": "chakram_g5_0", "chakram_special_1": "chakram_g5_1", "chakram_special_2": "chakram_g5_2", "throwingKnife_special_0": "throwingKnife_g5_0", "throwingKnife_special_1": "throwingKnife_g5_1", "throwingKnife_special_2": "throwingKnife_g5_2", "throwingAxe_special_0": "throwingAxe_g5_0", "throwingAxe_special_1": "throwingAxe_g5_1", "throwingAxe_special_2": "throwingAxe_g5_2", "toyHammer_special_0": "toyHammer_g5_0", "toyHammer_special_1": "toyHammer_g5_1", "toyHammer_special_2": "toyHammer_g5_2"}};
 const artFields=['arts','knownArts','activeArts','racialArts','learnArts','automaticArts'];
 const itemFields=['equipped','inventory','goods','stock','possessions','loot','socialLoot','dropLoot','pendingLoot'];
 if(Array.isArray(value))return value.map(v=>migrateWeaponIds(v,field));
 if(value && typeof value==='object')return Object.fromEntries(Object.entries(value).map(([k,v])=>[(field==='inventory'||field==='goods') ? maps.goods[k]||k : k,migrateWeaponIds(v,k)]));
 if(typeof value!=='string')return value;
 if(artFields.includes(field))return maps.arts[value]||value;
 if(itemFields.includes(field)||field==='id')return maps.goods[value]||value;
 return value;
}

// Improvised attacks are encounter actions, never learned skills or book entries.
for (const weapon of Object.values(CONTENT_DATA.tables.goods)) {
  if (!weapon.weaponType) continue;
  const type = weapon.weaponType;
  ARTS['improvised_' + type] = {
    name: weapon.attackRange === 'ranged' ? '어설프게 쏘기' : '어설프게 휘두르기',
    requiredWeaponType: type, attackRange: weapon.attackRange,
    action: 'attack', target: 'enemy', area: 'single', cost: 0,
    damage: 0, hits: 1, statuses: [], apCost: 100, powerScale: .38,
    ...(type === 'musket' ? {musketStage: 2} : {})
  };
}
function handTechnique(actor, weapon, dex) {
  const hands = weapon?.slots.filter(slot => slot === 'leftHand' || slot === 'rightHand') || [];
  if (!hands.length) return dex;
  const trait = (actor.player ? player.traits : actor.traits || []).find(id => TRAITS[id]?.flags?.handedness);
  const handedness = TRAITS[trait]?.flags.handedness || 'rightHanded';
  if (handedness === 'ambidextrous') return dex + 2;
  if (hands.length !== 1) return dex;
  const preferred = handedness === 'leftHanded' ? 'leftHand' : 'rightHand';
  return Math.max(0, dex + (preferred === hands[0] ? 2 : -2));
}
function dropDisabledWeapons(actor) {
  if (!battle || battle.arenaWeapon) return;
  const owner = weaponItemOwner(actor);
  const lost = missingParts(actor.player ? null : actor);
  const dropped = (owner.equipped || []).filter(id => GOODS[id]?.weaponType &&
    GOODS[id].slots.some(slot => (SLOT_PARTS[slot] || []).some(part => lost.has(part))));
  for (const id of dropped) {
    owner.equipped.splice(owner.equipped.indexOf(id), 1);
    (battle.droppedWeapons ||= []).push({actorId: actor.id, id: GOODS[id].rightHeldId || id});
    recordMorielConsumption(actor, GOODS[id].rightHeldId || id);
    log(actorName(actor) + '의 ' + GOODS[id].name + '이 바닥에 떨어졌다.');
  }
  if (dropped.some(id => GOODS[id].weaponType === 'musket')) actor.musketState = {stage:0};
}
function recoverDroppedWeapon(index, hand) {
  const actor = battle?.actors.find(a => a.id === battle.activeId && a.side === 'ally');
  const drop = battle?.droppedWeapons?.[index];
  if (!actor || !drop || drop.actorId !== actor.id || !canUseCombatItem(actor)) return;
  const base = GOODS[drop.id];
  if (!base?.weaponType) return;
  const id = hand === 'leftHand' && base.slots.length === 1 ? 'leftHeld_' + drop.id : drop.id;
  const item = GOODS[id];
  const owner = weaponItemOwner(actor);
  if (!item || equipmentIssue(actor,id) || owner.equipped.some(old => equipmentSlotsOverlap(GOODS[old],item))) return;
  owner.equipped.push(id);
  battle.droppedWeapons.splice(index,1);
  finishCombatItemTurn('떨어진 무기 장착');
  render();
}
