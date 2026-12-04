"use strict";
let cookingOwner=null,cookingPanelOpen=false,cookingRealtime=false,cookingAdvancing=false,cookingLastTime=Date.now();
function ceState(){return player.cookingEngine||=(CookingCore.create());}
function ceConfig(){return CONTENT_DATA.settings.cookingEngine;}
function ceType(type){return ceConfig().toolAliases[type]||type;}
function ceGood(id){return (cookingOwner||player).cookingEngine?.foods?.[id];}
function ceLog(text){const s=ceState();s.log.push(text);if(s.log.length>100)s.log.shift();chefLog(text);}
function ceRecord(tool,op,data={}){const s=ceState();if(op==='add'&&tool.batchStartIndex==null)tool.batchStartIndex=s.history.length;const e={at:s.clock,tool:tool.id,op,...data};s.history.push(e);tool.record.push(e);}
function ceMass(id){const g=GOODS[id];return g?.portionGrams||g?.cookedGrams||ceConfig().ingredients?.[id]?.grams||(g?.meatBase||g?.meatSpecies?1000:/소금|향신|박하|비단초/.test(g?.name)?20:/쌀|밀|귀리|보리|호밀|콩/.test(g?.name)?500:/소금|가루|향신|설탕|허브|잎/.test(g?.name)?100:300);}
function ceIngredient(id,grams,ageMark=undefined){
 sanitizeFoodRecovery(GOODS[id]);
 const g=GOODS[id],base=g.portionBase||id,baseGood=GOODS[base],tags=[...(baseGood.foodTags||[])];
 if(/쌀|밀|귀리|보리|호밀/.test(baseGood.name))tags.push('grain');if(/소금|향신|박하|비단초|가시나무잎/.test(baseGood.name))tags.push('spice');
 let group=base;
 if(baseGood.meatSpecies)group=baseGood.meatSpecies==='cockatrice'&&baseGood.meatCut==='breast'?'meat|cockatrice|breast':tags.includes('fish')?'food_fish':'food_meat';
 const spec=ceConfig().ingredients?.[base]||{};for(const tag of spec.tags||[])if(!tags.includes(tag))tags.push(tag);
 const age=ageMark??player.roadside.foodAges[id]?.[0]??player.elapsedHours,old=Math.max(0,player.elapsedHours-age);
 return {base,group,name:baseGood.name,grams,value:(spec.unitPrice??baseGood.price)*grams/ceMass(base),tags,cookTimes:spec.cookTimes||{},quality:Math.max(.15,(spec.quality??baseGood.mealQuality??1)*(1-old/480)),restorePerGram:Object.fromEntries(Object.entries(baseGood.effects?.restore||{}).map(([k,n])=>[k,n/ceMass(base)])),originRace:baseGood.donor?.race||null,progress:0,char:0,brown:0,moisture:.8,risk:spec.risk??(baseGood.meatSpecies==='cockatrice'&&!chefKnown('dish_cockatrice')?2:tags.includes('meat')||tags.includes('fish')?.8:0),intrinsicRisk:spec.risk??(baseGood.meatSpecies==='cockatrice'&&!chefKnown('dish_cockatrice')?2:tags.includes('meat')||tags.includes('fish')?.8:0),methods:[],steps:[],born:age};
}
function cePartial(base,grams,born){
 const s=ceState(),id='cookingPart_'+(++s.serial),g=GOODS[base];s.foods[id]={...g,name:g.name+' · '+Math.round(grams)+'g',portionBorn:born,portionBase:base,portionGrams:grams,mealSatiation:Math.min(1,grams/300),effects:{...g.effects,restore:Object.fromEntries(Object.entries(g.effects?.restore||{}).map(([k,n])=>[k,Math.floor(n*grams/ceMass(base))]))},price:Math.max(0,Math.floor(g.price*grams/ceMass(base)*2)/2),cookingIngredients:undefined,description:g.description+'\n남은 분량 '+Math.round(grams)+'g',stackable:true};return id;
}
function ceTake(id,grams){
 syncPerishableFood();
 if(!GOODS[id]||!Number.isFinite(grams)||grams<=0)throw Error('사용할 재료와 분량을 확인하세요.');
 const unit=ceMass(id),count=Math.ceil((grams-.000001)/unit),site=chefSite(),stored=Math.min(count,site?.pantry[id]||0),bagCount=count-stored;
 if(genuineCount(id)<bagCount)throw Error('재료가 부족합니다.');
 const left=count*unit-grams,oldBag={...player.inventory};oldBag[id]=(oldBag[id]||0)-bagCount;
 if(left>.001&&!stored&&inventoryCount(oldBag)>=limits().inventory)throw Error('남은 재료를 담을 가방 공간이 필요합니다.');
 const born=stored?(site.pantryAges?.[id]?.[0]??player.elapsedHours):(player.roadside.foodAges[id]?.[0]??player.elapsedHours);

 let parts;
 if(GOODS[id].ingredientProduct&&GOODS[id].mealBase){const item=GOODS[id],base=item.mealBase;parts=[{...ceIngredient(base,grams),base,group:base,name:GOODS[base].name,quality:item.mealQuality||1,value:item.price*grams/ceMass(id),progress:1,components:CookingCore.clone(item.cookedComposition)}];}
 else if(GOODS[id].cookedComposition){const f=grams/Math.max(.00001,GOODS[id].cookedComposition.reduce((n,p)=>n+p.grams,0));parts=GOODS[id].cookedComposition.map(p=>({...CookingCore.clone(p),grams:p.grams*f,value:p.value*f}));}
 else parts=[ceIngredient(id,grams,born)];
 if(stored){site.pantry[id]-=stored;(site.pantryAges?.[id]||[]).splice(0,stored);if(!site.pantry[id])delete site.pantry[id];}if(bagCount)addGood(id,-bagCount);
 if(left>.001){const pid=cePartial(GOODS[id].portionBase||id,left,born);if(stored){site.pantry[pid]=(site.pantry[pid]||0)+1;((site.pantryAges||={})[pid]||=[]).push(born);}else{addGood(pid);if(perishableFood(pid))player.roadside.foodAges[pid]=[born];}}
 return parts;
}
function ceAvailable(){return hasRun&&!player.dead&&!battle&&!player.prison&&!travelAtSea()&&!player.mine;}
function ceKitchenKey(){return chefSite()?chefState().active:chefIsEmployed()?'employment:'+player.region:chefKitchen()?'rented:'+player.region+':'+player.eventCount:'camp:'+player.region+':'+player.eventCount;}
function ceFacilities(){
 const site=chefSite();
 if(site){site.facilities||={burner:2,workbench:2};return site.facilities;}
 if(chefKitchen())return {burner:2,oven:1,workbench:2,fermentationRoom:1};
 return {campfire:1,workbench:1};
}
function ceSyncTools(){
 if(!ceAvailable())return;const s=ceState(),key=ceKitchenKey();
 for(const t of s.tools)if(t.key===key)t.present=false;
 const owned=chefAvailableTools();
 // A bowl and knife are available in rented/mentor kitchens; camping requires owned tools.
 if(chefKitchen()&&!chefSite())for(const type of ['knife','bowl','sieve'])if(!owned.some(t=>ceType(t.type)===type))owned.push({id:'kitchen_'+type,type,material:GOODS['kitchen_'+type].toolMaterials[0],hp:100,max:100});
 const seen={};for(const t of owned){const type=ceType(t.type);if(!ceConfig().tools[type])continue;const count=1;
 for(let i=0;i<count;i++){const instance=t.unit?.uid||t.uid||t.id+':'+(seen[t.id]=(seen[t.id]||0)+1);const existing=s.tools.find(x=>x.key===key&&x.instance===instance);if(existing){existing.present=true;continue;}const cfg=ceConfig().tools[type];s.tools.push({id:'tool_'+(++s.serial),instance,key,type,name:GOODS[t.id]?.name||cfg.name,material:t.material,capacity:t.record?.capacity||cfg.capacity,efficiency:chefConfig().materials[t.material]?.quality||1,present:true,parts:[],water:0,steps:[],method:null,fire:'medium',heating:false,elapsed:0,dirt:0,contamination:0,record:[],parents:[],output:null});}}
}
function ceTool(id){const t=ceState().tools.find(t=>t.id===id);if(!t)throw Error('현재 주방의 기구를 선택하세요.');return t;}
function ceEnsure(tool){if(!ceAvailable())throw Error('지금 조리할 수 없습니다.');if(ceState().direct)throw Error('직접 행동이 진행 중입니다. 불 끄기는 언제든 가능합니다.');if(tool.present===false)throw Error('이 기구는 소지하지 않았거나 수리가 필요합니다.');if(tool.job)throw Error('자동조리 작업을 먼저 수동으로 전환하세요.');if(tool.output)throw Error('완성 음식을 먼저 꺼내세요.');}
function ceAdd(toolId,id,grams,internal=false){const t=ceTool(toolId);if(!internal)ceEnsure(t);if(CookingCore.mass(t)+grams>t.capacity)throw Error('기구 용량을 초과합니다.');const parts=ceTake(id,grams);t.water+=parts.filter(p=>p.base==='cookingWater').reduce((n,p)=>n+p.grams,0);t.parts.push(...parts.filter(p=>p.base!=='cookingWater'));ceRecord(t,'add',{ingredient:id,grams});ceLog(t.name+'에 '+GOODS[id].name+' '+grams+'g을 넣었습니다.');}
function ceWater(toolId,ml,internal=false){const t=ceTool(toolId);if(!internal)ceEnsure(t);if(!(ml>0)||CookingCore.mass(t)+ml>t.capacity)throw Error('넣을 물의 양과 용량을 확인하세요.');t.water+=ml;ceRecord(t,'water',{ml});}
function ceHeat(toolId,method,fire='medium',internal=false){
 const t=ceTool(toolId);if(!internal)ceEnsure(t);const cfg=ceConfig().tools[t.type];if(!cfg.methods.includes(method)||CookingCore.direct.has(method))throw Error('이 기구에서 할 수 없는 가열입니다.');if(!t.parts.length)throw Error('재료를 먼저 넣으세요.');
 const need=cfg.facilities||[];
 const facilities=ceFacilities(),s=ceState();const facility=need.find(f=>(facilities[f]||0)>s.tools.filter(x=>x.key===t.key&&x.id!==t.id&&x.heating&&x.facility===f).length);
 if(need.length&&!facility)throw Error('사용 가능한 '+need.map(f=>ceConfig().facilities[f]?.name||f).join(' 또는 ')+'가 필요합니다.');
 if(!['low','medium','high'].includes(fire))throw Error('불 세기를 확인하세요.');t.method=method;t.fire=fire;t.heating=true;t.facility=facility;ceRecord(t,'heat',{method,fire});
}
function ceStop(id,internal=false){const t=ceTool(id);if(!internal&&t.job){ceManual(id);}t.heating=false;t.facility=null;ceRecord(t,'stop');}
function ceAct(id,op,minutes=1,internal=false){
 const t=ceTool(id);if(!internal)ceEnsure(t);if(!CookingCore.direct.has(op)||!ceConfig().tools[t.type].methods.includes(op)&&!(internal&&op==='wash'))throw Error('이 기구에서 할 수 없는 행동입니다.');
 if(ceState().direct)throw Error('진행 중인 직접 행동을 먼저 마쳐야 합니다.');
 if(!t.parts.length)throw Error('재료를 먼저 넣으세요.');
 const duration=ceConfig().physics?.directMinutes?.[op]??minutes;
 if(duration<=2){CookingCore.action(t,op);ceRecord(t,'act',{action:op,duration});return;}
 ceState().direct={tool:id,op,remaining:duration};ceRecord(t,'act',{action:op,duration});
}
function ceTransfer(from,to,grams){const a=ceTool(from),b=ceTool(to);ceEnsure(a);ceEnsure(b);if(a===b||CookingCore.mass(b)+grams>b.capacity)throw Error('옮길 기구와 용량을 확인하세요.');const origin=Math.min(a.batchStartIndex??ceState().history.length,b.batchStartIndex??ceState().history.length);const moved=CookingCore.split(a,grams);b.batchStartIndex=origin;b.parts.push(...moved.parts);b.water+=moved.water;b.steps.push(...a.steps);b.parents.push(a.id,...a.parents);ceRecord(b,'transfer',{from,grams});if(CookingCore.mass(a)<.001){a.batchStartIndex=null;a.steps=[];a.record=[];a.parents=[];}}
function ceRecipes(){return Object.entries(CONTENT_DATA.tables.goods).filter(([,v])=>v.cookingIngredients).map(([id,v])=>{
 const text=v.name+' '+id,types=(v.cookingTools||['pot']).map(ceType);let family=types.includes('bakingMold')?'bake':types.includes('steamer')?'steam':types.includes('skewer')?'grill':types.includes('fermenter')?'ferment':types.includes('dryingRack')?'dry':types.includes('pan')?'fry':types.includes('grill')?'grill':types.includes('smoker')?'smoke':types.includes('bowl')?'mix':'boil';if(/훈제/.test(text))family='smoke';
 return {id,name:v.name,grade:v.grade,foodProfession:v.foodProfession,cuisineCategory:v.cuisineCategory,abv:v.abv,family,steps:family==='bake'?['mix','form']:[],ingredients:Object.fromEntries(Object.entries(v.cookingIngredients).map(([key,n])=>[key,n*ceMass(key)])),...(ceConfig().recipes?.[id]||{}),id,name:v.name,grade:v.grade};
 });}
