"use strict";
// Deterministic simulation: virtual minutes, individual ingredients and explicit process history.
var CookingCore=(()=>{
 const methods={fry:'볶기',sear:'굽기',pancake:'부치기',shallowFry:'얕은 튀김',boil:'끓이기',simmer:'조리기',reduce:'졸이기',deepFry:'튀기기',steam:'찌기',grill:'직화구이',roast:'통구이',bake:'빵 굽기',smoke:'훈연',ferment:'발효',pickle:'절임',dry:'건조',age:'숙성',wash:'재료 씻기',slice:'썰기',mince:'다지기',grate:'채썰기',crush:'빻기',grind:'분쇄하기',mill:'곱게 갈기',press:'압착',strain:'거르기',mix:'섞기',knead:'반죽하기',form:'성형',drain:'물기 빼기'};
 const direct=new Set(['wash','slice','mince','grate','crush','grind','mill','press','strain','mix','knead','form','drain']);
 const wet=new Set(['boil','simmer','reduce','steam']);
 const rank=l=>l<=10?5:l<=30?4:l<=50?3:l<=100?2:1;
 const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
 const clone=x=>JSON.parse(JSON.stringify(x));
 function create(){return {version:1,clock:0,serial:0,tools:[],foods:{},saved:[],discoveries:{},jobs:[],direct:null,history:[],log:[],worldCarry:0};}
 function mass(tool){return tool.parts.reduce((n,p)=>n+p.grams,0)+tool.water;}
 function state(part){return part.char>=1?'탐':part.progress<.2?'안 익음':part.progress<.8?'설익음':part.progress<=1.25?'딱 맞음':'너무 익음';}
 function target(p,method){if(Number.isFinite(p.cookTimes?.[method])&&p.cookTimes[method]>0)return p.cookTimes[method];if(method==='bake'&&p.steps?.some(s=>['knead','form'].includes(s)))return 45;let t=p.tags.includes('meat')?20:p.tags.includes('fish')?12:p.tags.includes('grain')?25:p.tags.includes('spice')?3:8;if(['bake','smoke','dry','roast'].includes(method))t*=1.8;if(method==='ferment'||method==='age')t=1440;if(method==='pickle')t=720;return t;}
 function describe(part,level){const stage=state(part),r=rank(level);const lines={
  '안 익음':['중심부의 조리 반응이 시작되지 않았습니다.','내부 조직이 아직 익지 않았습니다.','속까지 익지 않았습니다.','아직 날것의 기운이 남아 있습니다.','막 조리를 시작한 것 같습니다.'],
  '설익음':['목표 익힘에 가까워졌지만 아직 부족합니다.','목표 익힘에 거의 도달했습니다.','중심부가 덜 익었습니다.','겉은 익었지만 속은 부족합니다.','조금 익은 것 같습니다.'],
  '딱 맞음':['수분과 조직의 균형이 적절합니다.','고르게 익었습니다.','속과 겉이 적절히 익었습니다.','제법 알맞게 익었습니다.','먹을 만해 보입니다.'],
  '너무 익음':['최적 익힘 구간을 넘어섰습니다.','조직이 지나치게 변했습니다.','수분과 식감의 균형이 무너졌습니다.','오래 익혀 식감이 달라졌습니다.','오래 익힌 듯합니다.'],
  '탐':['탄화로 정상적인 복구가 어렵습니다.','맛과 향이 심하게 손상됐습니다.','표면이 탄화됐습니다.','탄 냄새가 납니다.','검게 변했습니다.']};return lines[stage][r-1];}
 function advanceTool(tool,minutes,rules={}){
  if(!tool.heating||!tool.parts.length||minutes<=0)return;
  const fire=(rules.fire||{low:.55,medium:1,high:1.65})[tool.fire]||1,load=1+Math.max(0,mass(tool)/tool.capacity-.55)*.5;
  const dose=minutes*fire*(tool.efficiency||1)/load;
  const actualMethod=tool.water>tool.parts.reduce((n,p)=>n+p.grams,0)*.35&&['fry','sear','simmer','reduce'].includes(tool.method)?'boil':tool.method;
  let wetMinutes=0;
  if(tool.water>0&&['boil','reduce','simmer','steam'].includes(actualMethod)){
   const rate=(tool.method==='reduce'?(rules.reductionEvaporation??16):(rules.evaporation??6))*fire;wetMinutes=Math.min(minutes,tool.water/rate);tool.water=Math.max(0,tool.water-minutes*rate);
  }
  for(const p of tool.parts){
   const domain=['ferment','pickle','dry','age'].includes(actualMethod)?actualMethod:'heat';if((p.progressDomain||'heat')!==domain)p.progress=0;p.progressDomain=domain;
   const step=dose/target(p,actualMethod);p.progress+=step;p.methods||=[];if(!p.methods.includes(actualMethod))p.methods.push(actualMethod);
   p.brown+=(wet.has(actualMethod)&&wetMinutes>=minutes?0:step*.18*fire);
   if(p.progress>1.6&&domain==='heat'){const dryFraction=wet.has(actualMethod)?Math.max(0,minutes-wetMinutes)/minutes:1;p.char=clamp(p.char+step*.28*dryFraction,0,2);}
   p.moisture=clamp(p.moisture-step*(wet.has(actualMethod)?.015:.12),0,1);
  }
  tool.elapsed+=minutes;
 }
 function split(tool,grams){const total=mass(tool);if(!(grams>0)||grams>total+.001)throw Error('옮길 양을 확인하세요.');const ratio=grams/total,out={parts:tool.parts.map(p=>({...clone(p),grams:p.grams*ratio,value:p.value*ratio})),water:tool.water*ratio};tool.parts=tool.parts.map(p=>({...p,grams:p.grams*(1-ratio),value:p.value*(1-ratio)})).filter(p=>p.grams>.00001);tool.water*=1-ratio;return out;}
 function action(tool,op){
  if(!direct.has(op))throw Error('지원하지 않는 조리 방법입니다.');if(!tool.parts.length)throw Error('재료를 먼저 넣으세요.');
  for(const p of tool.parts){p.steps||=[];p.steps.push(op);if(op==='press')p.moisture*=.65;if(op==='wash')p.risk=Math.max(p.intrinsicRisk||0,p.risk*.7);}
  if(op==='drain')tool.water=0;
  tool.steps.push(op);tool.lastAction=op;
 }
 function family(tool){if(['ferment','pickle','dry','age','smoke','bake','steam','roast','grill','deepFry','shallowFry','pancake'].includes(tool.method))return tool.method;if(tool.water>tool.parts.reduce((n,p)=>n+p.grams,0)*.4)return 'boil';return tool.method||tool.lastAction||(['press','strain','crush','grind','mill','knead','form','mince'].find(op=>tool.steps.includes(op)))||'mix';}
 function recognize(tool,recipes){
  let best=null;for(const recipe of recipes){
   const actual={};for(const p of tool.parts){const key=Object.hasOwn(recipe.ingredients,p.base)?p.base:p.group||p.base;actual[key]=(actual[key]||0)+p.grams;}
   let overlap=0,total=0;const expected=recipe.ingredients;const scale=tool.parts.reduce((n,p)=>n+p.grams,0)/Math.max(1,Object.values(expected).reduce((a,b)=>a+b,0));
   for(const k of new Set([...Object.keys(actual),...Object.keys(expected)])){const a=actual[k]||0,e=(expected[k]||0)*scale;overlap+=Math.min(a,e);total+=Math.max(a,e);}
   const similarity=overlap/Math.max(1,total),same=recipe.family===family(tool),steps=(recipe.steps||[]).every(s=>tool.steps.includes(s)||tool.parts.some(p=>p.steps?.includes(s)));
   const score=similarity*(same?1:.7)*(steps?1:.85);
   if(!best||score>best.score+1e-10||Math.abs(score-best.score)<1e-10&&(recipe.id===tool.recipeHint||best.recipe.id!==tool.recipeHint&&(recipe.steps||[]).length>(best.recipe.steps||[]).length))best={recipe,score,similarity,same,steps};
  }
  if(best?.same&&best.steps&&best.similarity>=.95)return {...best,kind:'정규'};
  if(best?.same&&best.similarity>=.6)return {...best,kind:'변형'};
  if(best?.similarity>=.7)return {...best,kind:'파생'};
  return {kind:'창작',score:0,recipe:null};
 }
 function evaluate(tool,recipes,level){
  if(!tool.parts.length)throw Error('재료를 먼저 넣으세요.');
  const match=recognize(tool,recipes),grams=tool.parts.reduce((n,p)=>n+p.grams,0),cooked=!!tool.method;
  const weighted=f=>tool.parts.reduce((n,p)=>n+f(p)*p.grams,0)/grams;
  const precision=weighted(p=>!cooked?Math.max(.05,1-Math.max(0,p.progress-1.25)*.3-p.char*.7):Math.max(.05,1-Math.abs(p.progress-1)*.55-p.char*.6));
  const source=weighted(p=>p.quality||1),order=tool.steps.includes('mix')||tool.steps.includes('knead')?1:.94;
  const salt=weighted(p=>p.base==='food_salt'||p.group==='food_salt'||p.tags.includes('salt')||p.name==='소금'?1:0),seasoningPenalty=Math.max(.15,1-Math.max(0,salt-.04)*5);
  const concentration=match.recipe?.liquidDish?1:Math.max(.1,Math.min(1,grams/Math.max(1,tool.water*.4)));
  const quality=clamp(concentration*seasoningPenalty*source*(.4+.6*precision)*order*(1+Math.log1p(level)/100),.05,2);
  const unsafe=tool.parts.some(p=>(p.risk||0)>.5&&p.progress<.8)||tool.parts.some(p=>(p.risk||0)>=2&&rank(level)>1);
  const value=tool.parts.reduce((n,p)=>n+p.value,0)*(1+.06*new Set(tool.steps).size+.12*(!!tool.method));
  const servings=Math.max(1,Math.floor((grams+tool.water)/300));
  const fairPrice=(value*quality+2)*1.25/servings;
  const price=Math.max(0,Math.round(fairPrice*2)/2);
  return {match,quality,unsafe,servings,grams:grams+tool.water,fairPrice,price,complexity:1+new Set([...tool.steps,...tool.parts.flatMap(p=>p.methods||[])]).size,states:tool.parts.map(p=>({name:p.name,state:cooked?state(p):null}))};
 }
 return {create,methods,direct,rank,mass,state,target,describe,advanceTool,split,action,family,recognize,evaluate,clone};
})();
if(typeof module!=='undefined'&&module.exports)module.exports=CookingCore;
