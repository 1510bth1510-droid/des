"use strict";
// Pure item rules shared by the editor and game. No DOM or mutable game state.
var ItemSpecRules = (() => {

  function meatSpec(data,value) {
    const cfg=data.settings.meat;if(!cfg)return null;
    let spec=typeof value==='string'?{id:value}:value;
    if(!spec||typeof spec.id!=='string')return null;
    const id=cfg.legacyIds[spec.id]||spec.id;
    const m=/^meat\|([\w-]+)(?:\|([\w-]+))?$/.exec(id);
    if(m)return {id:cfg.baseItem,species:m[1],cut:m[2]||'whole'};
    return spec.id===cfg.baseItem&&spec.species?{...spec,cut:spec.cut||'whole'}:null;
  }
  function meatItem(data,value) {
    const spec=meatSpec(data,value),cfg=data.settings.meat;
    const profile=spec&&cfg.species[spec.species],enemy=spec&&(data.tables.enemies[spec.species]||cfg.creatures?.[spec.species]),cut=spec&&cfg.cuts[spec.cut];
    if(!profile||!enemy||!cut||!Number.isFinite(profile.priceFactor)||profile.priceFactor<=0||!Number.isFinite(cut.priceFactor)||cut.priceFactor<=0)return;
    const base=data.tables.goods[cfg.baseItem],price=Math.max(1,Math.round(base.price*profile.priceFactor*cut.priceFactor));
    return {...base,regionalIngredient:true,category:profile.category||base.category,...(profile.hpFactor?{effects:{...base.effects,restore:{...base.effects.restore,hp:Math.round(base.effects.restore.hp*profile.hpFactor)}}}:{}),name:enemy.name+' '+cut.name,price,grade:profile.grade||base.grade,meatSpecies:spec.species,meatCut:spec.cut,sourceCreature:spec.species,derivedFrom:cfg.baseItem,foodTags:profile.foodTags,regionalSupply:{secondary:profile.regions||[]},description:enemy.name+'에서 얻은 '+cut.name+'입니다.'+(profile.description?'\n'+profile.description:''),...(profile.saleFactor?{monsterSaleValue:Math.floor(price*Math.min(.5,profile.saleFactor))}:{})};
  }
  function normalize(value) {
    return typeof value === "string" ? { id: value } : value && typeof value === "object" && !Array.isArray(value) ? { ...value } : {};
  }
  function materials(data, id) {
    const item = data.tables.goods[id];
    if (!item || !(item.weaponType || item.materialArmor)) return [];
    if (item.uniqueKey) return ["iron"];
    const crafting = data.settings.crafting;
    const recipe = item.materialArmor ? crafting.armorRecipes?.["armor_" + id] : crafting.recipes?.[item.weaponType];
    return recipe?.materials || ["iron"];
  }
  function baseSpec(data, value) {
    const spec = normalize(value);
    const meat=meatSpec(data,spec);if(meat)return {...spec,...meat};
    delete spec.equipmentScale;
    if (data.tables.goods[spec.id]) return spec;
    if (typeof spec.id !== "string") return spec;
    let id = spec.id;
    for (const scale of ["giant", "smallfolk"]) if (id.startsWith(scale + "_")) { id = id.slice(scale.length + 1); break; }
    if (data.tables.goods[id]) return { ...spec, id };
    for (const material of Object.keys(data.settings.crafting?.materials || {}).sort((a, b) => b.length - a.length)) {
      if (!id.endsWith("_" + material)) continue;
      const base = id.slice(0, -material.length - 1);
      if (data.tables.goods[base]) return { ...spec, id: base, material: spec.material || material };
    }
    return spec;
  }
  function errors(data, value, options = {}) {
    const spec = baseSpec(data, value), item = data.tables.goods[spec.id], result = [];
    if (!item) return ["존재하는 기본 물품을 선택하세요."];
    if(spec.species&&!meatItem(data,spec))result.push("고기 종류와 부위를 확인하세요.");
    if (options.equipment && item.kind !== "equipment") result.push("장착 목록에는 장비만 지정할 수 있습니다.");
    if (spec.material && !materials(data, spec.id).includes(spec.material)) result.push("이 장비에 사용할 수 없는 소재입니다.");
    if (item.kind !== "equipment" && spec.material) result.push("소모품에는 장비 소재를 지정하지 않습니다.");
    if (spec.color && spec.color !== "random" && !item.colorVariants?.includes(spec.color)) result.push("이 의상에 사용할 수 없는 색상입니다.");
    if (spec.color === "random" && !item.colorVariants?.length) result.push("색상을 지원하는 의상을 선택하세요.");
    if (options.table) {
      if (spec.chance !== undefined && (!Number.isFinite(spec.chance) || spec.chance < 0 || spec.chance > 1)) result.push("확률은 0~1입니다.");
      const min = spec.min ?? 1, max = spec.max ?? min;
      if (![min, max].every(n => Number.isInteger(n) && n >= 0 && n <= 1000) || min > max) result.push("수량은 0~1000 정수이고 최대가 최소 이상이어야 합니다.");
    }
    return result;
  }
  function applyMaterial(base, material) {
    const out = JSON.parse(JSON.stringify(base)), power = material.power ?? 1;
    if(Array.isArray(base.shopTags)){
      out.shopTags=base.shopTags.filter(t=>!['금속장비','목제장비'].includes(t));
      if(material.id==='wood')out.shopTags.push('목제장비');
      else if(!material.harvestKind&&/^(iron|steel|copper|bronze|silver|gold|mithril|adamant|orich|dwarfAlloy)/.test(material.id))out.shopTags.push('금속장비');
    }
    out.material = material.id; delete out.equipmentScale; out.baseName = base.baseName || base.name;
    out.name = (material.id === "gold" && base.weaponType === "trident" ? "황금 삼지창" : material.name.replace(/의 (?=가죽|모피|뼈|이빨|비늘)/," ") + " " + (material.harvestKind ? out.baseName.replace(/^(?:가죽|모피|뼈|이빨|비늘)\s+/,"") : out.baseName));
    out.bonuses = { ...base.bonuses };
    if (base.weaponType) {
      out.weaponPower = material.flatAttack ?? Math.round(base.weaponPower * power * 100) / 100;
      out.blockRate = (base.blockRate || 0) * (material.blockScale ?? 1);
      out.parryRate = (base.parryRate || 0) * (material.parryScale ?? 1);
    }
    for (const key of Object.keys(out.bonuses)) out.bonuses[key] = Math.round(out.bonuses[key] * (key === "def" ? material.defenseScale ?? power : power) * 100) / 100;
    if (material.id === "wood") out.minStats = {};
    for (const [key, n] of Object.entries(material.bonuses || {})) out.bonuses[key] = (out.bonuses[key] || 0) + n;
    out.innateStatuses = [...(base.innateStatuses || []), ...(material.innateStatuses || [])];
    out.materialProfile = { ...material }; out.resist = { ...base.resist, ...material.resist };
    const priceFactor = (base.weaponType ? material.weaponPriceFactor : undefined) ?? (material.price ?? 15) / 15;
    out.price = base.economyProduction ? (typeof EconomyModel!=='undefined'?EconomyModel:require('./economy-model.js')).equipmentPrice(base,material) : Math.ceil((base.price || 1) * priceFactor);
    out.grade = material.grade ?? base.grade; out.rarity = Math.min(1, (base.rarity ?? 1) * (material.rarity ?? 1));
    out.description = (base.description || "") + "\n소재: " + material.name + " / 위력 계수 " + power + " / " + (material.description || "");
    return out;
  }
  function preview(data, value) {
    if (errors(data, value).length) return null;
    if(meatSpec(data,value))return meatItem(data,value);
    const spec = baseSpec(data, value), base = data.tables.goods[spec.id];
    const material = spec.material || base.defaultMaterial || "iron", definition = data.settings.crafting.materials[material];
    const out = (base.weaponType || base.materialArmor) && definition ? applyMaterial(base, { ...definition, id: material }) : JSON.parse(JSON.stringify(base));
    if (material === "iron" && !base.materialArmor || !(base.weaponType || base.materialArmor)) out.name = base.name.replace(/^(거인용 |소인용 )/, "");
    delete out.equipmentScale;
    if (spec.color && spec.color !== "random") out.name = data.settings.clothingColors[spec.color].name + " " + out.name;
    return out;
  }
  function mergeMagicStats(value, field = '') {
    if (Array.isArray(value)) return value.map(entry => mergeMagicStats(entry, field));
    if (!value || typeof value !== 'object') {
      return value === 'circulation' && ['key', 'stat'].includes(field) ? 'magicPower' : value;
    }
    const merged = Object.fromEntries(Object.entries(value).map(([key, entry]) => [key, mergeMagicStats(entry, key)]));
    if (!Object.hasOwn(merged, 'circulation')) return merged;
    const old = merged.circulation;
    const current = merged.magicPower;
    delete merged.circulation;
    if (current === undefined) merged.magicPower = old;
    else if (Array.isArray(old) || Array.isArray(current)) {
      const range = amount => Array.isArray(amount) ? amount : [amount, amount];
      merged.magicPower = range(current).map((amount, index) => amount + range(old)[index]);
    } else if (typeof old === 'number' && typeof current === 'number') {
      merged.magicPower = /multipliers/i.test(field) ? current * old : current + old;
    } else if (old && current && typeof old === 'object' && typeof current === 'object') {
      merged.magicPower = {...old, ...current};
    }
    return merged;
  }
  const baseCombatStats = Object.freeze({hp:100,sp:100,mp:50,str:5,agi:5,wis:5,cha:5,dex:5,def:2,magicPower:5});
  function combatPower(stats, equipmentDefense = 0) {
    const s = stats;
    return Math.max(0, Math.floor(s.hp * .1 + s.sp * .1 + s.mp * .1 + s.str * 3 + s.agi * 2 + s.wis * 3 + s.cha + s.dex * 2 + (s.def + equipmentDefense) * 3 + (s.magicPower || 0) * .3));
  }
  function baseCombatPowerRange(source) {
    if (!source || source.mirrorHero) return null;
    return [0, 1].map(endpoint => {
      const stats = {...baseCombatStats};
      for (const key of Object.keys(stats)) {
        const value = source.stats?.[key];
        if (value === undefined) continue;
        if (Array.isArray(value) && (value.length !== 2 || value[0] > value[1])) return null;
        const bound = Array.isArray(value) ? value[endpoint] : value;
        if (!Number.isFinite(bound)) return null;
        stats[key] = bound;
      }
      return combatPower(stats);
    });
  }
  return { meatSpec, meatItem, normalize, baseSpec, materials, errors, applyMaterial, preview, mergeMagicStats, baseCombatStats, combatPower, baseCombatPowerRange };
})();
if (typeof module !== "undefined" && module.exports) module.exports = ItemSpecRules;