function ceFinish(id,intermediate=false){
 const t=ceTool(id);ceEnsure(t);if(ceState().direct?.tool===id)throw Error('직접 행동이 진행 중입니다.');t.heating=false;t.facility=null;
 const result=CookingCore.evaluate(t,ceRecipes(),chefLevel()),s=ceState(),stamp=++s.serial;
 const recipe=result.match.recipe,field=foodCompletion(result,recipe,t,intermediate),names=[...new Set(t.parts.map(p=>p.name))],family=({fry:'볶음',sear:'구이',pancake:'부침',shallowFry:'튀김',deepFry:'튀김',boil:'탕',simmer:'조림',reduce:'졸임',steam:'찜',grill:'직화구이',roast:'통구이',bake:'구움 요리',smoke:'훈제',ferment:'발효식',pickle:'절임',dry:'건조식',age:'숙성식',mix:'무침',press:'착즙액',strain:'거른 국물',knead:'반죽',form:'빚은 요리',mince:'다짐',crush:'빻은 재료',grind:'분쇄물',mill:'가루'})[CookingCore.family(t)]||'혼합 요리';
 const name=result.match.kind==='정규'?recipe.name:result.match.kind==='변형'?names.slice(0,2).join('·')+' '+recipe.name+' 변형':names.slice(0,2).join('·')+' '+family;
 const signature=JSON.stringify([t.parts.map(p=>[p.base,Math.round(p.grams/Math.max(1,CookingCore.mass(t))*20)]).sort(),CookingCore.family(t)]),menu=recipe&&result.match.kind==='정규'?recipe.id:'creation_'+stableMaterialId(signature);
 const foodId='cooked_'+stamp,tags=[...new Set(t.parts.flatMap(p=>p.tags))],composition=CookingCore.clone(t.parts).map(p=>({...p,grams:p.grams/result.servings,value:p.value/result.servings}));
 const fullness=Math.min(1,t.parts.reduce((n,p)=>n+p.grams,0)/result.servings/300);const restore=Math.max(0,Math.round((10*result.quality+Math.min(20,result.price/10))*fullness));
 if(t.water>0)composition.push({base:'cookingWater',group:'cookingWater',name:'물',grams:t.water/result.servings,value:0,tags:[],quality:1,progress:1,char:0,brown:0,moisture:1,risk:0,methods:[],steps:[]});
 const definition={foodProfession:field,cookedMethod:CookingCore.family(t),ingredientCost:t.parts.reduce((n,p)=>n+p.value,0)/result.servings,...(recipe?.abv!==undefined?{abv:recipe.abv}:{}),cookedAt:player.elapsedHours,name,kind:'item',category:'음식',grade:recipe?.grade||(result.price>=500?1:result.price>=150?2:result.price>=60?3:result.price>=20?4:5),price:result.price,stackable:true,perishable:recipe&&typeof GOODS[recipe.id]?.perishable==='boolean'?GOODS[recipe.id].perishable:true,mealBase:menu,mealQuality:result.quality,mealSatiation:fullness,cookedGrams:result.grams/result.servings,cookedComposition:composition,cookingKind:result.match.kind,unsafe:result.unsafe,foodTags:tags,effects:{restore:{hp:restore,sp:Math.round(restore*.6),mp:Math.max(0,Math.round(t.parts.reduce((n,p)=>n+p.grams*(p.restorePerGram?.mp||0),0)*result.quality/result.servings))},...(result.unsafe?{addStates:['disease']}: {})},description:'공정: '+t.steps.map(op=>CookingCore.methods[op]).join(' → ')+'\n'+result.match.kind+' 요리 · 품질 '+Math.round(result.quality*100)+'% · '+(result.unsafe?'위생상 위험이 있습니다.':'안전성 검사에 문제가 없습니다.')+'\n재료: '+names.join(', ')+'\n'+result.states.filter(p=>p.state).map(p=>p.name+' · '+p.state).join('\n')};
 const flesh=t.parts.filter(p=>!p.tags.includes('spice'));if(flesh.length&&flesh.every(p=>p.originRace&&p.originRace===flesh[0].originRace))definition.donor={race:flesh[0].originRace,processed:true};
 if(recipe&&result.match.kind==='정규'){const rules=ceConfig().recipes?.[recipe.id]||{};definition.price=Math.max(1,Math.round(definition.price*(rules.priceFactor??1)));for(const key of Object.keys(definition.effects.restore))definition.effects.restore[key]=Math.max(0,Math.round(definition.effects.restore[key]*(rules.recoveryFactor??1)));}
 const source=chefAvailableTools().find(v=>(v.unit?.uid||v.uid)===t.instance)||chefAvailableTools().filter(v=>t.instance.startsWith(v.id+':'))[Number(t.instance.split(':').pop())-1];if(source)chefWearTools([source]);
 sanitizeFoodRecovery(definition);
 s.foods[foodId]=definition;if(!CONTENT_DATA.tables.goods[menu])s.foods[menu]={...definition,mealBase:undefined};
 const meaningful=!!t.method||t.steps.includes('mix')&&new Set(t.parts.map(p=>p.base)).size>1||t.steps.includes('press');
 const xp=intermediate||recipe?.ingredientProduct||!meaningful?0:cookingCompletionXP(result.complexity,result.fairPrice,result.servings)*Math.min(1,result.grams/300);grantCareerXP('chef',xp);foodRecordCompletion(field,xp);if(intermediate||recipe?.ingredientProduct)s.foods[foodId].category='식재료';if(recipe?.ingredientProduct){for(const part of definition.cookedComposition)part.group=menu;definition.ingredientProduct=true;definition.perishable=!!GOODS[recipe.id].perishable;}s.discoveries[menu]={name,kind:result.match.kind,clock:s.clock};
 const ancestry=new Set([t.id,...t.parents]),startIndex=Math.min(...s.tools.filter(x=>ancestry.has(x.id)).map(x=>x.batchStartIndex??s.history.length));t.lastScript=s.history.slice(startIndex).filter(e=>ancestry.has(e.tool)).map(e=>CookingCore.clone(e));definition.cookingHistory=CookingCore.clone(t.lastScript);definition.cookMinutes=t.elapsed;
 delete t.recipeHint;t.lastFood=foodId;t.lastDuration=t.lastScript.length?s.clock-t.lastScript[0].at:0;t.batchStartIndex=null;t.output={id:foodId,count:result.servings};t.parts=[];t.water=0;t.steps=[];t.method=null;t.lastAction=null;t.elapsed=0;
 ceLog(name+' '+result.servings+'인분 완성 · 품질 '+Math.round(result.quality*100)+'% · 정상가 '+definition.price+'동화 · 경험치 +'+Math.round(xp*100)/100+(result.unsafe?' · 위생 위험':''));return foodId;
}
function cePantrySpace(){const site=chefSite();return site?Math.max(0,site.tools.filter(t=>t.type==='chest'&&t.hp>0).length*20-Object.values(site.pantry).reduce((n,v)=>n+v,0)):0;}
function ceCollectionTarget(id,destination='auto'){
 if(destination!=='pantry'&&canAddGood(id))return 'bag';
 if(destination!=='bag'&&cePantrySpace()>0)return 'pantry';
 return null;
}
function ceCollect(id,destination='auto'){
 const t=ceTool(id);if(!ceAvailable())throw Error('지금 음식을 꺼낼 수 없습니다.');if(!t.output)throw Error('기구에 완성된 음식이 없습니다.');
 const food=t.output.id,target=ceCollectionTarget(food,destination);if(!target)throw Error('음식을 담을 공간이 없습니다. 가방이나 식당 보관함을 비워 주세요. 완성 음식은 기구에 남아 있습니다.');
 const born=t.output.freshnessMark??GOODS[food].cookedAt??player.elapsedHours;
 if(target==='bag'){addGood(food);const ages=player.roadside.foodAges[food];if(ages?.length)ages[ages.length-1]=born;}
 else {const site=chefSite();site.pantry[food]=(site.pantry[food]||0)+1;((site.pantryAges||={})[food]||=[]).push(born);discoverJournalEntry('items',food,GOODS[food]);}
 if(!--t.output.count){t.output=null;t.record=[];t.parents=[];}
 const message=GOODS[food].name+' 1인분을 '+(target==='bag'?'가방':'식당 보관함')+'에 넣었습니다.';ceLog(message);return message;
}
function ceDiscard(id){const t=ceTool(id);ceEnsure(t);t.parts=[];t.water=0;t.heating=false;t.method=null;t.lastAction=null;ceRecord(t,'discard');ceLog(t.name+'의 내용물을 버렸습니다.');}
function ceSaveRecipe(id,name){const t=ceTool(id);if(!t.lastScript?.length)return;const s=ceState(),script=t.lastScript,first=script[0].at,last=s.clock;const group=GOODS[t.lastFood].mealBase,previous=s.saved.filter(r=>r.group===group).at(-1);const roles=[...new Set(script.flatMap(e=>[e.tool,...(e.from?[e.from]:[])]))];s.saved.push({id:'recipe_'+(++s.serial),name:name||GOODS[t.lastFood].name,group,version:(previous?.version||0)+1,previous:previous?.id||null,tools:roles.map(role=>({role,type:s.tools.find(t=>t.id===role)?.type||'bowl'})),ops:script.map(e=>({...e,at:e.at-first})),duration:t.lastDuration,final:t.id,food:t.lastFood});ceLog('간편요리 조리법을 저장했습니다.');}
function ceRecipePlan(id){
 const recipe=ceRecipes().find(r=>r.id===id);if(!recipe||!chefKnown(id))throw Error('먼저 요리책에서 조리법을 배우세요.');
 if(recipe.plan)return ceResolveRecipePlan(recipe);
 const config=ceConfig(),type=recipe.tool||({bake:'bakingMold',steam:'steamer',grill:'grill',roast:'skewer',smoke:'smoker',ferment:'fermenter',pickle:'fermenter',dry:'dryingRack',age:'dryingRack',mix:'bowl',knead:'bowl',press:'press',strain:'sieve',form:'shapeMold',grind:'mortar',crush:'mortar',mill:'mill',slice:'knife',mince:'knife',grate:'grater',fry:'pan',sear:'pan',pancake:'pan',shallowFry:'pan',deepFry:'pot',boil:'pot',simmer:'pot',reduce:'pot'})[recipe.family];
 if(!config.tools[type]?.methods.includes(recipe.family))throw Error('조리법에 맞는 기구와 조리 방법을 확인하세요.');
 const steps=recipe.steps||[],tools=[{role:'main',type}],ops=[],roles={};roles[type]='main';
 const roleFor=op=>{const tool=config.tools[type].methods.includes(op)?type:Object.keys(config.tools).find(k=>config.tools[k].methods.includes(op));if(!tool)throw Error('공정에 맞는 기구가 없습니다: '+op);if(!roles[tool]){roles[tool]='prep'+tools.length;tools.push({role:roles[tool],type:tool});}return roles[tool];};
 let current=steps.length?roleFor(steps[0]):'main',at=0;const mass=Object.values(recipe.ingredients).reduce((a,b)=>a+b,0),direct=CookingCore.direct.has(recipe.family);
 const items=Object.entries(recipe.ingredients).map(([key,grams])=>{const item=(key==='food_meat'||key==='food_fish'||GOODS[key]?.cookingIngredients)?([...new Set([...Object.keys(player.inventory),...Object.keys(chefSite()?.pantry||{})])].find(k=>meatIngredientMatches(key,k)&&ceIngredientCount(k)*ceMass(k)>=grams)||meatAcquisitionId(key)):meatAcquisitionId(key);return {item,grams,target:CookingCore.target({...ceIngredient(item,1),steps},recipe.family)};});
 const duration=direct?0:Math.max(...items.map(i=>i.target));
 for(const i of items)ops.push({at:steps.length||direct?0:Math.max(0,duration-i.target),tool:current,op:'add',ingredient:i.item,grams:i.grams});
 for(const action of steps){const role=roleFor(action);if(current!==role)ops.push({at,tool:role,op:'transfer',from:current,grams:mass});current=role;const minutes=config.physics?.directMinutes?.[action]??1;ops.push({at,tool:role,op:'act',action,duration:minutes});at+=minutes;}
 if(current!=='main')ops.push({at,tool:'main',op:'transfer',from:current,grams:mass});
 if(recipe.family==='boil')ops.push({at,tool:'main',op:'water',ml:Math.min(800,mass)});
 if(direct){const minutes=config.physics?.directMinutes?.[recipe.family]??1;ops.push({at,tool:'main',op:'act',action:recipe.family,duration:minutes});at+=minutes;}
 else {ops.push({at,tool:'main',op:'heat',method:recipe.family,fire:'medium'});at+=duration;}
 ops.sort((a,b)=>a.at-b.at);ops.push({at,tool:'main',op:'stop'});
 return ceResolveRecipePlan({...recipe,plan:{tools,ops,duration:at,final:'main'}});
}

