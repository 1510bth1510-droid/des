"use strict";
// Resolve once at the boundary. Actor equipment and inventories keep ordinary item IDs.
function resolveItemSpec(value) {
  const input = ItemSpecRules.normalize(value);delete input.equipmentScale;if(typeof input.id==='string')input.id=input.id.replace(/^(giant_|smallfolk_)/,'');
  if(['goldenSunfishEggFresh','goldenSunfishEggGold','goldenSunfishEggSpent'].includes(input.id))return goldenEggId(player.elapsedHours-({goldenSunfishEggFresh:0,goldenSunfishEggGold:240,goldenSunfishEggSpent:336}[input.id]));
  if(typeof input.id==='string'&&input.id.startsWith('goldEgg|'))return goldenEggGood(input.id)?input.id:null;
  if(input.id==='food_meat'&&!input.species)return meatAcquisitionId(input.id);
  const flesh=ItemSpecRules.meatSpec(CONTENT_DATA,input);
  if(flesh)return ItemSpecRules.meatItem(CONTENT_DATA,flesh)?meatVariantId(flesh.species,flesh.cut):null;
  if (typeof input.id !== "string") return null;
  if (!CONTENT_DATA.tables.goods[input.id] && GOODS[input.id] && !input.material && !input.color) return input.id;
  if (ItemSpecRules.errors(CONTENT_DATA, input).length) return null;
  const spec = ItemSpecRules.baseSpec(CONTENT_DATA, input), base = CONTENT_DATA.tables.goods[spec.id];
  let id = spec.id;
  if (base.weaponType || base.materialArmor) {
    if (spec.material) id = materialVariantId(spec.id, spec.material);
  }
  if (!GOODS[id]) return null;
  if (spec.color) {
    const colors = GOODS[id].colorVariants || [];
    const color = spec.color === "random" ? colors[Math.floor(Math.random() * colors.length)] : spec.color;
    id = colorClothing(id, color);
  }
  return id || null;
}
function rollItemTable(table = [], options = {}) {
  const result = [];
  if (!Array.isArray(table)) return result;
  for (const value of table) {
    if (ItemSpecRules.errors(CONTENT_DATA, value, { table: true }).length) continue;
    const spec = ItemSpecRules.normalize(value);
    if (Math.random() >= (spec.chance ?? 1)) continue;
    const id = resolveItemSpec(spec), item = GOODS[id];
    if (!item) continue;
    const min = spec.min ?? 1, max = spec.max ?? min;
    let count = min + Math.floor(Math.random() * (max - min + 1));
    if (options.unique && item.uniqueKey) {
      if (player.uniqueOwned?.[item.uniqueKey] || player.uniqueStock?.[item.uniqueKey] || result.some(other => GOODS[other]?.uniqueKey === item.uniqueKey)) continue;
      count = Math.min(1, count);
      if (count) { player.uniqueOwned ||= {}; player.uniqueOwned[item.uniqueKey] = true; }
    }
    for (let i = 0; i < count; i++) result.push(id);
  }
  return result;
}
function resolveEquipmentLoadout(template) {
  return [...(template.equipmentLoadout || []), ...(template.equipped || [])].map(resolveItemSpec).filter(id => GOODS[id]?.kind === "equipment");
}
