'use strict';
// One tick is one mun (half a copper). Physical coins are the sole carried balance.
const COIN_TICKS={coin_gold:20000,coin_silver:200,coin_copper:2,coin_nyang:1000,coin_jeon:100,coin_mun:1};
function isStackableGood(id){return !!GOODS[id]&&GOODS[id].kind!=='equipment';}
function moneyTicks(amount){return Math.max(0,Math.round(amount*2));}
function coinValue(bag){return Object.entries(COIN_TICKS).reduce((n,[id,v])=>n+Math.max(0,bag?.[id]||0)*v,0);}
function localCoinIds(region=player.region){return REGIONS[region]?.continent==='east'?['coin_nyang','coin_jeon','coin_mun']:['coin_gold','coin_silver','coin_copper'];}
function coinBundle(ticks,region=player.region){const out={};for(const id of localCoinIds(region)){const n=Math.floor(ticks/COIN_TICKS[id]);if(n)out[id]=n;ticks-=n*COIN_TICKS[id];}if(ticks)out.coin_mun=(out.coin_mun||0)+ticks;return out;}
function changeBag(bag,coins,sign=1){for(const[id,n]of Object.entries(coins)){bag[id]=(bag[id]||0)+sign*n;if(!bag[id])delete bag[id];}return bag;}
function exactCoins(bag,ticks,ids=Object.keys(COIN_TICKS)){
 const out={};for(const id of [...ids].sort((a,b)=>COIN_TICKS[b]-COIN_TICKS[a])){const n=Math.min(Math.max(0,bag[id]||0),Math.floor(ticks/COIN_TICKS[id]));if(n)out[id]=n;ticks-=n*COIN_TICKS[id];}return ticks?null:out;
}
function tenderCoins(bag,ticks,ids=Object.keys(COIN_TICKS)){
 const total=ids.reduce((n,id)=>n+(bag[id]||0)*COIN_TICKS[id],0);if(total<ticks)return null;
 // Denominations form a divisibility chain. Check each rounding-up pivot once.
 let remaining=ticks,paid=0,best=null;
 for(const id of [...ids].sort((a,b)=>COIN_TICKS[b]-COIN_TICKS[a])){
  const unit=COIN_TICKS[id],count=Math.max(0,bag[id]||0),take=Math.min(count,Math.floor(remaining/unit));
  if(count>take){const value=paid+(take+1)*unit;if(value>=ticks&&(!best||value<best.value)){const coins=exactCoins(bag,value,ids);if(coins)best={coins,value};}}
  paid+=take*unit;remaining-=take*unit;
 }
 return remaining===0?{coins:exactCoins(bag,ticks,ids),value:ticks}:best;
}
function partialCoins(bag,ticks){const out={};for(const id of Object.keys(COIN_TICKS).sort((a,b)=>COIN_TICKS[b]-COIN_TICKS[a])){const n=Math.min(bag[id]||0,Math.floor(ticks/COIN_TICKS[id]));if(n)out[id]=n;ticks-=n*COIN_TICKS[id];}return out;}
function giveCoins(coins){
 for(const[id,n]of Object.entries(coins)){if(!n)continue;if(canAddGood(id))player.inventory[id]=(player.inventory[id]||0)+n;else player.droppedCoins[id]=(player.droppedCoins[id]||0)+n;}
}
function claimCoins(id){if(!player.droppedCoins[id]||!canAddGood(id)||player.prison||battle||player.dead)return;player.inventory[id]=(player.inventory[id]||0)+player.droppedCoins[id];delete player.droppedCoins[id];render();}
function setCarriedMoney(amount){
 const before=coinValue(player.inventory),target=moneyTicks(amount),delta=target-before;
 if(delta>0)giveCoins(coinBundle(delta));
 if(delta<0){const tender=tenderCoins(player.inventory,-delta);if(!tender)return;changeBag(player.inventory,tender.coins,-1);giveCoins(coinBundle(tender.value+delta));}
}
function migrateCurrencyRecords(snapshot){
 const owner=snapshot.player&&typeof snapshot.player==='object'?snapshot.player:snapshot;if(owner.currencyVersion>=2)return;
 const old={coin_gold:1000,coin_silver:20,coin_copper:2};
 const visit=x=>{if(!x||typeof x!=='object')return;let ticks=0,found=false;for(const[id,value]of Object.entries(old))if(Object.hasOwn(x,id)&&Number.isFinite(x[id])){found=true;ticks+=x[id]*value;delete x[id];}if(found)for(const[id,n]of Object.entries(coinBundle(ticks,'central_town')))x[id]=(x[id]||0)+n;for(const v of Object.values(x))if(v&&typeof v==='object')visit(v);};
 visit(snapshot);owner.currencyVersion=2;
}
function bindPhysicalMoney(owner=player){
 migrateCurrencyRecords(owner);
 const old=Number.isFinite(owner.gold)?owner.gold:0,physical=owner.currencyPhysical;
 owner.droppedCoins||={};owner.currencyPhysical=true;
 Object.defineProperty(owner,'gold',{enumerable:true,configurable:true,get(){return coinValue(owner.inventory)/2;},set(value){if(!Number.isFinite(value)||value<0)return;if(owner===player)setCarriedMoney(value);}});
 if(!physical&&old>0)giveCoins(coinBundle(moneyTicks(old)));
}
function bindShopCoins(shop){
 if(!shop)return;const old=shop.cash||0;
 if(!shop.coins)shop.coins=shopCoinBundle(moneyTicks(old),shop.currencyRegion||player.region);
 shop.currencyRegion||=player.region;
 Object.defineProperty(shop,'cash',{enumerable:true,configurable:true,get(){return coinValue(shop.coins)/2;},set(value){shop.coins=shopCoinBundle(moneyTicks(value),shop.currencyRegion);}});
 return shop;
}
function shopMoneyPlan(id,selling){
 const shop=encounterShop;bindShopCoins(shop);if(!shop)return null;
 const price=moneyTicks(selling?itemSalePrice(GOODS[id]):shopPurchasePrice(GOODS[id]));
 const inv={...player.inventory},till={...shop.coins};let lost=0,paid=price;
 if(selling){
  inv[id]--;if(!inv[id])delete inv[id];
  const coins=partialCoins(till,price);paid=coinValue(coins);lost=price-paid;changeBag(till,coins,-1);changeBag(inv,coins);
 }else{
  const tender=tenderCoins(inv,price,localCoinIds(shop.currencyRegion));if(!tender)return {error:'거래에 사용할 현지 주화가 부족합니다. 은행에서 환전할 수 있습니다.'};
  changeBag(inv,tender.coins,-1);
  const wanted=tender.value-price,coins=partialCoins(till,wanted);lost=wanted-coinValue(coins);paid=tender.value-coinValue(coins);
  changeBag(till,coins,-1);changeBag(inv,coins);changeBag(till,tender.coins);inv[id]=(inv[id]||0)+1;
 }
 if(inventoryCount(inv)>limits().inventory)return {error:'거래 후 물품과 거스름돈을 넣을 가방 공간이 부족합니다.'};
 return {inv,till,lost,paid,stamp:JSON.stringify([id,selling,player.inventory,shop.coins,price])};
}
function merchantSettlement(id,selling,confirmed=false){
 const plan=shopMoneyPlan(id,selling);if(!plan||plan.error){notify(plan?.error||'거래할 수 없습니다.');return null;}
 const warning=encounterShop.changeWarning;
 if(plan.lost&&(!confirmed||warning?.stamp!==plan.stamp)){
  encounterShop.changeWarning={id,selling,stamp:plan.stamp,lost:plan.lost};
  render();notify("\"잔돈이 부족합니다. 계속 거래하면 "+formatMoney(plan.lost/2)+"는 돌려드릴 수 없습니다.\"");return null;
 }
 player.inventory=plan.inv;encounterShop.coins=plan.till;delete encounterShop.changeWarning;return plan;
}
function bankNetwork(region=player.region){return REGIONS[region]?.continent==='east'?'geumwon':'banco';}
function bankName(region=player.region){return bankNetwork(region)==='geumwon'?'금원전장':'반코 은행';}
function validBankVisit(){return currentEvent==='bankHall'&&!battle&&!player.dead&&!!REGIONS[player.region]?.areas.bank;}
function bankAccount(){return player.banking.accounts[player.region]||=( {ticks:0,chargedAt:player.elapsedHours} );}
function chargeBankFees(){
 const month=HOURS_PER_MONTH;
 for(const account of Object.values(player.banking.accounts)){
  const periods=Math.floor((player.elapsedHours-account.chargedAt)/month);if(periods<=0)continue;
  account.ticks=Math.round(account.ticks*Math.pow(.99,periods)*1e6)/1e6;account.chargedAt+=periods*month;
 }
}
function bankDeposit(amount){
 if(!validBankVisit()||!Number.isFinite(amount)||amount<.5||!Number.isSafeInteger(amount*2))return;chargeBankFees();const ticks=moneyTicks(amount),payment=tenderCoins(player.inventory,ticks,localCoinIds());if(!payment)return notify('맡길 현지 주화가 부족합니다. 외화는 먼저 환전하세요.');
 const after={...player.inventory};changeBag(after,payment.coins,-1);changeBag(after,coinBundle(payment.value-ticks));if(inventoryCount(after)>limits().inventory)return notify('거스름돈을 보관할 공간이 부족합니다.');
 player.inventory=after;bankAccount().ticks+=ticks;render();notify('이 지부의 장부에 보관액을 기록했습니다.');
}
function bankWithdraw(amount){
 if(!validBankVisit()||!Number.isFinite(amount)||amount<.5||!Number.isSafeInteger(amount*2))return;chargeBankFees();const ticks=moneyTicks(amount),account=bankAccount();if(ticks>account.ticks)return notify('이 지부의 보관액이 부족합니다.');
 const bag=changeBag({...player.inventory},coinBundle(ticks));if(inventoryCount(bag)>limits().inventory)return notify('주화를 넣을 가방 공간이 부족합니다.');
 account.ticks-=ticks;player.inventory=bag;render();
}
function exchangeCoins(source,quantity,target){
 if(!validBankVisit()||!COIN_TICKS[source]||!COIN_TICKS[target]||!Number.isSafeInteger(quantity)||quantity<1||quantity>(player.inventory[source]||0)||source===target)return;
 const value=COIN_TICKS[source]*quantity,fee=Math.ceil(value*.001),unit=COIN_TICKS[target];
 const units=Math.floor((value-fee)/unit),rest=value-fee-units*unit;if(units<1)return notify('수수료를 제외하면 선택한 단위로 바꿀 수 없습니다.');
 const bag={...player.inventory};changeBag(bag,{[source]:quantity},-1);changeBag(bag,{[target]:units});changeBag(bag,coinBundle(rest));
 if(inventoryCount(bag)>limits().inventory)return notify('환전한 주화와 잔돈을 넣을 공간이 부족합니다.');player.inventory=bag;render();notify('환전했습니다. 수수료 '+formatMoney(fee/2));
}
function bankNoteGood(id,record){return {name:record.network==='geumwon'?'금원전장 어음':'반코 은행 어음',kind:'item',category:'어음',grade:4,price:0,stackable:true,banknote:id,description:REGIONS[record.origin].name+" 지부 발행 / 액면 "+formatMoney(record.ticks/2,record.origin)+" / 같은 은행의 다른 지부에서만 지급합니다.",effects:{}};}
function issueBankNote(amount){
 if(!validBankVisit()||!Number.isFinite(amount)||amount<.5||!Number.isSafeInteger(amount*2))return;chargeBankFees();const ticks=moneyTicks(amount),fee=Math.max(1,Math.ceil(ticks*.001)),pay=tenderCoins(player.inventory,ticks+fee,localCoinIds());if(!pay)return notify('어음 액면과 발행 수수료를 낼 주화가 부족합니다.');
 const serial=++player.banking.serial,id='banknote_'+player.runId.replace(/[^A-Za-z0-9]/g,'')+'_'+serial;
 const record={ticks,network:bankNetwork(),origin:player.region,used:false};const bag={...player.inventory};changeBag(bag,pay.coins,-1);changeBag(bag,coinBundle(pay.value-ticks-fee));bag[id]=1;
 GOODS[id]=bankNoteGood(id,record);
 if(inventoryCount(bag)>limits().inventory){delete GOODS[id];return notify('어음과 거스름돈을 넣을 공간이 부족합니다.');}
 player.banking.notes[id]=record;player.inventory=bag;render();notify('어음을 발행했습니다. 수수료 '+formatMoney(fee/2));
}
function redeemBankNote(id){
 if(!validBankVisit()||!genuineCount(id))return;const note=player.banking.notes[id];
 if(!note||note.used||note.network!==bankNetwork()||note.origin===player.region)return notify('같은 은행의 다른 지부에서 지급받을 수 있습니다.');
 const bag={...player.inventory};delete bag[id];changeBag(bag,coinBundle(note.ticks));if(inventoryCount(bag)>limits().inventory)return notify('지급받을 주화를 넣을 공간이 부족합니다.');
 note.used=true;player.inventory=bag;render();notify('어음을 회수하고 액면의 주화를 지급했습니다.');
}
function hydrateBanking(owner){
 if(owner.currencyPhysical!==undefined&&typeof owner.currencyPhysical!=='boolean')throw Error('화폐 보유 형식이 올바르지 않습니다.');
 if(owner.droppedCoins)validateCoinBag(owner.droppedCoins);

 const state=owner.banking;if(!state)return;
 if(!state.accounts||Array.isArray(state.accounts)||!state.notes||Array.isArray(state.notes)||!Number.isSafeInteger(state.serial)||state.serial<0)throw Error('은행 기록이 올바르지 않습니다.');
 for(const[region,a]of Object.entries(state.accounts))if(!REGIONS[region]?.areas.bank||!Number.isFinite(a.ticks)||a.ticks<0||!Number.isFinite(a.chargedAt)||a.chargedAt<0||a.chargedAt>owner.elapsedHours)throw Error('은행 보관 기록이 올바르지 않습니다.');
 for(const[id,n]of Object.entries(state.notes)){
  if(!/^banknote_[A-Za-z0-9_]+$/.test(id)||!Number.isSafeInteger(n.ticks)||n.ticks<=0||!REGIONS[n.origin]?.areas.bank||!['banco','geumwon'].includes(n.network)||typeof n.used!=='boolean'||n.network!==bankNetwork(n.origin)||(n.used&&owner.inventory[id]>0))throw Error('어음 기록이 올바르지 않습니다.');
  GOODS[id]=bankNoteGood(id,n);
 }
 if(owner.overflowGoods&&Object.entries(owner.overflowGoods).some(([id,n])=>!GOODS[id]||!Number.isSafeInteger(n)||n<0||n>1e12))throw Error('보관 물품 기록이 올바르지 않습니다.');
}
function renderBank(root){
 if(currentEvent!=='bankHall')return false;chargeBankFees();const account=bankAccount();
 root.append(paragraph(bankName()+" / "+currentRegion().name+' 지부'),paragraph('이 지부 보관액 '+formatMoney(account.ticks/2)+" / 매달 1% 보관료"),paragraph("금액 입력은 반코에서 동화, 금원전장에서 문 기준입니다. 예금과 어음 발행에는 현지 주화를 사용합니다. 1동화=2문, 1전=100문, 1냥=1000문. 단위 / 외화 환전 수수료 0.1%, 어음 발행 수수료 0.1%. 현물 수수료는 1문 단위로 올림합니다."));
 for(const[region,a]of Object.entries(player.banking.accounts))if(region!==player.region&&a.ticks>0)root.append(paragraph(REGIONS[region].name+' 지부 보관액 '+formatMoney(a.ticks/2)+" / 해당 지부에서만 인출"));
 const eastern=bankNetwork()==='geumwon',amount=document.createElement('input');amount.type='number';amount.min=eastern?'1':'0.5';amount.step=eastern?'1':'0.5';amount.value=eastern?'20':'10';amount.setAttribute('aria-label','은행 거래 금액 ('+(eastern?'문':'동화')+')');const requested=()=>Number(amount.value)/(eastern?2:1);
 root.append(amount,button('주화 맡기기',()=>bankDeposit(requested())),button('이 지부에서 찾기',()=>bankWithdraw(requested())),button('타 지부용 어음 발행',()=>issueBankNote(requested())));
 const source=document.createElement('select'),target=document.createElement('select');for(const id of Object.keys(COIN_TICKS)){for(const select of [source,target]){const o=document.createElement('option');o.value=id;o.textContent=GOODS[id].name;select.append(o);}}source.value='coin_gold';target.value=localCoinIds().at(-1);
 const quantity=document.createElement('input');quantity.type='number';quantity.min='1';quantity.step='1';quantity.value='1';quantity.setAttribute('aria-label','환전할 주화 개수');
 root.append(source,quantity,target,button('선택한 주화 환전',()=>exchangeCoins(source.value,Number(quantity.value),target.value)));
 for(const[id,n]of Object.entries(player.banking.notes))if(genuineCount(id)&&!n.used)root.append(button(GOODS[id].name+" / "+formatMoney(n.ticks/2)+' 지급받기',()=>redeemBankNote(id),n.network!==bankNetwork()||n.origin===player.region));
 root.append(button('은행에서 나오기',()=>{arrive('camp');render();}));return true;
}
function renderLooseCoins(root){for(const[id,n]of Object.entries(player.overflowGoods))if(n>0)root.append(button('남겨 둔 '+GOODS[id].name+' '+n+'개 챙기기',()=>claimOverflow(id),!canAddGood(id)||!!battle||!!player.prison));for(const[id,n]of Object.entries(player.droppedCoins))if(n>0)root.append(button('놓인 '+GOODS[id].name+' '+n+'개 챙기기',()=>claimCoins(id),!canAddGood(id)||!!battle));}
function renderMerchantWarning(root){if(encounterShop?.coins)root.append(paragraph('상점의 주화: '+Object.entries(encounterShop.coins).filter(([,n])=>n>0).map(([id,n])=>GOODS[id].name+' '+n+'개').join(" / ")));const w=encounterShop?.changeWarning;if(!w)return;root.append(paragraph('잔돈이 부족합니다. 계속하면 '+formatMoney(w.lost/2)+'는 돌려받지 못합니다.'),button('있는 돈만 받고 계속 거래',()=>w.selling?sell(w.id,true):buy(w.id,true)),button('거래 취소',()=>{delete encounterShop.changeWarning;render();}));}