function ceStartAuto(recipe){
 if(!ceAvailable())throw Error('지금 자동조리를 시작할 수 없습니다.');ceSyncTools();
 const s=ceState(),saved=typeof recipe==='string'?(s.saved.find(r=>r.id===recipe)||ceRecipePlan(recipe)):recipe;
 const requirements={};for(const e of saved.ops)if(e.op==='add')requirements[e.ingredient]=(requirements[e.ingredient]||0)+e.grams;
 for(const[id,g]of Object.entries(requirements))if(ceIngredientCount(id)*ceMass(id)<g)throw Error(GOODS[id].name+'이 부족합니다.');
 const pantrySnapshot=CookingCore.clone(chefSite()?.pantry||{}),pantryAges=CookingCore.clone(chefSite()?.pantryAges||{});
 const snapshot=CookingCore.clone(player.inventory),ages=CookingCore.clone(player.roadside.foodAges),foods=CookingCore.clone(s.foods),reserved={};
 try{for(const[id,g]of Object.entries(requirements))reserved[id]=ceTake(id,g);}catch(e){player.inventory=snapshot;player.roadside.foodAges=ages;if(chefSite()){chefSite().pantry=pantrySnapshot;chefSite().pantryAges=pantryAges;}s.foods=foods;throw e;}
 const job={id:'job_'+(++s.serial),recipe:CookingCore.clone(saved),reserved,tools:{},cursor:0,start:null,status:'도구 대기',key:ceKitchenKey()};s.jobs.push(job);ceLog(saved.name+' 자동조리를 예약했습니다.');ceJobs();return job;
}
function ceJobs(){
 const s=ceState();for(const job of s.jobs){if(job.status==='완료'||job.key!==ceKitchenKey())continue;
 if(job.start===null){const allocated=[],map={};for(const role of job.recipe.tools){const tool=s.tools.find(t=>t.key===job.key&&t.type===role.type&&t.present!==false&&!t.job&&!t.output&&!t.parts.length&&!allocated.includes(t));if(!tool)break;allocated.push(tool);map[role.role]=tool.id;}if(allocated.length!==job.recipe.tools.length)continue;job.tools=map;allocated.forEach(t=>t.job=job.id);ceTool(map[job.recipe.final]).recipeHint=job.recipe.id;job.start=s.clock;job.status='조리 중';}
 while(job.cursor<job.recipe.ops.length&&job.recipe.ops[job.cursor].at<=s.clock-job.start){
  const e=job.recipe.ops[job.cursor],t=ceTool(job.tools[e.tool]);if(s.direct&&['act','transfer','add'].includes(e.op))break;
  try{
   if(e.op==='add'){const pool=job.reserved[e.ingredient],total=pool.reduce((n,p)=>n+p.grams,0),ratio=e.grams/Math.max(total,.001);if(ratio>1.00001)throw Error('예약 재료가 부족합니다.');if(CookingCore.mass(t)+e.grams>t.capacity)throw Error('용량이 부족합니다.');t.water+=pool.filter(p=>p.base==='cookingWater').reduce((n,p)=>n+p.grams*ratio,0);t.parts.push(...pool.filter(p=>p.base!=='cookingWater').map(p=>({...CookingCore.clone(p),grams:p.grams*ratio,value:p.value*ratio})));job.reserved[e.ingredient]=pool.map(p=>({...p,grams:p.grams*(1-ratio),value:p.value*(1-ratio)})).filter(p=>p.grams>.001);ceRecord(t,'add',{ingredient:e.ingredient,grams:e.grams});}
   else if(e.op==='water')ceWater(t.id,e.ml,true);
   else if(e.op==='heat')ceHeat(t.id,e.method,e.fire,true);
   else if(e.op==='stop')ceStop(t.id,true);
   else if(e.op==='act')ceAct(t.id,e.action,e.duration,true);
   else if(e.op==='transfer'){const from=ceTool(job.tools[e.from]),grams=e.all?CookingCore.mass(from):e.grams;if(CookingCore.mass(t)+grams>t.capacity)throw Error('옮길 기구의 용량이 부족합니다.');const origin=Math.min(from.batchStartIndex??s.history.length,t.batchStartIndex??s.history.length),m=CookingCore.split(from,grams);t.batchStartIndex=origin;t.parts.push(...m.parts);t.water+=m.water;t.steps.push(...from.steps);t.parents.push(from.id,...from.parents);ceRecord(t,'transfer',{from:from.id,grams});if(CookingCore.mass(from)<.001){from.batchStartIndex=null;from.steps=[];from.record=[];from.parents=[];}}
   job.cursor++;
  }catch(error){job.status='대기: '+error.message;break;}
 }
 if(job.cursor===job.recipe.ops.length&&s.clock-job.start>=job.recipe.duration&&!s.direct){const t=ceTool(job.tools[job.recipe.final]);for(const id of Object.values(job.tools))ceTool(id).job=null;try{ceFinish(t.id);job.status='완료';}catch(e){job.status='대기: '+e.message;}}
 }
}
function ceManual(id){const t=ceTool(id),job=ceState().jobs.find(j=>j.id===t.job);if(job){ceCancel(job.id);ceLog('자동조리를 수동으로 전환했습니다.');}}
function ceCancel(id){const s=ceState(),job=s.jobs.find(j=>j.id===id);if(!job)return;for(const parts of Object.values(job.reserved))for(const p of parts)if(p.grams>.001){const item=cePartial(p.base,p.grams,p.born);if(canAddGood(item))addGood(item);else{pendingLoot.push(item);lootOrigin='field';}}
 for(const t of s.tools)if(t.job===id)t.job=null;s.jobs=s.jobs.filter(j=>j!==job);ceLog('예약을 해제했습니다. 이미 조리 중인 내용물은 기구에 남습니다.');}
