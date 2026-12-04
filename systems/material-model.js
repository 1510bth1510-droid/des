"use strict";
// One material calculator serves aliases, crafting previews and finished equipment.
function materialEquipment(base,mat){
 return ItemSpecRules.applyMaterial(base,mat);
}

function builtinMaterial(id){const m=CONTENT_DATA.settings.crafting.materials[id];return m?{...m,id}:null;}
// Derived variants exist only in the runtime cache. Authored content contains one weapon.
function materialVariantId(baseId,material='iron'){
 return baseId+(material==='iron'&&(!CONTENT_DATA.tables.goods[baseId]?.defaultMaterial||CONTENT_DATA.tables.goods[baseId].defaultMaterial==='iron')?'':'_'+material);
}
function installMaterialAliases(){
 for(const [baseId,base]of Object.entries(CONTENT_DATA.tables.goods)){
  if(!(base.weaponType||base.materialArmor))continue;
  const allowed=ItemSpecRules.materials(CONTENT_DATA,baseId),defaultMaterial=allowed.includes(base.defaultMaterial)?base.defaultMaterial:'iron';
  if(base.materialArmor||defaultMaterial!=='iron')GOODS[baseId]=materialEquipment(base,builtinMaterial(defaultMaterial));
  for(const material of allowed){const id=materialVariantId(baseId,material);if(id===baseId)continue;const mat=builtinMaterial(material);if(!mat)continue;const item=materialEquipment(base,mat);if(material==='iron'&&!base.materialArmor)item.name=base.name;item.baseName=base.name;item.derivedFrom=baseId;GOODS[id]=item;}
 }
}
// Compatibility name; shops, loadouts and drops share one resolver.
function shopOfferId(spec){return resolveItemSpec(spec);}

