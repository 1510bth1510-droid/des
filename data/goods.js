"use strict";

// 내용 추가·수정은 이 파일의 고유 ID와 수치를 직접 편집합니다.
// goods: 편집기에서 관리하는 데이터 참조입니다.
const GOODS = new Proxy({...CONTENT_DATA.tables.goods}, {
  get(goods, id) {
    if(typeof id==='string'&&id.startsWith('goldEgg|'))return goldenEggGood(id);
    if(typeof id==='string'&&/^(cooked_|cookingPart_|creation_)/.test(id))return legacyFoodGood(id);
    if(typeof id==='string'&&(id.startsWith('meat|')||CONTENT_DATA.settings.meat?.legacyIds[id])){if(goods[id])return goods[id];const item=ItemSpecRules.meatItem(CONTENT_DATA,id);if(item)goods[id]=item;return item;}
    if(typeof id==='string'&&id.startsWith('meal|'))return chefMealGood(id);
    if(typeof id==='string'&&/^cookbook_g[1-5]$/.test(id)){const grade=Number(id.slice(-1));return {...goods['cookbook_west_g'+grade],name:'옛 통합 요리책 '+grade+'급',cookingRegion:null};}
    if(typeof id==='string'&&id.startsWith('trophy|'))return monsterTrophy(id);
    if (typeof id==='string' && id.startsWith('antique_')) {
      const record=player.antiqueItems?.[id], base=goods[record?.base];
      if (base) return {name:record.damaged?base.name+' (파손)':'미감정 골동품',kind:'item',category:'골동품',grade:base.grade,price:record.price,
        description:record.damaged?base.description+" / 수리 후 사용 가능":({jeweler:'장신구',clothier:'의상',forge:'금속 장비'}[antiqueSpecialty(base)])};
    }
    if (typeof id === 'string' && /^(?:leftHeld_)?forestRelic_/.test(id)) return forestRelicGood(id);
    if (Object.hasOwn(goods, id)) return goods[id];
    if (typeof id==='string' && id.startsWith('quality|') && typeof smithVariant==='function') {
      const item=smithVariant(id,key=>GOODS[key]);
      if (item) return goods[id]=item;
    }
    if (typeof id === 'string' && id.startsWith('donor|') && typeof donorPartItem==='function') {
      const item=donorPartItem(id);
      if (item) return goods[id]=item;
    }
    if (typeof id !== 'string' || !id.startsWith('leftHeld_')) return undefined;
    const baseId = id.slice('leftHeld_'.length);
    const base = GOODS[baseId];
    if (!base?.weaponType || base.slots.length !== 1 || base.slots[0] !== 'rightHand') return undefined;
    return goods[id] = {...base, slots: ['leftHand'], rightHeldId: baseId};
  }
});

// Shared identity index avoids scanning the item table on each attack/throw.
const GOOD_IDS=new WeakMap(Object.entries(GOODS).map(([id,item])=>[item,id]));
function goodId(item){return GOOD_IDS.get(item)||Object.keys(GOODS).find(id=>GOODS[id]===item);}