function ceAdvance(minutes,world=false){
 if(!Number.isFinite(minutes)||minutes<0||minutes>60*24*120*1000)throw Error('조리 시간을 확인하세요.');const s=ceState();let remaining=minutes;
 while(remaining>.000001){let step=Math.min(remaining,1);if(s.direct)step=Math.min(step,s.direct.remaining);for(const j of s.jobs)if(j.start!==null&&j.cursor<j.recipe.ops.length){const until=j.start+j.recipe.ops[j.cursor].at-s.clock;if(until>0)step=Math.min(step,until);}
 for(const t of s.tools)CookingCore.advanceTool(t,step,ceConfig().physics);s.clock+=step;remaining-=step;
 if(s.direct){s.direct.remaining-=step;if(s.direct.remaining<=.00001){CookingCore.action(s.tools.find(t=>t.id===s.direct.tool),s.direct.op);s.direct=null;}}
 if(ceAvailable())ceJobs();
 }
 if(world){s.worldCarry+=minutes;const n=Math.floor(s.worldCarry);s.worldCarry-=n;if(n){cookingAdvancing=true;try{spendMinutes(n);}finally{cookingAdvancing=false;}}}
}
function ceActive(){return !!player.cookingEngine&&(player.cookingEngine.tools.some(t=>t.heating)||player.cookingEngine.direct||player.cookingEngine.jobs.some(j=>j.status!=='완료')||!!chefSite()&&cookingRealtime);}
function ceTick(){cookingRealtime=!!player.cookingEngine?.serviceActive;const toggle=$('cooking-toggle');toggle.hidden=!hasRun||$('game-screen').hidden||!chefKitchen()||!!battle||player.dead;toggle.textContent='조리대'+(player.cookingEngine?' · 가열 '+ceState().tools.filter(t=>t.heating).length:'');const now=Date.now(),dt=Math.max(0,(now-cookingLastTime)/1000);cookingLastTime=now;if(!hasRun||player.dead||settingsOpen||$('game-screen').hidden||!ceActive())return;ceAdvance(dt,true);const site=chefSite();if(site&&cookingRealtime){site.engineArrival??=ceState().clock;if(ceState().clock-site.engineArrival>=30){site.engineArrival=ceState().clock;site.lastEvent=-1;chefCustomerEvent();}}
 if(cookingPanelOpen)renderCookingDock(false);if(site&&Math.floor(ceState().clock)%10===0&&now-(site.lastRealtimeRender||0)>1000){site.lastRealtimeRender=now;render();}else if(Math.floor(ceState().clock)%5===0)renderCharacter();}
