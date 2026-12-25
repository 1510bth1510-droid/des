'use strict';
function garmentOwner(actor){return actor?.player||actor===player?player:actor;}
function clothingWetness(actor,id){return garmentOwner(actor)?.garmentWetness?.[id]||0;}
function soakClothes(actor,amount=1){const owner=garmentOwner(actor);owner.garmentWetness||={};if(amount>=.5){owner.states||=[];if(!owner.states.includes('worldWet'))owner.states.push('worldWet');if(battle&&actor.statuses)addStatus(actor,{id:'wet',stacks:1,turns:3});}for(const id of equippedItems(actor)){const g=GOODS[id];if(g&&!g.weaponType&&!g.prosthetic&&!isAccessory(id)&&equipmentCoverage(id).length)owner.garmentWetness[id]=Math.max(owner.garmentWetness[id]||0,clamp(amount,0,1));}}
function clothingDryRate(weather,shelter='outside',worn=true){
 const c=CONTENT_DATA.settings.environment.wetClothes||{baseDryPerHour:.12},temp=shelter==='inside'?20+(weather.temperature-20)*.45:shelter==='underground'?16:weather.temperature;
 const wind=shelter==='outside'?weather.windSpeed:.5,solar=shelter==='outside'?weather.radiation:0;
 const saturation=t=>Math.exp(17.67*t/(t+243.5)),humidity=shelter==='outside'?weather.humidity:clamp(weather.humidity*saturation(weather.temperature)/saturation(temp),10,100);
 return clamp(c.baseDryPerHour*Math.max(.08,(100-humidity)/50)*Math.max(.1,(temp+8)/28)*(1+wind*.12+solar/900)*(worn?1:.35),.001,.7);
}
function tickWetClothes(actor,weather=weatherAt()){
 const owner=garmentOwner(actor),worn=new Set(equippedItems(actor)),map=owner.garmentWetness||={},shelter=environmentShelter();
 for(const id of new Set([...Object.keys(map),...worn])){
  const g=GOODS[id];if(!g||g.weaponType||g.prosthetic||isAccessory(id)||!equipmentCoverage(id).length){delete map[id];continue;}
  if(!worn.has(id)&&!(owner.inventory?.[id]>0)){delete map[id];continue;}
  const material=thermalGarment(g),rain=shelter==='outside'&&worn.has(id)?weather.precipitation:0;
  const absorb=material.absorption??.8,soak=rain>0?Math.min(.85,(rain*.14+.025)*absorb):0;
  const wet=clamp((map[id]||0)+soak-(soak>0?0:clothingDryRate(weather,shelter,worn.has(id))/(absorb+.2)),0,1);
  if(wet>.0001)map[id]=wet;else delete map[id];
 }
 if(Object.values(map).some(n=>n>=.5)){owner.states||=[];if(!owner.states.includes('worldWet'))owner.states.push('worldWet');}else if(!Object.values(map).some(n=>n>.01))magicClean(actor,['worldWet']);
}
function clothingWarmthFactor(actor,id,weather){
 const wet=clothingWetness(actor,id),material=thermalGarment(GOODS[id]);
 const cold=Math.max(0,15-weather.temperature)/40,humid=Math.max(0,weather.humidity-50)/200;
 return clamp(1-wet*(material.wetInsulationLoss??.55)*(1+cold+humid),.08,1);
}
