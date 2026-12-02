'use strict';
// The standalone editor writes the same full content document that the game reads.
var CookingEditorModel=(()=>{
 const Core=typeof CookingCore!=='undefined'?CookingCore:require('../shared/cooking-core.js');
 const Items=typeof ItemSpecRules!=='undefined'?ItemSpecRules:require('../shared/item-spec.js');
 const Editor=typeof EditorCore!=='undefined'?EditorCore:require('../editor/model.js');
 const clone=Core.clone;
 function config(data){return data.settings.cookingEngine;}
 function good(data,id){return data.tables.goods[id]||Items.meatItem(data,id);}
 function mass(data,id){const g=good(data,id);return config(data).ingredients?.[id]?.grams||g?.portionGrams||g?.cookedGrams||(g?.meatBase||g?.meatSpecies?1000:/소금|향신|박하|비단초/.test(g?.name)?20:/쌀|밀|귀리|보리|호밀|콩/.test(g?.name)?500:/소금|가루|향신|설탕|허브|잎/.test(g?.name)?100:300);}
 function recipe(data,id){const g=good(data,id);const types=(g.cookingTools||['pot']).map(t=>config(data).toolAliases[t]||t);let family=types.includes('bakingMold')?'bake':types.includes('steamer')?'steam':types.includes('skewer')?'grill':types.includes('fermenter')?'ferment':types.includes('dryingRack')?'dry':types.includes('pan')?'fry':types.includes('grill')?'grill':types.includes('smoker')?'smoke':types.includes('bowl')?'mix':'boil';if(/훈제/.test(g.name+' '+id))family='smoke';return {id,name:g.name,grade:g.grade,foodProfession:g.foodProfession,abv:g.abv,family,steps:family==='bake'?['mix','form']:[],ingredients:Object.fromEntries(Object.entries(g.cookingIngredients||{}).map(([key,n])=>[key,n*mass(data,key)])),...clone(config(data).recipes?.[id]||{}),id,name:g.name,grade:g.grade};}
 function ingredients(data){return [...new Set([...Object.entries(data.tables.goods).filter(([,g])=>g.category==='식재료'||g.plant?.edible||g.foodTags?.length||g.category==='음식').map(([id])=>id),...Object.values(data.tables.goods).flatMap(g=>Object.keys(g.cookingIngredients||{})),...Object.keys(data.settings.meat?.species||{}).map(id=>'meat|'+id),...Object.keys(config(data).ingredients||{})])].filter(id=>good(data,id));}
 function setRecipe(data,id,value){const prior=recipe(data,id);if(value.plan&&JSON.stringify(value.plan)===JSON.stringify(prior.plan)&&JSON.stringify([prior.family,prior.tool,prior.steps,prior.ingredients])!==JSON.stringify([value.family,value.tool,value.steps,value.ingredients]))delete value.plan;const g=data.tables.goods[id];g.name=value.name;g.grade=value.grade;if(value.foodProfession)g.foodProfession=value.foodProfession;else delete g.foodProfession;if(value.abv!==undefined)g.abv=value.abv;else delete g.abv;g.cookingTools=value.plan?[...new Set(value.plan.tools.map(t=>t.type))]:[value.tool||Object.keys(config(data).tools).find(t=>config(data).tools[t].methods.includes(value.family))];g.cookingIngredients=Object.fromEntries(Object.entries(value.ingredients).map(([key,grams])=>[key,grams/mass(data,key)]));config(data).recipes||={};const {name,grade,id:unused,...rules}=value;config(data).recipes[id]=clone({...rules,tool:value.tool||g.cookingTools[0]});}
 function addRecipe(data,name='새 요리'){let n=1;while(data.tables.goods['custom_dish_'+n])n++;const id='custom_dish_'+n;data.tables.goods[id]={name,kind:'item',category:'음식',grade:5,price:10,stackable:true,perishable:true,cookingRegion:'west',cookingTools:['pot'],cookingIngredients:{plant_ferryRice:1},effects:{restore:{hp:10,sp:6}},description:'직접 만든 조리법입니다.'};return id;}
 function validate(data){
  const errors=[];let c;try{c=config(data);}catch(e){return ['게임 데이터 형식이 아닙니다.'];}
  if(!c?.tools||!c.facilities||!data.tables?.goods)return ['조리 엔진 데이터가 없습니다.'];
  const positive=n=>Number.isFinite(n)&&n>0,number=n=>Number.isFinite(n)&&n>=0;
  for(const [id,t]of Object.entries(c.tools)){
   if(!t.name||!positive(t.capacity)||!Array.isArray(t.methods)||!t.methods.length||t.methods.some(m=>!Core.methods[m]))errors.push('기구 '+id+': 이름·용량·조리 방법을 확인하세요.');
   if((t.facilities||[]).some(f=>!c.facilities[f]))errors.push('기구 '+id+': 없는 설비를 참조합니다.');
   const g=good(data,'kitchen_'+id);if(!g||!number(g.price)||!g.toolMaterials?.length||g.toolMaterials.some(m=>!data.settings.chef.materials[m]))errors.push('기구 '+id+': 물품 가격·소재를 확인하세요.');
  }
  for(const [id,f]of Object.entries(c.facilities))if(!f.name||!number(f.price)||!Number.isInteger(f.slots)||f.slots<1)errors.push('설비 '+id+': 가격·작업 수를 확인하세요.');
  for(const [id,p]of Object.entries(c.ingredients||{})){
   if(!good(data,id)||p.grams!==undefined&&!positive(p.grams)||p.quality!==undefined&&!positive(p.quality)||p.risk!==undefined&&!number(p.risk)||p.unitPrice!==undefined&&!number(p.unitPrice))errors.push('재료 '+id+': 물품·무게·품질·위험도를 확인하세요.');
   if(p.tags!==undefined&&(!Array.isArray(p.tags)||p.tags.some(t=>typeof t!=='string')))errors.push('재료 '+id+': 태그는 문자열 목록이어야 합니다.');
   for(const [m,n]of Object.entries(p.cookTimes||{}))if(!Core.methods[m]||Core.direct.has(m)||!positive(n))errors.push('재료 '+id+': 익힘 시간을 확인하세요.');
  }
  for(const [id,g]of Object.entries(data.tables.goods).filter(([,g])=>g.cookingIngredients)){
   const r=recipe(data,id);if(!g.name||!Number.isInteger(g.grade)||g.grade<1||g.grade>5||!Core.methods[r.family]||!Array.isArray(r.steps)||r.steps.some(s=>!Core.direct.has(s)))errors.push('조리법 '+id+': 이름·등급·공정을 확인하세요.');
   if(!Object.keys(r.ingredients).length||Object.entries(r.ingredients).some(([key,n])=>!good(data,key)||!positive(n)))errors.push('조리법 '+id+': 재료와 g 분량을 확인하세요.');
   if(r.tool&&!c.tools[r.tool]?.methods.includes(r.family))errors.push('조리법 '+id+': 기구가 해당 조리 방법을 지원하지 않습니다.');
   if(r.priceFactor!==undefined&&!positive(r.priceFactor)||r.recoveryFactor!==undefined&&!number(r.recoveryFactor))errors.push('조리법 '+id+': 가격·회복 배율을 확인하세요.');
   if(r.foodProfession!==undefined&&!['cook','baker','pastryChef','brewer','preserver'].includes(r.foodProfession))errors.push('조리법 '+id+': 생산 분야를 확인하세요.');
   if(r.abv!==undefined&&(!number(r.abv)||r.abv>100))errors.push('조리법 '+id+': 술 도수는 0~100입니다.');
   if(r.plan)errors.push(...validatePlan(data,id,r));
  }
  const p=c.physics||{};for(const [k,n]of Object.entries(p.fire||{}))if(!['low','medium','high'].includes(k)||!positive(n))errors.push('불 세기 '+k+': 양수를 입력하세요.');
  for(const k of ['evaporation','reductionEvaporation'])if(p[k]!==undefined&&!number(p[k]))errors.push(k+': 0 이상이어야 합니다.');
  for(const [k,n]of Object.entries(p.directMinutes||{}))if(!Core.direct.has(k)||!positive(n))errors.push('직접 공정 '+k+': 시간을 확인하세요.');
  return errors;
 }
 function validatePlan(data,id,r){
  const p=r.plan,c=config(data),errors=[],fail=message=>errors.push('조리법 '+id+': '+message),number=n=>Number.isFinite(n)&&n>=0;
  if(!p||!Array.isArray(p.tools)||!Array.isArray(p.ops)||!number(p.duration)){fail('상세 자동 공정 형식을 확인하세요.');return errors;}
  const roles={};for(const t of p.tools){if(typeof t.role!=='string'||roles[t.role]||!c.tools[t.type])fail('공정 기구를 확인하세요.');else roles[t.role]=t.type;}
  if(!roles[p.final])fail('마지막 기구를 확인하세요.');let at=-1;const used={};
  for(const e of p.ops){if(!e||!number(e.at)||e.at<at||e.at>p.duration||!roles[e.tool]||!['add','water','heat','stop','act','transfer'].includes(e.op)){fail('공정의 시각·행동·기구를 확인하세요.');continue;}at=e.at;
   if(e.op==='add'){if(!good(data,e.ingredient)||!number(e.grams)||e.grams<=0)fail('투입 재료와 분량을 확인하세요.');used[e.ingredient]=(used[e.ingredient]||0)+e.grams;}
   if(e.op==='water'&&(!number(e.ml)||e.ml<=0))fail('물의 분량을 확인하세요.');
   if(e.op==='heat'&&(!c.tools[roles[e.tool]].methods.includes(e.method)||Core.direct.has(e.method)||!['low','medium','high'].includes(e.fire)))fail('가열 방법과 불 세기를 확인하세요.');
   if(e.op==='act'&&(!Core.direct.has(e.action)||!c.tools[roles[e.tool]].methods.includes(e.action)||!number(e.duration)||e.duration<=0))fail('직접 공정과 시간을 확인하세요.');
   if(e.op==='transfer'&&(!roles[e.from]||e.from===e.tool||!number(e.grams)||e.grams<=0))fail('옮길 기구와 분량을 확인하세요.');
  }
  for(const key of new Set([...Object.keys(used),...Object.keys(r.ingredients)]))if(Math.abs((used[key]||0)-(r.ingredients[key]||0))>.0001)fail('상세 공정의 '+(good(data,key)?.name||key)+' 총분량이 조리법과 다릅니다.');
  return [...new Set(errors)];
 }
 function parse(text){const d=Editor.parse(text);const errors=validate(d);if(errors.length)throw Error(errors.join('\n'));return d;}
 function js(data){return '"use strict";\nconst CONTENT_DATA = '+JSON.stringify(data,null,2)+';\n';}
 return {clone,config,good,mass,recipe,ingredients,setRecipe,addRecipe,validate,validatePlan,parse,js};
})();
if(typeof module!=='undefined')module.exports=CookingEditorModel;