setInterval(ceTick,250);
function ceBuyFacility(id){const site=chefSite(),cfg=ceConfig().facilities[id];if(!site||!cfg||player.gold<cfg.price)return;player.gold-=cfg.price;site.facilities||={burner:2,workbench:2};site.facilities[id]=(site.facilities[id]||0)+cfg.slots;render();}
function validateCookingState(owner){
 const s=owner.cookingEngine;if(!s)return;
 const finite=n=>Number.isFinite(n)&&n>=0;
 if(s.version!==1||!finite(s.clock)||!Number.isSafeInteger(s.serial)||s.serial<0||!Array.isArray(s.tools)||!Array.isArray(s.saved)||!Array.isArray(s.jobs)||!s.foods||!Array.isArray(s.history)||!finite(s.worldCarry))throw Error('조리 저장 형식 오류');
 const part=p=>p&&typeof p.base==='string'&&GOODS[p.base]&&['grams','value','progress','char','brown','moisture','risk'].every(k=>finite(p[k]))&&p.grams>0&&typeof p.name==='string'&&Array.isArray(p.tags)&&p.tags.every(t=>typeof t==='string')&&Array.isArray(p.steps)&&Array.isArray(p.methods);
 if(!Array.isArray(s.log)||!s.discoveries||s.worldCarry>=1.00001||s.serviceActive!==undefined&&typeof s.serviceActive!=='boolean')throw Error('조리 시간 저장 오류');
 if(s.direct&&(!CookingCore.direct.has(s.direct.op)||!finite(s.direct.remaining)||!s.tools.some(t=>t.id===s.direct.tool)))throw Error('조리 행동 저장 오류');
 for(const r of [...s.saved,...s.jobs.map(j=>j.recipe)]){if(!r||!Array.isArray(r.tools)||!r.tools.every(t=>ceConfig().tools[t.type])||!Array.isArray(r.ops)||!finite(r.duration)||r.ops.some(e=>!finite(e.at)||!['add','water','heat','stop','act','transfer'].includes(e.op)))throw Error('조리법 저장 오류');}
 for(const j of s.jobs)for(const parts of Object.values(j.reserved||{}))if(!Array.isArray(parts)||!parts.every(part))throw Error('예약 재료 저장 오류');
 for(const g of Object.values(s.foods)){
  for(const[k,n]of Object.entries(g.effects?.restore||{}))if(!['hp','sp','mp'].includes(k)||!finite(n)||n>1000000)throw Error('음식 회복량 오류');
  if(g.effects?.addStates?.some(id=>!CONTENT_DATA.tables.worldStatuses[id]))throw Error('음식 상태이상 오류');
  if(g.portionBorn!==undefined&&(!Number.isFinite(g.portionBorn)||Math.abs(g.portionBorn)>1e12))throw Error('식품 신선도 기록 오류');
  if(g.cookedComposition&&!g.cookedComposition.every(part))throw Error('음식 구성 저장 오류');
 }
 for(const t of s.tools){if(t.output?.freshnessMark!==undefined&&(!Number.isFinite(t.output.freshnessMark)||Math.abs(t.output.freshnessMark)>1e12))throw Error('완성 음식 신선도 기록 오류');if(!ceConfig().tools[t.type]||!finite(t.capacity)||!Array.isArray(t.parts)||!finite(t.water)||!finite(t.elapsed)||!['low','medium','high'].includes(t.fire))throw Error('조리 기구 저장 오류');for(const p of t.parts)if(!part(p))throw Error('조리 재료 저장 오류');if(CookingCore.mass(t)>t.capacity+.01)throw Error('조리 용량 오류');}
 for(const[id,g]of Object.entries(s.foods))if(!/^(?:cooked_|cookingPart_|creation_)/.test(id)||g.kind!=='item'||typeof g.name!=='string'||!finite(g.price)||!g.effects||Object.keys(g.effects).some(k=>!['restore','addStates'].includes(k)))throw Error('완성 음식 저장 오류');
 for(const j of s.jobs)if(!j.recipe||!Array.isArray(j.recipe.ops)||!j.reserved||!Number.isInteger(j.cursor)||j.cursor<0)throw Error('자동조리 저장 오류');
}