function fitInventoryCapacity(){
 let excess=inventoryCount()-limits().inventory;if(excess<=0)return;
 for(const[id,n]of Object.entries(player.inventory).reverse()){
  if(excess<=0)break;const amount=isStackableGood(id)?n:Math.min(n,excess);
  player.overflowGoods[id]=(player.overflowGoods[id]||0)+amount;player.inventory[id]-=amount;if(!player.inventory[id])delete player.inventory[id];excess-=isStackableGood(id)?1:amount;
 }
}
function claimOverflow(id){
 const n=player.overflowGoods[id];if(!n||player.prison||battle||player.dead||!canAddGood(id))return;
 const amount=isStackableGood(id)?n:1;player.overflowGoods[id]-=amount;if(!player.overflowGoods[id])delete player.overflowGoods[id];addGood(id,amount);render();
}
function validateCoinBag(bag){
 if(!bag||typeof bag!=='object'||Array.isArray(bag)||Object.entries(bag).some(([id,n])=>!COIN_TICKS[id]||!Number.isSafeInteger(n)||n<0||n>1e12))throw Error('주화 기록이 올바르지 않습니다.');
}

function shopCoinBundle(ticks,region){
 const [large,middle,small]=localCoinIds(region),bag={};
 const high=Math.floor(ticks*.3/COIN_TICKS[large]),mid=Math.floor(ticks*.3/COIN_TICKS[middle]);
 if(high)bag[large]=high;if(mid)bag[middle]=mid;
 let rest=ticks-high*COIN_TICKS[large]-mid*COIN_TICKS[middle];
 const low=Math.floor(rest/COIN_TICKS[small]);if(low)bag[small]=low;rest-=low*COIN_TICKS[small];if(rest)bag.coin_mun=rest;return bag;
}

function hasLooseGoods(){return Object.values(player.droppedCoins||{}).some(n=>n>0)||Object.values(player.overflowGoods||{}).some(n=>n>0);}
function abandonLooseGoods(){player.droppedCoins={};player.overflowGoods={};render();}
function renderLooseGoodsEvent(root){
 root.append(paragraph('가방에 들어가지 않은 물품이 있습니다. 챙기거나 포기한 뒤 길을 나설 수 있습니다.'));renderLooseCoins(root);
 for(const id of Object.keys(player.inventory))root.append(button("가방에서 하나 버리기 / "+GOODS[id].name,()=>discardOwned(id)));
 root.append(button('남은 물품을 모두 포기',abandonLooseGoods));
}
