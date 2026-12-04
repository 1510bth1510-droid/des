'use strict';
// One production engine and one business ledger serve every food profession.
function foodRules(){return CONTENT_DATA.settings.foodLife;}
function foodCareer(id=player.job){return foodRules().careers[id];}
function foodWorker(id=player.job){return !!foodCareer(id);}
function foodLife(owner=player){const c=owner.chef||=newChefState();return c.foodLife||={version:1,xp:{},made:{},sales:0,nextOrder:1};}
function foodCareerLevel(id){return id==='cook'?chefLevel():levelForXP(foodLife().xp[id]||0);}
function foodClass(recipe,tool){
 if(recipe?.foodProfession&&foodCareer(recipe.foodProfession))return recipe.foodProfession;
 const text=(recipe?.name||'')+' '+(recipe?.cuisineCategory||'');
 if(/쿠키|케이크|타르트|마카롱|푸딩|브륄레|판나|에클레어|파운드|브라우니|젤리|마들렌|피낭시에|아마레티|디저트/.test(text))return 'pastryChef';
 if(/빵|바게트|브리오슈|치아바타|포카치아|베이글|프레첼|크루아상|토르티야|차파티|제빵/.test(text))return 'baker';
 if(recipe?.abv!==undefined||recipe?.foodProfession==='brewer')return 'brewer';
 if(recipe?.ingredientProduct)return 'preserver';
 return 'cook';
}
function foodCareerReady(id){const r=foodCareer(id);if(!r)return true;const f=foodLife();return !r.unlock||id==='restaurateur'?(!r.unlock||f.sales>=r.unlock):(f.made[id]||0)>=r.unlock;}
function foodCompletion(result,recipe,tool,intermediate){
 const field=foodClass(recipe,tool),active=foodCareer(),focus=active?.focus?.includes(field),factor=active?(focus?active.quality:active.otherQuality):1;
 if(!intermediate&&!recipe?.ingredientProduct){const proficiency=1+Math.log1p(foodCareerLevel(field))/200;result.quality=clamp(result.quality*factor*proficiency,.05,2);result.fairPrice*=factor*proficiency;result.price=Math.max(0,Math.round(result.price*factor*proficiency*2)/2);}
 return field;
}
function foodRecordCompletion(field,xp){if(!(xp>0))return;const f=foodLife();f.made[field]=(f.made[field]||0)+1;if(field!=='cook')f.xp[field]=Math.min(levelTotal(LEVEL_CAP),Math.max(0,f.xp[field]||0)+xp);lastJobProgress='';}
function foodMigrate(owner){if(!owner.chef)return;const f=foodLife(owner);delete f.portable;delete f.selection;delete f.craftOrders;delete f.toolSerial;delete owner.chef.portableWear;for(const k of [...Object.values(owner.chef.sites||{}),owner.chef.rented,owner.chef.employment?.kitchen].filter(Boolean))delete k.tools;}
function foodValidate(owner){
 if(!owner.chef?.foodLife)return;const f=owner.chef.foodLife,valid=n=>Number.isFinite(n)&&n>=0;
 if(f.version!==1||!valid(f.sales)||!f.xp||!f.made||!Number.isSafeInteger(f.nextOrder))throw Error('식품 생활 저장 형식 오류');
 for(const n of [...Object.values(f.xp),...Object.values(f.made)])if(!valid(n))throw Error('식품 직업 경험치 오류');
 for(const site of Object.values(owner.chef.sites||{}))if(site.business){const b=site.business;if(['revenue','outlay','costOfSales','overhead','sold'].some(k=>!valid(b[k]))||b.contracts.some(c=>!GOODS[c.item]||!Number.isInteger(c.quantity)||c.quantity<1||c.quantity>10000||!valid(c.due)||!valid(c.paid)||!valid(c.quality)||typeof c.accepted!=='boolean'))throw Error("식품 장부 / 의뢰 저장 오류");}
}
function foodBusiness(site){return site.business||={kind:'restaurant',staff:0,lastBill:player.elapsedHours,debt:0,revenue:0,outlay:0,costOfSales:0,overhead:0,sold:0,contracts:[],lastOffer:-1};}
function foodBill(site){const b=foodBusiness(site),days=Math.floor((player.elapsedHours-b.lastBill)/24);if(days>0){const due=days*(foodRules().businesses[b.kind].dailyCost+b.staff*foodRules().staffWage);b.debt+=due;b.overhead+=due;b.lastBill+=days*24;}return b.debt;}
function foodPayBill(){const s=chefSite();if(!s||battle||player.dead)return;const b=foodBusiness(s),due=foodBill(s);if(player.gold<due)return notify('운영비가 부족합니다.');player.gold-=due;b.outlay+=due;b.debt=0;render();}
function foodCanOpen(site){return foodBill(site)===0;}
function foodSwitchBusiness(kind){const site=chefSite();if(!site||!foodRules().businesses[kind]||site.customers.length||cookingRealtime||battle||player.dead)return;foodBill(site);foodBusiness(site).kind=kind;render();}
function foodSetStaff(count){const site=chefSite();if(!site||!Number.isInteger(count)||count<0||count>3||cookingRealtime||site.customers.length||battle||player.dead)return;foodBill(site);foodBusiness(site).staff=count;render();}
function foodRecordSale(site,paid,batch,quantity){const b=foodBusiness(site);b.revenue+=paid;b.sold+=quantity;b.costOfSales+=batch.reduce((n,p)=>n+(GOODS[p.id].ingredientCost??GOODS[p.id].price*.6)*p.n,0);const f=foodLife();f.sales+=quantity;f.xp.restaurateur=Math.min(levelTotal(LEVEL_CAP),(f.xp.restaurateur||0)+Math.max(0,3*Math.log1p(paid/20)));lastJobProgress='';}
function foodProductClass(id){const g=GOODS[id];return g.foodProfession||foodClass(g,{method:g.cookedMethod,steps:[],parts:[],water:0});}
function foodFocus(site,id){return foodRules().businesses[foodBusiness(site).kind].focus.includes(foodProductClass(id));}
function foodWholesale(id,n){
 const site=chefSite();if(!site||battle||player.dead||!Number.isInteger(n)||n<1||n>10000||!isChefSaleable(GOODS[id])||GOODS[id].unsafe||spoilageItemLocked(id))return;
 const batch=foodSaleBatch(id,n);if(!batch)return;const paid=Math.floor(batch.reduce((s,p)=>s+GOODS[p.id].price*p.n,0)*.65*(foodCareer()?.wholesale||1));
 if(paid<1)return notify('수량을 늘려 최소 한 동화 이상의 대금을 받을 수 있도록 하세요.');foodConsumeBatch(site,batch);player.gold+=paid;foodRecordSale(site,paid,batch,n);chefLog(GOODS[id].name+' '+n+'개를 도매로 납품하여 '+paid+'동화를 받았습니다.');spendMinutes(10);render();
}
function foodConsumeBatch(site,batch){for(const p of batch)if(p.source==='pantry'){site.pantry[p.id]-=p.n;(site.pantryAges?.[p.id]||[]).splice(0,p.n);if(!site.pantry[p.id])delete site.pantry[p.id];}else addGood(p.id,-p.n);}
function foodContractOffer(){
 const site=chefSite();if(!site||battle||player.dead)return;const b=foodBusiness(site);if(b.lastOffer===timeInfo().day)return;
 const pool=Object.keys(site.menu).filter(id=>GOODS[id]&&!GOODS[id].unsafe);if(!pool.length)return;b.lastOffer=timeInfo().day;
 b.contracts=b.contracts.filter(c=>c.accepted||c.due>player.elapsedHours).slice(-5);
 const id=pick(pool),quantity=4+Math.floor(Math.random()*9),quality=clamp(.6+Math.max(0,chefState().fame)/2000,.6,1.2);
 b.contracts.push({id:foodLife().nextOrder++,item:id,quantity,quality,paid:Math.max(1,Math.round(GOODS[id].price*quantity*1.3)),due:player.elapsedHours+72,accepted:false});render();
}
function foodAcceptContract(id){const s=chefSite(),c=s&&foodBusiness(s).contracts.find(c=>c.id===id);if(!c||c.due<=player.elapsedHours||battle||player.dead)return;c.accepted=true;render();}
function foodFinishContract(id){
 const s=chefSite(),c=s&&foodBusiness(s).contracts.find(c=>c.id===id);if(!c||!c.accepted||battle||player.dead||c.due<=player.elapsedHours)return;
 const batch=foodSaleBatch(c.item,c.quantity,c.quality);if(!batch)return notify('수량이나 품질이 부족합니다.');foodConsumeBatch(s,batch);player.gold+=c.paid;foodRecordSale(s,c.paid,batch,c.quantity);chefChangeFame(3);foodBusiness(s).contracts=foodBusiness(s).contracts.filter(x=>x!==c);chefLog('납품 의뢰를 완수하여 '+c.paid+'동화를 받았습니다.');render();
}
function foodExpireContracts(site){const b=foodBusiness(site);for(const c of b.contracts)if(c.due<=player.elapsedHours&&c.accepted&&!c.expired){c.expired=true;chefChangeFame(-5);chefLog(GOODS[c.item].name+' 납품 기한을 넘겼습니다.');}b.contracts=b.contracts.filter(c=>!c.expired);}
function foodSaleBatch(id,quantity,minimum=0){
 const site=chefSite(),base=chefBase(id),batch=[];let left=quantity;
 for(const item of chefFoodStock().filter(item=>chefBase(item)===base&&!GOODS[item].unsafe&&!spoilageItemLocked(item)&&(GOODS[item].mealQuality||1)>=minimum)){
  for(const source of ['bag','pantry']){const n=Math.min(left,source==='bag'?genuineCount(item):site?.pantry[item]||0);if(n){batch.push({id:item,n,source});left-=n;}if(!left)return batch;}
 }return null;
}
function foodPassTime(hours,recovery=null){
 const site=chefSite();if(!site||battle||player.dead||![1,6,8].includes(hours))return;
 if(recovery==='sleep'&&(!site||player.fatigue<=20)||recovery==='rest'&&player.fatigue<=0)return;
 const shelter=sleepShelter;sleepShelter='inn';
 try{spendTime(hours,recovery?0:hours*2,recovery);if(!player.dead&&forceSleep()){chefLog('피로가 쌓여 가게 안에서 잠시 잠들었습니다.');currentEvent='chefWork';typeToken='';}}finally{sleepShelter=shelter;}
 render();
}
