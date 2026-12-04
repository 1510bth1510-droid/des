"use strict";
// Item messages retain event context only while applying event rewards.
let itemChangeSource='player';
function withItemSource(source,fn){const old=itemChangeSource;itemChangeSource=source;try{return fn();}finally{itemChangeSource=old;}}
function showItemToast(id,n,important=false){
 let root=document.getElementById('item-toast');if(!root){root=document.createElement('div');root.id='item-toast';root.className='item-toast';root.setAttribute('role','status');document.body.append(root);}
 const dialogs=[...document.querySelectorAll('dialog[open]')];(dialogs[dialogs.length-1]||document.body).append(root);
 root.textContent=((important?IMPORTANT_GOODS:GOODS)[id]?.name||id)+' '+(n>0?'+':'')+n;root.hidden=false;root.style.animation='none';void root.offsetWidth;root.style.animation='';
 const nonce=String(Date.now())+Math.random();root.dataset.notice=nonce;setTimeout(()=>{if(root.dataset.notice===nonce)root.hidden=true;},1000);
}
function bareHandsAvailable(a){return !equippedItems(a).some(id=>GOODS[id].weaponType && GOODS[id].weaponCategory!=='shield') && ['leftHand','rightHand'].some(s=>!slotBlocked(s,a));}
function itemRequirementsText(g){
 const rows=[];if(g.kind==='equipment'){rows.push(g.material==='wood'?'능력치 제한 없음':Object.entries(g.minStats||{}).map(([k,n])=>(STAT_DEFS[k]?.label||k)+' '+n+' 이상').join(" / ")||'능력치 제한 없음');}
 if(g.weaponType==='musket')rows.push("화약 / 탄환 필요, 장전 2턴 후 발사");if(g.weaponCategory==='throwing')rows.push('보유 수량만큼 투척, 전투 후 회수');
 if(g.materialProfile?.harvestKind){const mat=g.materialProfile,cfg=CONTENT_DATA.settings.crafting.harvest,rule=cfg.kinds[mat.harvestKind];const max=Math.min(2,Math.max(0,materialSizeIndex(mat.sourceSize)+(rule.sizeOffset||0)));rows.push(cfg.sizeLabels[mat.sourceSize]+" 원재료 / "+['소형','중형','대형'][max]+" 원재료 규모 / 재료 종류에 맞는 제작법 필요");}
 if(g.runeStone)rows.push('룬 대장간에 판매해 문양 등록 후 각인');
 if(g.effects?.learnRuneGrade)rows.push('더 높은 각인 등급을 이미 배웠다면 사용 불가');
 if(g.effects?.learnRecipes||g.effects?.learnRefining||g.effects?.learnSmithing)rows.push('미습득 지식이 있어야 사용 가능');
 if(g.effects?.learnArts)rows.push("미습득 무기술이 있어야 사용 가능 / 사용에는 기술별 무기 / 능력치 조건 적용");
 if(g.effects?.restore||g.effects?.healParts)rows.push("회복 가능한 부위 / 자원이 있어야 사용 가능 / 전투 중 100 행동력 소모");
 if(g.useConditions)rows.push(typeof g.useConditions==='string'?g.useConditions:JSON.stringify(g.useConditions));
 return '사용 조건: '+(rows.join(' / ')||'별도 제한 없음');
}
function actionNotice(a,text){a.actionNotice={text,until:Date.now()+1000};const state=battle,notice=a.actionNotice;setTimeout(()=>{if(battle===state && a.actionNotice===notice){a.actionNotice=null;renderBattle();}},1000);}
function runeSite(){return player.runeForges?.[player.region];}
function discoverRuneForge(){
 const area=REGIONS[player.region]?.areas?.runeForge;if(!area||runeSite()?.discovered||Math.random()>=(CONTENT_DATA.settings.runes?.discoveryChance??.003))return false;
 player.runeForges ||= {};player.runeForges[player.region]={discovered:true,grade:1+Math.floor(Math.random()*5),permanent:[],temporary:[]};
 const key=player.region+':runeForge';if(!player.visitedServices.includes(key))player.visitedServices.push(key);notify('골목 깊숙한 곳에서 숨겨진 룬 대장간을 발견했습니다.');return true;
}
function visitRuneForge(){
 let site=runeSite();if(!site?.discovered){if(!developer.enabled)return null;player.runeForges ||= {};site=player.runeForges[player.region]={discovered:true,grade:5,permanent:[],temporary:[]};}
 const pool=Object.keys(CONTENT_DATA.tables.runes).filter(id=>CONTENT_DATA.tables.runes[id].grade>=site.grade);
 for(let i=pool.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[pool[i],pool[j]]=[pool[j],pool[i]];}
 site.temporary=pool.slice(0,CONTENT_DATA.settings.runes.temporaryCount);site.visits=(site.visits||0)+1;return site;
}
function rememberSoldRune(id){const s=runeSite();if(!s||!CONTENT_DATA.tables.runes[id])return;s.permanent=[...new Set([...(s.permanent||[]),id])];}
function availableRunes(){const s=runeSite();return [...new Set([...(s?.permanent||[]),...(s?.temporary||[])])].filter(id=>CONTENT_DATA.tables.runes[id]?.grade>=s.grade);}
function atRuneForge(){return !battle&&!player.dead&&!choiceResult&&!hasBattleAftermath()&&!encounterShop?.refused&&encounterShop?.id==='runeForge' && EVENTS[currentEvent]?.shop==='runeForge';}
function runePrice(id,self=false){const r=CONTENT_DATA.tables.runes[id];return r?(self?CONTENT_DATA.settings.runes.selfBaseCost:CONTENT_DATA.settings.runes.npcBaseCost)*(6-r.grade)**2:Infinity;}
function buildRunedGood(baseId,runes){
 const base=GOODS[baseId];if(!base?.weaponType||!Array.isArray(runes)||runes.length>CONTENT_DATA.settings.runes.maxSlots||runes.some(id=>!CONTENT_DATA.tables.runes[id]))throw new Error('잘못된 각인 무기');
 const out=JSON.parse(JSON.stringify(base));out.baseId=baseId;out.runes=[...runes];out.bonuses={...base.bonuses};out.runeEffects={};out.runeBonuses={};
 for(const id of runes){const r=CONTENT_DATA.tables.runes[id];for(const [k,n]of Object.entries(r.bonuses||{})){out.bonuses[k]=(out.bonuses[k]||0)+n;out.runeBonuses[k]=(out.runeBonuses[k]||0)+n;}for(const [k,n]of Object.entries(r.effect||{}))out.runeEffects[k]=(out.runeEffects[k]||0)+n;}
 out.name=base.name+" \""+runes.map(id=>CONTENT_DATA.tables.runes[id].name).join(" / ")+"\"";out.price=base.price+runes.reduce((n,id)=>n+runePrice(id,true)*1.5,0);return out;
}
function hydrateRunedGoods(owner){for(const [id,g]of Object.entries(owner?.customGoods||{})){if(!/^engraved_\d+$/.test(id))throw new Error('잘못된 각인 ID');GOODS[id]=buildRunedGood(g.baseId,g.runes);}}
function engraveRune(weaponId,runeId,self=false,slot=0){
 const site=runeSite(),r=CONTENT_DATA.tables.runes[runeId],g=GOODS[weaponId],cost=runePrice(runeId,self);
 if(!atRuneForge()||!site||!r||!availableRunes().includes(runeId)||r.grade<site.grade||!g?.weaponType||!(player.inventory[weaponId]>0||player.equipped.includes(weaponId))||!Number.isInteger(slot)||slot<0||slot>=CONTENT_DATA.settings.runes.maxSlots)return false;
 if(self&&(!player.runeGrade||r.grade<player.runeGrade))return notify('이 등급의 룬 각인법을 먼저 배워야 합니다.');if(player.gold<cost)return notify('각인 비용이 부족합니다.');
 const runes=[...(g.runes||[])];if(slot>runes.length)return false;runes[slot]=runeId;const baseId=g.baseId||weaponId,out=buildRunedGood(baseId,runes);player.runeSerial=(player.runeSerial||0)+1;let id='engraved_'+player.runeSerial;while(GOODS[id])id='engraved_'+(++player.runeSerial);
 GOODS[id]=out;player.customGoods ||= {};player.customGoods[id]={baseId,runes};player.gold-=cost;
 const index=player.equipped.indexOf(weaponId);if(index>=0)player.equipped[index]=id;else{addGood(weaponId,-1);addGood(id);}
 render();notify('룬 각인을 마쳤습니다.');return id;
}
let runeSelection={weapon:null,rune:null,slot:0};
function renderRuneForge(){
 const panel=document.getElementById('rune-panel');
 panel.hidden=!atRuneForge();if(panel.hidden)return;const s=runeSite(),weapons=[...new Set([...player.equipped,...Object.keys(player.inventory)])].filter(id=>GOODS[id]?.weaponType),runes=availableRunes();
 if(!weapons.includes(runeSelection.weapon))runeSelection.weapon=weapons[0];if(!runes.includes(runeSelection.rune))runeSelection.rune=runes[0];
 panel.replaceChildren(paragraph(s.grade+"급 룬 대장간 / 1급이 최고 / 무기당 최대 "+CONTENT_DATA.settings.runes.maxSlots+'개 각인'),paragraph('판매한 룬은 이 대장간에 영구 등록됩니다. 진열 문양은 방문할 때마다 바뀝니다.'));
 for(const id of runes)panel.append(paragraph((s.permanent.includes(id)?'영구 등록':'이번 방문')+" / "+CONTENT_DATA.tables.runes[id].grade+'급 '+CONTENT_DATA.tables.runes[id].name+': '+CONTENT_DATA.tables.runes[id].description));
 if(!weapons.length||!runes.length){panel.append(paragraph('각인할 무기 또는 가능한 룬이 없습니다.'));return;}
 const redraw=()=>renderRuneForge();panel.append(fieldSelect('무기',runeSelection.weapon,weapons.map(id=>[id,GOODS[id].name]),id=>{runeSelection.weapon=id;runeSelection.slot=0;redraw();}),fieldSelect('룬',runeSelection.rune,runes.map(id=>[id,CONTENT_DATA.tables.runes[id].grade+'급 '+CONTENT_DATA.tables.runes[id].name]),id=>{runeSelection.rune=id;redraw();}));
 const count=GOODS[runeSelection.weapon].runes?.length||0;runeSelection.slot=Math.min(runeSelection.slot,count);panel.append(fieldSelect('각인 칸',String(runeSelection.slot),Array.from({length:Math.min(count+1,CONTENT_DATA.settings.runes.maxSlots)},(_,i)=>[String(i),(i+1)+'번 '+(i<count?'기존 룬 교체':'빈 칸')]),v=>{runeSelection.slot=Number(v);redraw();}));
 panel.append(paragraph('대장장이 의뢰 '+runePrice(runeSelection.rune)+"G / 직접 각인 "+runePrice(runeSelection.rune,true)+"G / 습득 등급 "+(player.runeGrade||'없음')),button('대장장이에게 의뢰',()=>engraveRune(runeSelection.weapon,runeSelection.rune,false,runeSelection.slot)),button("작업장 대여 / 직접 각인",()=>engraveRune(runeSelection.weapon,runeSelection.rune,true,runeSelection.slot)));
}
function runeAccuracy(a){return equippedItems(a).reduce((n,id)=>n+(GOODS[id].runeEffects?.accuracy||0),0);}
function healFromAttack(actor, weapon, damage) {
  if (!(damage > 0)) return;
  const accessories = equippedItems(actor).filter(isAccessory);
  const ratio = flagValue(actor, 'lifesteal', 0) + (weapon?.lifesteal || 0) +
    (weapon?.runeEffects?.lifesteal || 0) +
    accessories.reduce((sum, id) => sum + (GOODS[id].lifesteal || 0), 0);
  if (ratio > 0) healBody(actor, Math.floor(damage * Math.min(1, ratio)));
}
function runeHitEffects(a,target,weapon,damage=0){
 healFromAttack(a, weapon, damage);
 const e=weapon?.runeEffects;if(!e)return;
 if(e.bleeding)addStatus(target,{id:'bleeding',stacks:e.bleeding,turns:3});
 if(e.weaken){target.statuses=target.statuses.filter(s=>!(s.runeWeakness));addStatus(target,{id:'stat',key:'str',amount:-e.weaken,stacks:1,turns:3,runeWeakness:true});}
}
function shopSupplyChance(g){
 if(g.uniqueKey){if(player.uniqueOwned?.[g.uniqueKey])return 0;const reserved=player.uniqueStock?.[g.uniqueKey];if(reserved&&reserved!==player.region)return 0;}
 return Math.min(1,(g.rarity??1)/(g.demand||1));
}
function reserveUniqueStock(stock){player.uniqueStock ||= {};const seen=new Set();return stock.filter(id=>{const key=GOODS[id]?.uniqueKey;if(!key)return true;if(seen.has(key)||player.uniqueOwned?.[key]||player.uniqueStock[key]&&player.uniqueStock[key]!==player.region)return false;seen.add(key);player.uniqueStock[key]=player.region;return true;});}