function materialForGood(g){return g?.materialProfile||builtinMaterial(g?.material);}
function materialSizeIndex(size){return Math.max(0,CONTENT_DATA.settings.crafting.harvest.sizeOrder.indexOf(size));}
function materialFitsEquipment(mat,base){
 if (base.harvestSourceId) return mat?.harvestKind==='leather' && mat.sourceEnemyId===base.harvestSourceId;
 if(!mat?.harvestKind)return true;const rule=CONTENT_DATA.settings.crafting.harvest.kinds[mat.harvestKind];
 return (base.weaponType ? rule.weapons.includes(base.weaponType) : !!rule.armor);
}
function buildHarvestMaterial(source,kind){
 const cfg=CONTENT_DATA.settings.crafting.harvest,rule=cfg.kinds[kind];if(!rule)throw Error('지원하지 않는 생물 소재');
 const s=source.stats,physical=(s.str||1)+(s.def||1)*1.4+Math.sqrt(s.hp||1),magic=(s.wis||1)+Math.sqrt(s.mp||1)+(s.magicPower||0)*2;
 const resistance=Math.max(.3,source.physicalResistance??1),traitPower=(source.traits||[]).reduce((n,id)=>n*(TRAITS[id]?.flags?.gainMultiplier||1),1);
 const value=(physical*.65+magic*.35)*traitPower/resistance*(1+(source.immuneStatuses||[]).length*.03);
 const power=Math.round(Math.max(.3,Math.min(3,.25+value/90))*100)/100;
 const mat={sourceEnemyId:source.enemyId || (source.name===ENEMIES.lanternFoot?.name?'lanternFoot':null),name:source.name+'의 '+rule.name,id:'',harvestKind:kind,sourceSize:source.bodySize,power,statScale:Math.min(1.6,.5+power*.4),blockScale:Math.min(1.5,power),parryScale:kind==='tooth'?1.1:Math.min(1.2,power),defenseScale:kind==='scale'?power*1.35:kind==='fur'?power*.65:power,guardDefense:kind==='scale'?1.2:kind==='fur'?.7:1,guardStrength:kind==='bone'?Math.min(.5,(s.str||0)/200):0,mpAttack:magic>30?Math.min(.25,magic/600):0,ap:1,days:Math.max(1,Math.ceil(power*2)),price:Math.ceil(value*16),grade:Math.max(1,6-Math.min(5,Math.ceil(value/30))),innateStatuses:[],description:"개체 능력치와 특성에서 산출 / "+cfg.sizeLabels[source.bodySize]+' 원재료'};
 if(kind==='tooth')mat.innateStatuses.push({id:'bleeding',stacks:Math.max(1,Math.floor(power)),turns:3,chance:.25});
 if(kind==='tooth' && source.naturalStatuses?.includes('poison'))mat.innateStatuses.push({id:'poison',stacks:Math.max(1,Math.floor(magic/20)),turns:3,chance:.2});
 if(kind==='scale'||kind==='leather')mat.resist=Object.fromEntries(Object.entries(source.resist||{}).filter(([,n])=>n<1).map(([key,n])=>[key,Math.max(.5,(1+n)/2)]));
 if((source.resist?.fire??1)<.5)mat.bonuses={str:Math.max(1,Math.floor(magic/30))};
 return {name:mat.name,kind:'item',category:"생물 소재 / "+rule.name,grade:mat.grade,price:mat.price,stackable:true,effects:{},description:mat.description+" / 위력 계수 "+mat.power,materialProfile:mat,harvestSource:source};
}
function stableMaterialId(text){let hash=2166136261;for(let i=0;i<text.length;i++){hash^=text.charCodeAt(i);hash=Math.imul(hash,16777619);}return (hash>>>0).toString(36);}
function harvestMonster(actor){
 if(!actor.harvestSource)return [];const cfg=CONTENT_DATA.settings.crafting.harvest,result=[];
 for(const kind of cfg.profiles[actor.harvestProfile]||[]){if(Math.random()>=cfg.dropChance)continue;const source=actor.harvestSource,id='harvest_'+kind+'_'+stableMaterialId(JSON.stringify(source));const item=buildHarvestMaterial(source,kind);item.materialProfile.id=id;GOODS[id]=item;player.harvestMaterials||={};player.harvestMaterials[id]={source,kind};result.push(id);}
 return result;
}
function allCraftRecipes(){return {...CONTENT_DATA.settings.crafting.recipes,...CONTENT_DATA.settings.crafting.armorRecipes};}
function craftingMaterial(id){return builtinMaterial(id)||GOODS[id]?.materialProfile;}
function materialInputId(id){return builtinMaterial(id)?'material_'+id:id;}
function availableCraftMaterials(type){const r=allCraftRecipes()[type];if(!r)return [];const base=GOODS[r.baseId];return [...r.materials,...Object.keys(player.inventory).filter(id=>GOODS[id]?.materialProfile?.harvestKind)].filter(id=>materialFitsEquipment(craftingMaterial(id),base));}
function ensureMaterialOutput(type,material){
 const recipe=allCraftRecipes()[type],base=CONTENT_DATA.tables.goods[recipe?.baseId],mat=craftingMaterial(material);
 if(!base||!mat||!materialFitsEquipment(mat,base))return null;
 const alias=materialVariantId(recipe.baseId,material);
 if(!mat.harvestKind&&(base.weaponType||base.materialArmor)&&GOODS[alias])return {id:alias};
 const id='crafted_'+stableMaterialId(type+'|'+material),descriptor={type,material};GOODS[id]=materialEquipment(base,mat);
 if (base.harvestSourceId) GOODS[id].name=base.name;
 GOODS[id].recipeSource=descriptor;return {id,descriptor};
}
function hydrateMaterialState(owner){
 if (owner?.galion?.box) for (const id of Object.keys(owner.galion.box)) void GOODS[id];
 for(const [id,v]of Object.entries(owner?.harvestMaterials||{})){GOODS[id]=buildHarvestMaterial(v.source,v.kind);GOODS[id].materialProfile.id=id;}
 for(const [id,v]of Object.entries(owner?.craftedGoods||{})){const out=ensureMaterialOutput(v.type,v.material);if(!out)throw Error('소재 장비 복원 오류');if(out.id!==id)GOODS[id]={...GOODS[out.id]};}
}
installMaterialAliases();

// 대장간 목록만 제한합니다. 기존 제작품 복원에는 전체 제작법을 사용합니다.
function smithCraftMaterials(type){const r=allCraftRecipes()[type],g=GOODS[r?.baseId];if(!g||!(g.weaponType||g.materialArmor))return [];return availableCraftMaterials(type).filter(id=>Object.hasOwn(CONTENT_DATA.settings.crafting.materials,id));}
function smithCraftRecipes(){return Object.fromEntries(Object.entries(allCraftRecipes()).filter(([id])=>smithCraftMaterials(id).length));}
