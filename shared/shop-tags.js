'use strict';
const ShopTagRules=(()=>{
 const tags=['무기','방어구','잡화','식재료','음식','술','약품','약재','서적','요리서','소재','금속소재','광물소재','목재','가죽소재','섬유소재','금속장비','목제장비','보석','장신구','의류','룬','밀수품','흡혈장비','소노','특수물품','화폐'];
 const metal=/iron|steel|copper|bronze|silver|gold|mithril|adamant|orich|dwarfAlloy|철|강철|구리|청동|은|금|미스릴|아다만|오리하르/;
 function infer(item={},id=''){
  const out=new Set(),add=t=>out.add(t),c=item.category||'',name=item.name||'',text=c+' '+name,m=item.material||item.defaultMaterial||'';
  if(item.coinTicks||item.banknote){return ['화폐'];}
  if(item.weaponType){add('무기');if(item.weaponType==='dagger')add('잡화');if(item.weaponCategory==='shield')add('방어구');}
  else if(item.kind==='equipment'){
   if(item.civilianClothing||/의복|속옷|수영복/.test(c))add('의류');
   else if(item.slots?.some(s=>s.startsWith('accessory'))||/장신구|악세/.test(c))add('장신구');
   else add('방어구');
  }
  if(item.kind==='equipment'&&metal.test(m))add('금속장비');
  if(item.kind==='equipment'&&/wood|나무|목재/.test(m))add('목제장비');
  if(/보석/.test(c)){add('보석');if(item.kind==='equipment')add('장신구');}
  if(item.runeStone||c==='룬석')add('룬');
  if(item.lifesteal>0)add('흡혈장비');if(item.ucus)add('소노');
  if(item.cookingGrade)add('요리서');
  if(item.abv!==undefined||c==='술')add('술');
  else if(c==='음식'||item.cookingIngredients&&c!=='식재료')add('음식');
  if(c==='식재료'||item.meatBase||item.meatSpecies||item.plant?.edible||item.regionalIngredient&&c!=='술'&&!item.cookingIngredients)add('식재료');
  if(c==='약재'||item.plant?.type==='medicine'||/약재|치료용 허브/.test(text))add('약재');
  if(id.startsWith('formula_')){add('서적');add('약품');}
  if(/약제|물약|자원 회복|회복[\s·\/]*재생|치료|수상한 약/.test(c)||/Potion/i.test(id)||/포션/.test(name))add('약품');
  if(/교본|서적|책|마도서|비급|제작법|재련법|제작 지식/.test(c)||c==='basicMagicBook'||item.cookingGrade){add('서적');}
  if(item.kind!=='equipment'&&/소재|가공 재료|^재료$/.test(c)){
   add('소재');if(metal.test(id+' '+name)||/광석/.test(name))add('금속소재');
   if(/obsidian|흑요석|광석|광물/.test(id+' '+name))add('광물소재');
   if(/wood|나무|목재/.test(id+' '+name))add('목재');
   if(/가죽|모피/.test(text))add('가죽소재');if(/천|섬유|옷감|실타래/.test(text))add('섬유소재');
  }
  if(c==='밀수품'||/^불법 /.test(c))add('밀수품');
  if(['잡동사니','여행 용품','탄약','소모품','탐험용품','확장 가방','홀스터','자원 회복','치료',"회복 / 재생"].includes(c)||['dryWood','flint','tinderbox','travelBread'].includes(id))add('잡화');
  if(item.plant&&!item.plant.edible){if(['herb','hazard','rare','flower'].includes(item.plant.type))add('약재');else {add('소재');if(item.plant.type==='wood')add('목재');if(item.plant.type==='fiber')add('섬유소재');}}
  if(!out.size)add('잡화');
  if(item.uniqueKey?.startsWith('origin_')||item.questItem||item.storyItem||/^(towerTalent_|crackedWatch$|rustyKnife$|toothNecklace$|beastToothNecklace$|wornDice$|oldDebtBond$|splendidNecklace$|necronomicon$)/.test(id))add('특수물품');
  return [...out];
 }
 const policies={general:['잡화','식재료'],forge:['금속장비','목제장비','금속소재','광물소재','목재'],peddler:['잡화','무기','방어구','식재료','음식','술','약품','약재','서적','요리서','소재','보석','의류','장신구','룬'],bookstore:['서적'],weaponShop:['무기'],armorShop:['방어구'],runeForge:['룬','금속장비','목제장비'],jeweler:['보석','장신구'],vampireShop:['흡혈장비'],moriel:['*'],ucusSculptor:['소노'],apothecary:['약품','약재'],blackMarket:['밀수품','약품','잡화','무기','방어구','소재','보석'],inn:['음식','술','식재료','요리서'],tavern:['음식','술','식재료','요리서'],restaurant:['음식','술','식재료','요리서'],usedBooks:['서적'],wandering:['*']};
 for(let grade=1;grade<=5;grade++)policies['clothier'+grade]=['의류'];
 function matches(itemTags,allowed){return Array.isArray(allowed)&&(allowed.includes('*')||allowed.some(t=>itemTags.some(v=>(v==='우쿠스'?'소노':v)===(t==='우쿠스'?'소노':t))));}
 return {tags,infer,policies,matches};
})();
if(typeof module!=='undefined')module.exports=ShopTagRules;
