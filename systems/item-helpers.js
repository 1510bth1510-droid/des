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
 if(g.effects?.learnRecipes||g.effects?.learnRefining||g.effects?.learnSmithing)rows.push('미습득 지식이 있어야 사용 가능');
 if(g.effects?.learnArts)rows.push("미습득 무기술이 있어야 사용 가능 / 사용에는 기술별 무기 / 능력치 조건 적용");
 if(g.effects?.restore||g.effects?.healParts)rows.push("회복 가능한 부위 / 자원이 있어야 사용 가능 / 전투 중 100 행동력 소모");
 if(g.useConditions)rows.push(typeof g.useConditions==='string'?g.useConditions:JSON.stringify(g.useConditions));
 return '사용 조건: '+(rows.join(' / ')||'별도 제한 없음');
}
function actionNotice(a,text){a.actionNotice={text,until:Date.now()+1000};const state=battle,notice=a.actionNotice;setTimeout(()=>{if(battle===state && a.actionNotice===notice){a.actionNotice=null;renderBattle();}},1000);}
function healFromAttack(actor, weapon, damage) {
  if (!(damage > 0)) return;
  const accessories = equippedItems(actor).filter(isAccessory);
  const ratio = flagValue(actor, 'lifesteal', 0) + (weapon?.lifesteal || 0) +
    accessories.reduce((sum, id) => sum + (GOODS[id].lifesteal || 0), 0);
  if (ratio > 0) healBody(actor, Math.floor(damage * Math.min(1, ratio)));
}
function shopSupplyChance(g){
 if(g.uniqueKey){if(player.uniqueOwned?.[g.uniqueKey])return 0;const reserved=player.uniqueStock?.[g.uniqueKey];if(reserved&&reserved!==player.region)return 0;}
 return Math.min(1,(g.rarity??1)/(g.demand||1));
}
function reserveUniqueStock(stock){player.uniqueStock ||= {};const seen=new Set();return stock.filter(id=>{const key=GOODS[id]?.uniqueKey;if(!key)return true;if(seen.has(key)||player.uniqueOwned?.[key]||player.uniqueStock[key]&&player.uniqueStock[key]!==player.region)return false;seen.add(key);player.uniqueStock[key]=player.region;return true;});}
