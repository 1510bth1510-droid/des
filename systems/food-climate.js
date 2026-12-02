'use strict';
// Food age marks encode accumulated equivalent exposure, not calendar birth dates.
// All existing per-unit transfers carry this value, preserving spoilage across bags/pantries.
function foodDecayRate(weather,shelter='outside'){
 const c=CONTENT_DATA.settings.environment.foodDecay;
 const temperature=shelter==='inside'?20+(weather.temperature-20)*.45:shelter==='underground'?16:weather.temperature;
 return clamp(Math.pow(c.temperatureQ10,(temperature-c.referenceTemperature)/10)*(1+c.humidityWeight*(weather.humidity-c.referenceHumidity)/100),c.minimumRate,c.maximumRate);
}
function tickFoodClimate(){
 const shift=(map,rate)=>{for(const[id,marks]of Object.entries(map||{}))if(perishableFood(id))for(let i=0;i<marks.length;i++)marks[i]+=1-rate;};
 shift(player.roadside.foodAges,foodDecayRate(weatherAt(),environmentShelter()));
 for(const site of Object.values(player.chef?.sites||{})){
  const map=site.pantryAges||={};for(const[id,count]of Object.entries(site.pantry))if(perishableFood(id)){const a=map[id]||=[];while(a.length<count)a.push(player.elapsedHours-1);if(a.length>count)a.length=count;}
  shift(map,foodDecayRate(weatherAt(site.region),site.kind==='stall'?'outside':'inside'));
 }

}
function foodSpoilageChance(rate){return 1-Math.pow(1-SPOILAGE_CHANCE,rate);}