function ceIngredientCount(id){return genuineCount(id)+(chefSite()?.pantry[id]||0);}

// Preserve paid equipment and in-progress food when loading the earlier kitchen layout.
function ceMigrateRecipeNames(s){
 const aliases=ceConfig().nameAliases||{},has=(name)=>Object.prototype.hasOwnProperty.call(aliases,name),oldNames=Object.keys(aliases).sort((a,b)=>b.length-a.length);
 const baseName=(name)=>{
  if(has(name))return aliases[name];
  for(const old of oldNames){const suffix=' '+old+' 변형';if(name.endsWith(suffix))return name.slice(0,-suffix.length)+' '+aliases[old]+' 변형';}
  return name;
 };
 const rename=(name)=>{
  if(typeof name!=='string')return name;
  const portion=name.match(/^(.*)( · \d+(?:\.\d+)?g)$/);
  return portion?baseName(portion[1])+portion[2]:baseName(name);
 };
 for(const entry of [...Object.values(s.foods||{}),...(s.saved||[]),...(s.jobs||[]).map(j=>j.recipe),...Object.values(s.discoveries||{})])if(entry){
  entry.name=rename(entry.name);
  if(entry.arrangedCollection===500&&typeof entry.description==='string')entry.description=entry.description.replace(/^원형 요리:.*\n?/gm,'');
 }
}
function migrateCookingState(owner){
 foodMigrate(owner);
 if(owner.cookingEngine)ceMigrateRecipeNames(owner.cookingEngine);
 for(const id of Object.keys(owner.plantJournal||{})){const base=owner.cookingEngine?.foods?.[id]?.portionBase;if(base&&GOODS[base]?.plant){owner.plantJournal[base]||=owner.plantJournal[id];delete owner.plantJournal[id];}}
 const kitchens=[...Object.values(owner.chef?.sites||{}),owner.chef?.employment?.kitchen,owner.chef?.rented].filter(Boolean);
 for(const kitchen of kitchens){
  const f=kitchen.facilities;if(!f)continue;
  for(const [old,type]of [['smokeRoom','smoker'],['dryingRoom','dryingRack']])if(f[old]>0){
   if(!kitchen.tools.some(t=>ceType(t.type)===type)){
    const tool=makeChefTool(type,GOODS['kitchen_'+type].toolMaterials[0]);
    if(kitchen.kind!=='stall'||kitchen.tools.length<5)kitchen.tools.push(tool);
    else owner.inventory[tool.id]=(owner.inventory[tool.id]||0)+1;
   }
   delete f[old];
  }
 }
 const s=owner.cookingEngine;if(!s||s.revision>=2)return;
 for(const id of Object.keys(owner.roadside?.foodAges||{}))if(id.startsWith('cookingPart_')&&s.foods?.[id]&&!perishableFood(id))delete owner.roadside.foodAges[id];
 if(s.direct?.op==='clean')s.direct=null;
 const strip=ops=>(ops||[]).filter(e=>!(e.op==='act'&&e.action==='clean'));
 for(const t of s.tools||[]){
  delete t.dirt;delete t.contamination;t.steps=(t.steps||[]).filter(op=>op!=='clean');
  if(t.method==='smoke'){t.type='smoker';t.name=ceConfig().tools.smoker.name;t.facility=null;}
  if(t.type==='dryingRack')t.facility=null;
  t.record=strip(t.record);if(t.lastScript)t.lastScript=strip(t.lastScript);
 }
 for(const recipe of [...(s.saved||[]),...(s.jobs||[]).map(j=>j.recipe)])if(recipe){
  // Keep cursor indices intact for active jobs. Old washing steps become ingredient washing.
  for(const op of recipe.ops||[])if(op.op==='act'&&op.action==='clean'){op.op='stop';delete op.action;}
  for(const role of recipe.tools||[])if((recipe.ops||[]).some(op=>op.tool===role.role&&op.method==='smoke'))role.type='smoker';
 }
 s.revision=2;
}

