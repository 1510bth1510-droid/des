'use strict';
// Local, deterministic hourly atmosphere. Radiation, vapour, pressure and heat are coupled;
// this is a game climate model, not a global fluid-dynamics forecast.
const environmentCache=new Map();
const THERMAL_STATES=['chilly','overheated','hypothermia','heatstroke'];
function environmentHash(text){let n=2166136261;for(const c of String(text)){n^=c.charCodeAt(0);n=Math.imul(n,16777619);}return (n>>>0)/4294967296;}
function environmentSeed(){return player.environment?.seed??environmentHash(player.runId||'distortio');}
function climateLatitude(region){const r=REGIONS[region],c=r.climate;return c.inferred&&['west','east'].includes(r.continent)?Math.abs(c.latitude):c.latitude;}
function solarInfo(region=player.region,hours=player.elapsedHours,minute=player.clockMinutes||0){
 const c=REGIONS[region]?.climate||CONTENT_DATA.tables.regions.central_town.climate,rad=Math.PI/180;
 const absolute=8+hours+minute/60,day=Math.floor(absolute/24),hour=((absolute%24)+24)%24;
 const decl=CONTENT_DATA.settings.environment.obliquity*rad*Math.sin(2*Math.PI*(day%120-30)/120),lat=climateLatitude(region)*rad;
 const limit=clamp(-Math.tan(lat)*Math.tan(decl),-1,1),daylight=24*Math.acos(limit)/Math.PI;
 const sunrise=12-daylight/2,sunset=12+daylight/2;
 const altitude=Math.asin(clamp(Math.sin(lat)*Math.sin(decl)+Math.cos(lat)*Math.cos(decl)*Math.cos((hour-12)*Math.PI/12),-1,1))/rad;
 return {hour,day,daylight,sunrise,sunset,altitude,clearRadiation:Math.max(0,1050*Math.sin(altitude*rad))};
}
function climateSeason(region,hours=player.elapsedHours){
 const c=REGIONS[region].climate,day=(Math.floor((8+hours)/24)%120+120)%120;
 // Local summer follows the hemisphere; tropical wet/dry follows the same rain cycle.
 const phase=2*Math.PI*(day-60)/120+(climateLatitude(region)<0?Math.PI:0),heat=Math.cos(phase);
 const index=c.seasonCount===1?0:c.seasonCount===2?(heat>=0?0:1):heat>.5?1:heat<-.5?3:Math.sin(phase)<0?0:2;
 let offset;
 if(c.seasonCount===1)offset=c.seasons[0].temperatureOffset||0;
 else if(c.seasonCount===2){const warm=c.seasons[0].temperatureOffset??c.seasonAmplitude,cool=c.seasons[1].temperatureOffset??-c.seasonAmplitude;offset=(warm+cool)/2+(warm-cool)/2*heat;}
 else {const position=(((day/120-.25+(climateLatitude(region)<0?.5:0))%1+1)%1)*4,left=Math.floor(position),fraction=position-left,blend=(1-Math.cos(fraction*Math.PI))/2;offset=(c.seasons[left].temperatureOffset??0)*(1-blend)+(c.seasons[(left+1)%4].temperatureOffset??0)*blend;}
 return {name:c.seasons[index].name,offset,heat,index};
}
function weatherPosition(region){const p=CONTENT_DATA.settings.worldAtlas.regions[region]||{};return {x:Number.isFinite(p.x)?p.x:environmentHash(region)*100,y:Number.isFinite(p.y)?p.y:90-REGIONS[region].climate.latitude};}
function pressureField(region,hour){
 const c=REGIONS[region].climate,pos=weatherPosition(region),seed=environmentSeed()*100;
 return 1013+9*Math.sin(hour/39+pos.x/13+pos.y/29+seed)+5*Math.sin(hour/71-pos.y/19+seed*.7)-climateSeason(region,hour).heat*2;
}
function weatherAt(region=player.region,hours=player.elapsedHours){
 if(!REGIONS[region]?.climate)region='central_town';
 const h=Math.floor(hours),key=environmentSeed()+':'+region+':'+h;
 if(environmentCache.has(key))return environmentCache.get(key);
 const c=REGIONS[region].climate,seed=environmentSeed(),neighbors=Object.keys(REGIONS[region].neighbors||{}).filter(id=>REGIONS[id]?.climate);
 let temperature=c.meanTemperature,humidity=c.baselineHumidity,cloud=humidity/130,rain=0,vapour=humidity/100*6.112*Math.exp(17.67*temperature/(temperature+243.5));
 let result;
 for(let t=h-24;t<=h;t++){
  const sun=solarInfo(region,t,0),season=climateSeason(region,t),pressure=pressureField(region,t)-(temperature-c.meanTemperature-season.offset)*.12,trend=pressure-pressureField(region,t-1);
  const gradient=neighbors.reduce((n,id)=>n+Math.abs(pressure-pressureField(id,t)),0)/Math.max(1,neighbors.length);
  const wind=clamp(1+gradient*.6+Math.abs(trend)*2+(c.coastal?1.5:0),.1,28);
  const moistureSeason=['Aw','Am','Cwa','Cwb'].includes(c.code)?season.heat*9:['Csa','Csb'].includes(c.code)?-season.heat*9:0;
  const saturation=6.112*Math.exp(17.67*temperature/(temperature+243.5));
  const supply=clamp((c.baselineHumidity+moistureSeason)/100,.1,.98)*6.112*Math.exp(17.67*(c.meanTemperature+season.offset)/(c.meanTemperature+season.offset+243.5));
  vapour=clamp(vapour+(supply-vapour)*.08+Math.max(0,sun.clearRadiation)*.00015-rain*.08,.15,65);
  humidity=clamp(100*vapour/saturation,5,100);
  const desiredCloud=clamp((humidity-45)/65+(1013-pressure)*.015-Math.max(0,trend)*.08,0,1);
  cloud=clamp(cloud+(desiredCloud-cloud)*.25,0,1);
  const radiation=sun.clearRadiation*(1-.78*Math.pow(cloud,1.5));
  rain=cloud>.68&&humidity>78?Math.max(0,(cloud-.68)*12+(humidity-90)*.1):0;
  const heatTarget=c.meanTemperature+season.offset+c.diurnalRange*.5*Math.sin((sun.hour-9)*Math.PI/12)+
    (radiation/1000-.25)*2-(1-cloud)*Math.max(0,-sun.altitude)/20-rain*.35;
  temperature=clamp(temperature+(heatTarget-temperature)*(c.coastal?.12:.22)+(supply-vapour)*.008,-70,65);
  const position=weatherPosition(region);let gx=0,gy=0;
  for(const id of neighbors){const np=weatherPosition(id),dx=np.x-position.x,dy=np.y-position.y,d2=Math.max(1,dx*dx+dy*dy),dp=pressureField(id,t)-pressure;gx+=dp*dx/d2;gy+=dp*dy/d2;}
  const direction=((Math.atan2(gx,gy)*180/Math.PI)+(climateLatitude(region)>=0?35:-35)+(c.coastal?Math.sin((sun.hour-6)*Math.PI/12)*25:0)+720)%360;
  const stationPressure=pressure*Math.exp(-c.elevation/8434);
  const kind=rain>.05?(temperature<=1?'눈':rain>3?'폭우':'비'):cloud>.85?'흐림':humidity>94&&sun.altitude<10&&wind<4?'안개':cloud>.4?'구름 많음':'맑음';
  result={region,hour:h,temperature,humidity,pressure:stationPressure,seaLevelPressure:pressure,pressureTrend:trend,windDirection:direction,windSpeed:wind,cloud,precipitation:rain,radiation,sunshine:radiation/Math.max(1,sun.clearRadiation),weather:kind,season:season.name,...sun};
 }
 if(environmentCache.size>512)environmentCache.clear();environmentCache.set(key,result);return result;
}
function daylightPeriod(hours=player.elapsedHours,minute=player.clockMinutes||0){
 const sun=solarInfo(player.region,hours,minute),w=weatherAt(player.region,hours),light=sun.clearRadiation*(1-.78*Math.pow(w.cloud,1.5));
 if(sun.altitude< -6)return '밤';
 if(sun.hour<sun.sunrise)return '새벽';if(sun.hour>sun.sunset)return '저녁';
 const progress=(sun.hour-sun.sunrise)/Math.max(.1,sun.daylight);
 if(progress<.12+w.cloud*.04)return '새벽';
 if(progress<.42)return '아침';
 const peak=solarInfo(player.region,hours+12-sun.hour,0).clearRadiation;
 return progress<=.62&&light>peak*.18?'점심':'저녁';
}
function thermalRaceProfile(actor){
 if(actor?.thermalComfort)return actor.thermalComfort;
 const source=actor?.templateId&&ENEMIES[actor.templateId]?.thermalComfort;if(source)return source;
 const appearance=actor?.player||actor===player?player.appearance:{races:[raceIdOf(actor?.race)],subrace:actor?.subrace};
 const ids=[...selectedRaceParents(appearance||{}),appearance?.subrace].filter(id=>RACES[id]);
 const specific=ids.filter(id=>RACES[id].raceType==='subspecies');const selected=ids.filter(id=>!specific.some(s=>RACES[s].parentRace===id));const profiles=selected.map(id=>RACES[id].thermalComfort).filter(Boolean);
 if(!profiles.length)return RACES.human.thermalComfort;
 const average=key=>profiles.reduce((n,p)=>n+p[key],0)/profiles.length;
 return {minTemperature:average('minTemperature'),maxTemperature:average('maxTemperature'),minHumidity:average('minHumidity'),maxHumidity:average('maxHumidity'),humiditySensitivity:average('humiditySensitivity'),inert:profiles.every(p=>p.inert)};
}
function environmentShelter(){
 if(player.travel)return 'outside';
 if(/^(?:knight|magicSchool)(?:Campus|Dorm|Exam)$/.test(currentEvent)||['teacherClass','teacherOffer','teacherTournament','knightTournamentLodging'].includes(currentEvent))return 'inside';
 if(/mine|prisonCell|apothecaryCellar/i.test(currentEvent))return 'underground';
 const area=REGIONS[player.region]?.areas?.[player.location];
 return ['inn','guild','shop'].includes(area?.kind)||['inn','chefWork','chefPrep','chefTalk','chefIdle','chefRush','bankHall','artisanHall','guildHall','home'].includes(currentEvent)?'inside':'outside';
}
function thermalGarment(item){
 const materials=CONTENT_DATA.settings.environment.materials,kind=item.materialProfile?.harvestKind;
 const profile=item.materialProfile||(item.material?craftingMaterial(item.material):null),harvest=profile?.harvestKind||kind;
 const material=materials[item.material]?item.material:({fur:'fur',leather:'leather',scale:'scale',bone:'bone'}[harvest])||item.thermalMaterial||'linen';
 const base=materials[material]||materials.iron;return item.thermal?{...base,...item.thermal}:base;
}
function thermalCondition(actor,weather=weatherAt()){
 const p=thermalRaceProfile(actor),shelter=environmentShelter();let min=p.minTemperature,max=p.maxTemperature;if((actor?.player||actor===player?player.traits:actor?.traits||[]).includes('nutritionThin')){min+=4;max-=2;}
 let temp=weather.temperature,wind=weather.windSpeed,wet=weather.precipitation>.1,solar=weather.radiation;
 if(shelter==='underground'){temp=16;wind=0;wet=false;solar=0;}
 else if(shelter==='inside'){temp=20+(temp-20)*.45;wind*=.08;wet=false;solar*=.1;}
 let insulation=0,retention=0,metalShift=0;
 const weights=bodyPlanDefinition(actor).weights,total=Object.keys(actor.body?.parts||weights).reduce((n,k)=>n+(weights[k]||1),0);
 for(const id of equippedItems(actor)){
  const g=GOODS[id];if(!g||g.weaponType||g.prosthetic||isAccessory(id)&&!g.thermal)continue;
  const covered=equipmentCoverage(id).filter(part=>!missingParts(actor).has(part));if(!covered.length)continue;
  const fraction=covered.reduce((n,k)=>n+(weights[k]||0),0)/Math.max(1,total),m=thermalGarment(g);
  insulation+=m.coldExpansion*fraction*clothingWarmthFactor(actor,id,{...weather,temperature:temp});max+=m.hotExpansion*fraction;retention+=m.heatRetention*fraction;
  const response=Math.log1p(m.conductivity)/(1+m.specificHeat/500);
  metalShift+=response*fraction*(temp<15?(15-temp)*.08:-Math.max(0,temp-24)*.06-solar/500);
 }
 min-=Math.min(28,insulation);min+=metalShift;max=Math.max(min+1,max+metalShift);
 const humidHeat=Math.max(0,weather.humidity-p.maxHumidity)*Math.max(0,temp-20)*.006*p.humiditySensitivity;
 const windCold=temp<15?wind*(15-temp)*.045:Math.min(wind,8)*.15;
 const felt=temp+humidHeat+solar/600+retention*Math.max(0,temp-20)/15-windCold-(wet&&temp<20?3:0);
 const discomfort=(weather.humidity<p.minHumidity||weather.humidity>p.maxHumidity)&&p.humiditySensitivity>0;
 const cold=p.inert?0:Math.max(0,min-felt),hot=p.inert?0:Math.max(0,felt-max);
 const state=cold>=10?'hypothermia':hot>=10?'heatstroke':cold>0?'chilly':hot>0?'overheated':null;
 return {state,min,max,felt,humidityDiscomfort:discomfort,severe:state==='hypothermia'||state==='heatstroke',inert:p.inert};
}
function syncThermalStates(actor){
 const owner=actor?.player||actor===player?player:actor;if(!owner)return;
 const state=thermalCondition(actor).state;owner.states=(owner.states||[]).filter(id=>!THERMAL_STATES.includes(id));if(state)owner.states.push(state);
}
function applyThermalStats(stats,actor){if(!battle)return stats;const condition=thermalCondition(actor),factor=condition.severe?.7:condition.state?.96:1;stats.agi*=factor;stats.dex*=factor;return stats;}
function thermalAPMultiplier(actor){const c=thermalCondition(actor);return c.severe?.7:c.state?.95:1;}
function tickThermalActor(actor){
 if((actor.player||actor===player)&&recoveringSanity){for(const id of THERMAL_STATES)player.states=player.states.filter(s=>s!==id);player.thermalExposure={hour:player.elapsedHours,cold:0,hot:0,humidity:0};return;}
 if(actor.current.hp<=0)return;const owner=actor.player||actor===player?player:actor,condition=thermalCondition(actor),hour=player.elapsedHours;
 const exposure=owner.thermalExposure||={hour:-1,cold:0,hot:0,humidity:0};if(exposure.hour===hour)return;exposure.hour=hour;
 tickWetClothes(actor);tickSuperRegeneration(actor);
 syncThermalStates(actor);exposure.cold=condition.state&&['chilly','hypothermia'].includes(condition.state)?exposure.cold+1:0;exposure.hot=condition.state&&['overheated','heatstroke'].includes(condition.state)?exposure.hot+1:0;
 exposure.humidity=condition.humidityDiscomfort?exposure.humidity+1:0;
 const config=CONTENT_DATA.settings.environment;
 let sanity=condition.severe?config.severeSanityPerHour:Math.max(exposure.cold,exposure.hot)>0&&Math.max(exposure.cold,exposure.hot)%24===0?config.mildSanityPerDay:0;
 if(exposure.humidity>0&&exposure.humidity%24===0)sanity+=1;
 if(sanity){if(actor.player||actor===player)changeSanity(-sanity,'event');else actor.current.sanity=Math.max(0,(actor.current.sanity??actor.stats.sanity??100)-sanity);}
 if(condition.severe){const amount=Math.max(1,Math.ceil((actor.player?player.stats.hp:actor.stats.hp)*config.severeHPPercentPerHour));damageWithCause({kind:'status',status:STATE_LABELS[condition.state],stacks:1},()=>damagePart(actor,'torso',amount));if(actor.player||actor===player)checkDeath(STATE_LABELS[condition.state]+'으로 체온을 유지하지 못했습니다.');}
}
function tickEnvironmentHour(){
 tickFoodClimate();
 if(battle){for(const actor of battle.actors)tickThermalActor(actor);}
 else {tickThermalActor(player);const actors=player.allies.map((_,i)=>companionActor(i)).filter(Boolean);for(const [i,actor]of actors.entries()){tickThermalActor(actor);saveCompanion(i,actor);}if(actors.some(a=>a.current.hp<=0)){const recovered=finishCompanions(actors);if(recovered.length)offerLoot(recovered);}}
}
function weatherDetailsText(){
 const w=weatherAt(),c=REGIONS[player.region].climate||REGIONS.central_town.climate,dir=['북','북동','동','남동','남','남서','서','북서'][Math.round(w.windDirection/45)%8];
 const clock=n=>String(Math.floor(n)).padStart(2,'0')+':'+String(Math.floor(n%1*60)).padStart(2,'0');
 return w.season+" / "+w.weather+" / "+w.temperature.toFixed(2)+"도 / 습도 "+weatherNumber(w.humidity)+"% / "+weatherNumber(w.pressure)+"hPa / "+dir+'풍 '+w.windSpeed.toFixed(2)+"m/s / 구름 "+weatherNumber(w.cloud*100)+"% / 일사 "+weatherNumber(w.radiation)+"W/m² / 일조 "+weatherNumber(w.sunshine*100)+"% / 일출 "+clock(w.sunrise)+' / 일몰 '+clock(w.sunset)+" / 낮 길이 "+w.daylight.toFixed(2)+"시간 / "+c.seasonCount+'계절';
}
function validateEnvironment(owner,encounter=null){
 const actors=[...Object.values(owner.allyData||{}),...Object.values(owner.namedState||{}).map(r=>r?.snapshot).filter(Boolean),...(encounter?.actors||[])];
 if(owner.startingAge!==undefined&&(!Number.isSafeInteger(owner.startingAge)||owner.startingAge<CONTENT_DATA.settings.startingAge.minimum))throw Error('시작 나이 저장 오류');
 for(const actor of [owner,...actors]){for(const [id,w]of Object.entries(actor?.garmentWetness||{}))if(typeof id!=='string'||!Number.isFinite(w)||w<0||w>1)throw Error('옷 젖음 저장 오류');for(const [part,due]of Object.entries(actor?.regrowthDue||{}))if(!BODY_PARTS[part]||!Number.isFinite(due)||due<0)throw Error('초재생 저장 오류');}
 const e=owner.environment;if(e&&(!Number.isFinite(e.seed)||e.seed<0||e.seed>1))throw Error('기후 저장 오류');
 for(const record of [owner.drugTolerance,...actors.map(a=>a?.drugTolerance)].filter(Boolean))for(const [key,r]of Object.entries(record)){if(!GOODS['drug_'+key]||!Number.isSafeInteger(r.day)||r.day<0||!Number.isSafeInteger(r.count)||r.count<0||!Number.isFinite(r.potency)||r.potency<CONTENT_DATA.settings.environment.minimumDrugPotency||r.potency>1)throw Error('약물 내성 저장 오류');}
 const exposures=[owner.thermalExposure,...actors.map(a=>a?.thermalExposure)].filter(Boolean);for(const e of exposures)if(['cold','hot','humidity'].some(k=>!Number.isSafeInteger(e[k])||e[k]<0)||!Number.isSafeInteger(e.hour)||e.hour< -1)throw Error('온도 노출 저장 오류');
}

function weatherNumber(n){return Number(n.toFixed(2));}
function weatherText(){const w=weatherAt();return w.season+" / "+w.weather+" / "+w.temperature.toFixed(2)+"도";}
function thermalComfortText(actor=player){const c=thermalCondition(actor),p=thermalRaceProfile(actor);return '체감 '+c.felt.toFixed(2)+"도 / 장비 적용 적정 "+c.min.toFixed(2)+'~'+c.max.toFixed(2)+"도 / 적정 습도 "+weatherNumber(p.minHumidity)+'~'+weatherNumber(p.maxHumidity)+'%'+(c.humidityDiscomfort?" / 습도가 불편합니다.":'')+" / 옷 젖음 "+weatherNumber(Math.max(0,...equippedItems(actor).map(id=>clothingWetness(actor,id)))*100)+'%';}
