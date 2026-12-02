'use strict';
function campHasKnife(){return [...new Set([...Object.keys(player.inventory||{}),...(player.equipped||[])])].some(id=>{const g=GOODS[id];return g?.kind==='equipment'&&(g.weaponType==='dagger'||/나이프|단검/.test(g.name))&&(genuineCount(id)>0||player.equipped.includes(id));});}
function campHasTrees(){const area=areaAt(player.region,player.location);return typeof area?.hasTrees==='boolean'?area.hasTrees:!!currentRegion().hasTrees;}
function campFuelAvailable(){return genuineCount('dryWood')>0||campHasTrees()&&campHasKnife();}
function campCookingFireActive(){const f=player.campfire;return campfireAvailable()&&f?.visit===player.eventCount&&f.region===player.region&&f.location===player.location;}
function campIgnitionRates(dex=getStats().dex){const c=CONTENT_DATA.settings.campCooking,s=Math.max(0,dex);return {break:Math.max(c.flintBreakFloor,c.flintBreakBase/(1+s/c.skillScale)),success:Math.min(c.flintSuccessCap,c.flintSuccessBase+(c.flintSuccessCap-c.flintSuccessBase)*s/(s+c.skillScale))};}
function useCookingIgniter(id){
 if(!['flint','tinderbox'].includes(id)||!genuineCount(id)||!hasRun||player.dead||battle)return;
 if(simpleCookingAvailable()){openCookingEngine();return;}
 if(!campfireAvailable())return notify('불을 피울 수 없는 장소.');
 if(!campFuelAvailable())return notify('마른나무 필요. 나무가 있는 장소에서는 나이프로 조달.');
 const c=CONTENT_DATA.settings.campCooking,visit=player.eventCount,region=player.region,location=player.location,rates=campIgnitionRates();
 if(id==='flint'&&Math.random()<rates.break){addGood(id,-1);spendMinutes(c.attemptMinutes);recordJourney('불을 붙이려다 부싯돌이 부서졌습니다.');render();notify('부싯돌이 부서졌습니다. '+c.attemptMinutes+'분이 지났습니다.');return;}
 if(id==='flint'&&Math.random()>=rates.success){spendMinutes(c.attemptMinutes);recordJourney('불붙이기에 실패했습니다.');render();notify('불붙이기에 실패해 '+c.attemptMinutes+'분이 지났습니다.');return;}
 const useNearby=campHasTrees()&&campHasKnife();spendMinutes(c.successMinutes);
 if(player.dead||battle||player.eventCount!==visit||player.region!==region||player.location!==location||!campfireAvailable())return;
 if(!useNearby){if(!genuineCount('dryWood'))return;addGood('dryWood',-1);}
 player.campfire={visit,region,location};recordJourney(useNearby?'주변의 마른 가지를 모아 조리할 불을 피웠습니다.':'마른나무로 조리할 불을 피웠습니다.');render();openCookingEngine();
}