// Book recipes may specify an actual timed, multi-tool process instead of the generic plan.
function ceResolveRecipePlan(recipe){
 const plan=CookingCore.clone(recipe.plan),stock=[...new Set([...Object.keys(player.inventory),...Object.keys(chefSite()?.pantry||{})])],remaining={};
 for(const id of stock)remaining[id]=ceIngredientCount(id)*ceMass(id);
 for(const e of plan.ops)if(e.op==='add'){const required=e.ingredient,options=stock.filter(id=>meatIngredientMatches(required,id)).sort((a,b)=>(a===required?-1:b===required?1:0));let left=e.grams;const additions=[];
  for(const id of options){const grams=Math.min(left,remaining[id]||0);if(grams>0){additions.push({...e,ingredient:id,grams});remaining[id]-=grams;left-=grams;}if(left<.000001)break;}
  if(left>.000001)throw Error((GOODS[required]?.name||required)+'이 부족합니다.');e.resolved=additions;
 }
 plan.ops=plan.ops.flatMap(e=>e.op==='add'?e.resolved:[e]);return {...plan,id:recipe.id,name:recipe.name};
}

function ceAvailableIngredientGrams(required){return [...new Set([...Object.keys(player.inventory),...Object.keys(chefSite()?.pantry||{})])].filter(id=>meatIngredientMatches(required,id)).reduce((n,id)=>n+ceIngredientCount(id)*ceMass(id),0);}
