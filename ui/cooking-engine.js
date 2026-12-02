"use strict";
let ceSelectedIngredient='',ceSelectedRecipe='',ceMessage='',ceMessageError=false;
const ceMethodChoices={};
function ceAttempt(action){try{ceMessage=action()||'';ceMessageError=false;}catch(e){ceMessage=e.message;ceMessageError=true;}render();renderCookingDock();}
function ceNumber(label,value,min=1,max=100000){const wrap=document.createElement('label'),input=document.createElement('input');input.type='number';input.min=min;input.max=max;input.step=1;input.value=value;input.setAttribute('aria-label',label);wrap.append(document.createTextNode(label+' '),input);return {wrap,get:()=>Number(input.value)};}
function openCookingEngine(){if(!ceAvailable())return notify('지금 조리대를 사용할 수 없습니다.');cookingPanelOpen=true;ceSyncTools();renderCookingDock();}
function renderCookingLauncher(root){root.append(button('자유 조리대 열기',openCookingEngine,!ceAvailable()));const progress=levelProgress(chefState().xp);root.append(paragraph('요리 '+progress.level+"레벨 / "+CookingCore.rank(progress.level)+"급 요리사 / "+progress.current+'/'+progress.next+' 경험치'));}
function ceToolCard(t){
 const article=document.createElement('article');article.className='cooking-tool-card';article.dataset.tool=t.id;
 const status=document.createElement('span');status.className='cooking-timer';status.dataset.timer=t.id;status.textContent=Math.floor(t.elapsed)+'분';
 article.append(paragraph(t.name+" / "+Math.round(CookingCore.mass(t))+'/'+t.capacity+"g / mL"),status,paragraph((t.heating?CookingCore.methods[t.method]+(['ferment','pickle','dry','age'].includes(t.method)?' 진행 중':" / "+{low:'약불',medium:'중불',high:'강불'}[t.fire]):'대기')+(t.job?" / 자동조리":'')));
 for(const [partIndex,p] of t.parts.entries()){const row=paragraph(p.name+' '+Math.round(p.grams)+'g');row.title=(t.method?CookingCore.describe(p,chefLevel()):'가열 전 재료입니다.')+" / 수분 "+Math.round(p.moisture*100)+'%';row.dataset.cookingPart=t.id+':'+partIndex;row.tabIndex=0;article.append(row);}
 if(t.water)article.append(paragraph('물 '+Math.round(t.water)+'mL'));
 if(t.heating)article.append(button(['ferment','pickle','dry','age'].includes(t.method)?'작업 중지':'불 끄기',()=>ceAttempt(()=>ceStop(t.id))));
 if(t.job)article.append(button('직접 조작하기',()=>ceAttempt(()=>ceManual(t.id))));
 if(t.output){
  const target=ceCollectionTarget(t.output.id);article.append(paragraph(GOODS[t.output.id].name+" / "+t.output.count+'인분'));
  const info=paragraph(target==='pantry'?'가방이 가득하여 식당 보관함에 넣습니다.':target==='bag'?'가방으로 꺼냅니다.':'가방과 보관함에 빈 공간이 필요합니다. 음식은 기구에 보관됩니다.');info.className='cooking-message';article.append(info);
  article.append(button('1인분 꺼내기',()=>ceAttempt(()=>ceCollect(t.id))));
  if(cePantrySpace()>0&&target==='bag')article.append(button('보관함에 1인분 넣기',()=>ceAttempt(()=>ceCollect(t.id,'pantry'))));
  article.append(button('방금 조리법 저장',()=>ceAttempt(()=>ceSaveRecipe(t.id))));return article;
 }
 if(t.lastScript?.length)article.append(button('이전 완성 조리법 저장',()=>ceAttempt(()=>ceSaveRecipe(t.id))));
 const ingredients=chefIngredients().concat(Object.keys(chefSite()?.pantry||{}),Object.keys(player.inventory).filter(id=>GOODS[id]?.cookedComposition||GOODS[id]?.portionBase||GOODS[id]?.donor)).filter((id,i,a)=>a.indexOf(id)===i&&ceIngredientCount(id)>0);
 if(ingredients.length){let chosen=ingredients.includes(ceSelectedIngredient)?ceSelectedIngredient:ingredients[0];const amount=ceNumber('넣을 분량(g)',Math.min(100,ceMass(chosen)));
 article.append(fieldSelect('재료',chosen,ingredients.map(id=>[id,GOODS[id].name+" / "+Math.round(ceIngredientCount(id)*ceMass(id))+'g']),id=>{chosen=id;ceSelectedIngredient=id;}),amount.wrap,button('재료 넣기',()=>ceAttempt(()=>ceAdd(t.id,chosen,amount.get())),!!t.job));}
 const water=ceNumber('물(mL)',100);article.append(water.wrap,button('물 넣기',()=>ceAttempt(()=>ceWater(t.id,water.get())),!!t.job));
 const cfg=ceConfig().tools[t.type],methods=cfg.methods;
 let method=methods.includes(ceMethodChoices[t.id])?ceMethodChoices[t.id]:methods.includes(t.method)?t.method:methods[0],fire=t.fire;
 const fireControl=fieldSelect('불 세기',fire,[['low','약불'],['medium','중불'],['high','강불']],id=>fire=id);
 fireControl.hidden=CookingCore.direct.has(method)||['ferment','pickle','dry','age'].includes(method);
 const execute=button('조리 실행',()=>ceAttempt(()=>CookingCore.direct.has(method)?ceAct(t.id,method):ceHeat(t.id,method,fire)),!!t.job);
 article.append(fieldSelect('조리 방법',method,methods.map(op=>[op,CookingCore.methods[op]]),id=>{method=id;ceMethodChoices[t.id]=id;fireControl.hidden=CookingCore.direct.has(id)||['ferment','pickle','dry','age'].includes(id);}),fireControl,execute);

 const others=ceState().tools.filter(o=>o.key===t.key&&o!==t&&!o.output&&!o.job);if(others.length&&CookingCore.mass(t)>0){let dest=others[0].id;const grams=ceNumber("옮길 분량(g / mL)",Math.round(CookingCore.mass(t)));
 article.append(fieldSelect('옮길 기구',dest,others.map(o=>[o.id,o.name+' #'+o.id]),id=>dest=id),grams.wrap,button('내용물 옮기기',()=>ceAttempt(()=>ceTransfer(t.id,dest,grams.get())),!!t.job));}
 article.append(button('가공 재료로 꺼내기',()=>ceAttempt(()=>ceFinish(t.id,true)),!!t.job||!t.parts.length));
 article.append(button("요리 완성 / 판정",()=>ceAttempt(()=>ceFinish(t.id)),!!t.job||!t.parts.length),button('내용물 버리기',()=>ceAttempt(()=>ceDiscard(t.id)),!!t.job||!t.parts.length));return article;
}
let cookingDockSignature='';
function renderCookingDock(force=true){
 let dock=document.getElementById('cooking-dock');if(!dock)return;
 const modal=document.querySelector?.('dialog[open]');if(modal&&dock.parentElement!==modal)modal.append(dock);else if(!modal&&dock.parentElement&&dock.parentElement!==document.body)document.body.append(dock);dock.hidden=!cookingPanelOpen||!hasRun||$('game-screen').hidden;if(dock.hidden)return;
 const signature=JSON.stringify([ceState().tools.map(t=>[t.id,t.parts.length,t.steps.length,t.heating,t.fire,t.method,t.output,t.job]),ceState().direct?.op,ceState().jobs.map(j=>[j.id,j.status]),player.inventory,ceKitchenKey()]);
 if(!force&&signature===cookingDockSignature){for(const el of document.querySelectorAll('[data-timer]')){const t=ceState().tools.find(t=>t.id===el.dataset.timer);if(t)el.textContent=Math.floor(t.elapsed)+"분 / 물 "+Math.round(t.water)+'mL';}for(const el of document.querySelectorAll('[data-cooking-part]')){const [id,i]=el.dataset.cookingPart.split(':');const t=ceState().tools.find(t=>t.id===id);if(t?.parts[i])el.title=CookingCore.describe(t.parts[i],chefLevel());}return;}
 // Updating timers must not recreate input controls while the player is entering quantities.
 if(dock.contains?.(document.activeElement)&&['INPUT','SELECT'].includes(document.activeElement?.tagName))return;
 cookingDockSignature=signature;
 dock.replaceChildren();const head=document.createElement('header');head.append(paragraph("조리대 / "+chefLevel()+"레벨 / "+CookingCore.rank(chefLevel())+'급'),button('접기',()=>{cookingPanelOpen=false;dock.hidden=true;}));dock.append(head);
 if(ceMessage){const message=paragraph(ceMessage);message.className='cooking-message'+(ceMessageError?' error':'');message.setAttribute('role',ceMessageError?'alert':'status');dock.append(message);}
 const s=ceState();dock.append(paragraph('조리 경과 '+Math.floor(s.clock)+'분'+(s.direct?" / "+CookingCore.methods[s.direct.op]+' '+Math.ceil(s.direct.remaining)+'분 남음':'')));
 const facilities=ceFacilities();dock.append(paragraph("사용 설비 / "+Object.entries(facilities).map(([id,n])=>ceConfig().facilities[id]?.name+' '+n).join(', ')));
 if(ceAvailable())ceSyncTools();const tools=s.tools.filter(t=>t.key===ceKitchenKey()||t.heating||t.parts.length||t.output);
 if(!tools.length)dock.append(paragraph('기구를 소지하거나 식당에서 주방을 빌리세요.'));
 const grid=document.createElement('div');grid.className='cooking-tools-grid';for(const t of tools)grid.append(ceToolCard(t));dock.append(grid);
 const auto=document.createElement('details');auto.append(document.createElement('summary'));auto.children[0].textContent="간편요리 / 저장 조리법";
 const recipes=[...s.saved.map(r=>[r.id,r.name+" / v"+(r.version||1)]),...chefRecipes().map(([id,v])=>[id,v.name+" / 요리책"])];if(recipes.length){let chosen=recipes.some(r=>r[0]===ceSelectedRecipe)?ceSelectedRecipe:recipes[0][0];const preview=document.createElement('details');const title=document.createElement('summary');title.textContent='선택한 조리법 보기';const body=document.createElement('div');body.className='cooking-recipe-preview';preview.append(title,body);const update=()=>{body.replaceChildren();const recipe=ceRecipes().find(r=>r.id===chosen),saved=s.saved.find(r=>r.id===chosen);if(recipe){const item=GOODS[chosen];body.append(paragraph(item.description));for(const[id,grams]of Object.entries(recipe.ingredients))body.append(paragraph(GOODS[id].name+" / 필요 "+Math.round(grams)+"g / 보유 "+Math.round(ceAvailableIngredientGrams(id))+'g'));const types=recipe.plan?.tools.map(t=>t.type)||item.cookingTools;body.append(paragraph("준비 기구 / "+types.map(type=>ceConfig().tools[ceType(type)]?.name||type).join(', ')));}else if(saved)body.append(paragraph(saved.name+" / 저장한 "+saved.tools.length+'개 기구의 공정'));};auto.append(fieldSelect('자동조리',chosen,recipes,id=>{chosen=id;ceSelectedRecipe=id;update();}),button('자동조리 예약',()=>ceAttempt(()=>ceStartAuto(chosen))),preview);update();}
 for(const j of s.jobs.filter(j=>j.status!=='완료'))auto.append(paragraph(j.recipe.name+" / "+j.status),button("예약 취소 / 수동 전환",()=>ceAttempt(()=>ceCancel(j.id))));
 dock.append(auto);const history=document.createElement('details');history.append(document.createElement('summary'));history.children[0].textContent="조리 결과 / 발견 기록";for(const line of s.log.slice(-15))history.append(paragraph(line));dock.append(history);
}
function renderCookingFacilities(root){const site=chefSite();if(!site)return;root.append(paragraph('설비 확장'));for(const[id,f]of Object.entries(ceConfig().facilities))if(f.price)root.append(button(f.name+" 추가 / "+f.price+'동화',()=>ceBuyFacility(id),player.gold<f.price));}

$('cooking-toggle').addEventListener('click',()=>{if(player.cookingEngine){cookingPanelOpen=!cookingPanelOpen;renderCookingDock();}else openCookingEngine();});
