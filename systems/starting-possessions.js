'use strict';
let originDiceFace=1,originDiceStake=1;
function originConfig(){return CONTENT_DATA.settings.startingPossessions;}
function originState(){return player.originItems||={debtResolved:false,debtRegion:null,debtStage:null,goblinMeat:null,revivalSpent:false};}
function hasOriginItem(id){return genuineCount(id)>0||player.equipped.includes(id);}
function startingItemCost(d=draft){return Object.keys(d.startItems||{}).reduce((n,id)=>n+(d.startItems[id]?originConfig().items[id]?.cost||0:0),0);}
function startingBag(d=draft){
 const region=startingRegion(d),gold=CONTENT_DATA.tables.backgrounds[d.background]?.gold||0,bag={...coinBundle(moneyTicks(gold),region)};
 for(const[id,on]of Object.entries(d.startItems||{}))if(on&&originConfig().items[id])bag[id]=(bag[id]||0)+originConfig().items[id].quantity;
 return bag;
}
function startingCapacity(d=draft){return Math.max(1,5+(draftStats(d).inventorySlots||0)+(d.startItems?.starterPouch?originConfig().pouchCapacity:0));}
function validStartingPossessions(d=draft){return !!d&&(!d.startingRegion||!!REGIONS[d.startingRegion])&&Object.entries(d.startItems||{}).every(([id,on])=>Object.hasOwn(originConfig().items,id)&&typeof on==='boolean')&&inventoryCount(startingBag(d))<=startingCapacity(d);}
function renderStartingRegion(){
 const root=$('starting-region');root.replaceChildren();
 root.append(fieldSelect('시작 지역',draft.startingRegion||'', [['','종족에 따른 지역'],...Object.entries(REGIONS).map(([id,r])=>[id,CONTINENTS[r.continent].name+" / "+r.name+(developer.enabled?" / 난이도 "+r.difficulty:"")])],id=>{draft.startingRegion=id||null;renderCreator();}));
}
function startingItemSelection(id,d=draft){
 if(!d||!Object.hasOwn(originConfig().items,id))return {allowed:false,reason:'선택할 수 없는 물품입니다.'};
 const selected=!!d.startItems?.[id],next={...d,startItems:{...d.startItems,[id]:!selected}};
 if(!validStartingPossessions(next)&&(!selected||id==='starterPouch'))return {allowed:false,reason:selected?'주머니를 빼면 용량 초과.':'가방 용량 초과.',next};
 return {allowed:true,reason:'',next};
}
function toggleStartingItem(id){const selection=startingItemSelection(id);if(!selection.allowed)return false;draft.startItems=selection.next.startItems;renderCreator();return true;}
function renderStartingPossessions(){
 const root=$('starting-possessions');root.replaceChildren();

 root.append(paragraph('가방 '+inventoryCount(startingBag())+'/'+startingCapacity()+"칸 / 비용 "+startingItemCost()));
 const coins=Object.keys(startingBag()).filter(id=>GOODS[id]?.coinTicks||GOODS[id]?.banknote).length;if(coins)root.append(paragraph('주화 '+coins+'칸'));
 const grid=document.createElement('div');grid.className='trait-grid starting-items-grid';root.append(grid);
 for(const[id,spec]of Object.entries(originConfig().items)){
  const selected=!!draft.startItems?.[id],selection=startingItemSelection(id);
  const card=document.createElement('article');card.className='trait-card'+(selected?' selected':'');card.dataset.startingItem=id;
  const heading=document.createElement('h4');heading.className='trait-title';heading.textContent=GOODS[id].name+(spec.quantity>1?' x'+spec.quantity:'')+' / -'+spec.cost;
  const control=button(selected?'선택 해제':'선택',()=>toggleStartingItem(id),!selection.allowed);
  control.setAttribute('aria-label',GOODS[id].name+(selected?' 선택 해제':' 선택'));if(selection.reason)control.title=selection.reason;
  control.setAttribute('aria-pressed',String(selected));card.append(paragraph('시작 물품','trait-category'),heading,paragraph(GOODS[id].description,'trait-description'));if(!selection.allowed)card.append(paragraph(selection.reason,'help-text'));if(spec.hint)card.append(paragraph(spec.hint,'trait-lore'));if(id==='oldDebtBond')card.append(paragraph(REGIONS[debtRegionFor(startingRegion(draft))].name+' 옛문길 7번지'));card.append(control);grid.append(card);
 }
}
function debtRegionFor(start){const queue=[start],seen=new Set();while(queue.length){const id=queue.shift();if(seen.has(id)||!REGIONS[id])continue;seen.add(id);if(REGIONS[id].settlementType)return id;queue.push(...Object.keys({...REGIONS[id].neighbors,...CONTENT_DATA.settings.worldAtlas.routes[id]}));}return 'central_town';}
function debtAddress(){const s=originState();s.debtRegion||=debtRegionFor(player.region);return REGIONS[s.debtRegion].name+" 옛문길 7번지 / 채권 "+originConfig().debtAmount+'동화';}
function installStartingPossessions(){const selected=Object.entries(draft.startItems||{}).filter(([,on])=>on).sort(([a],[b])=>Number(b==='starterPouch')-Number(a==='starterPouch'));for(const[id]of selected)addGood(id,originConfig().items[id].quantity);if(hasOriginItem('oldDebtBond'))originState().debtRegion=debtRegionFor(player.region);}
function originEventAllowed(event){
 if(event===EVENTS.debtHouse)return !originState().debtResolved&&hasOriginItem('oldDebtBond')&&((originState().debtRegion||debtRegionFor(player.region))===player.region)&&!!currentRegion().settlementType&&!travelAtSea();
 if(event===EVENTS.debtCollectionWitness)return !originState().debtResolved&&!hasOriginItem('oldDebtBond')&&!!currentRegion().settlementType&&!travelAtSea();
 if(event===EVENTS.diceGamble)return !!currentRegion().settlementType&&!travelAtSea();return true;
}
function originWeight(event){
 if(event===EVENTS.wanderingNamelessMage&&hasOriginItem('crackedWatch'))return originConfig().watchWeight;
 if(player.equipped.includes('splendidNecklace')&&(event.enemy==='bandit'||event.enemies?.includes('bandit')||event.enemyGroups?.some(g=>g.id==='bandit')||event.enemyPool?.includes('bandit')))return originConfig().necklaceRaidWeight;
 return 1;
}
function goblinOffering(ids){
 if(!ids.length||!ids.every(id=>id==='goblin')||!hasOriginItem('beastToothNecklace')||Math.random()>=originConfig().goblinOfferingChance)return false;
 originState().goblinMeat='meat|bestiary_93';return arrive('goblinToothOffering',{keepLocation:true});
}
function giveThomasDagger(){
 if(!hasOriginItem('rustyThomasDagger')||namedDead('thomas')||!(currentEvent==='thomasTalk'||sceneCompanion()==='thomas'||namedJoined('thomas')))return;
 if(player.equipped.includes('rustyThomasDagger'))player.equipped.splice(player.equipped.indexOf('rustyThomasDagger'),1);else addGood('rustyThomasDagger',-1);
 recordNamedMeeting('thomas');changeAffinity('thomas',originConfig().thomasAffinity);appendEventStory('response',"그가 손잡이에 새겨진 이름을 오래 문지릅니다. \"토머스. 제 이름이죠. 선물로 받은 칼입니다. 잃어버린 지 오래됐는데... 돌아왔군요.\"");render();
}
function renderOriginThomas(root){if(!battle&&hasOriginItem('rustyThomasDagger')&&!namedDead('thomas')&&(currentEvent==='thomasTalk'||sceneCompanion()==='thomas'))root.append(button('녹슨 단검을 보여주고 돌려준다',giveThomasDagger));}
function debtFinish(text){if(battle||originState().debtResolved)return;originState().debtResolved=true;originState().debtStage='done';appendEventStory('response',text);render();}
function receiveDebt(){if(originState().debtResolved||!hasOriginItem('oldDebtBond'))return;player.gold+=originConfig().debtAmount;addGood('oldDebtBond',-1);debtFinish('채무자가 서류를 확인하고 '+originConfig().debtAmount+'동화를 내놓습니다. 계약서는 그 자리에서 찢었습니다.');}
function debtCombat(target){
 if(battle||player.dead||originState().debtResolved||!['debtHouse','debtCollectionWitness'].includes(currentEvent))return;
 originState().debtResolved=true;originState().debtStage='combat';player.stats.up+=5;
 startBattle(target==='both'?['originDebtor','originCreditor']:[target==='creditor'?'originCreditor':'originDebtor']);gainWorldState('wanted');render();
}
function playDice(face,stake,own){
 if(currentEvent!=='diceGamble'||battle||player.dead||!Number.isSafeInteger(stake)||stake<1||stake>player.gold||!Number.isInteger(face)||face<1||face>6||own&&!hasOriginItem('wornDice'))return;
 player.gold-=stake;const roll=own&&Math.random()<originConfig().loadedSixChance?6:own?1+Math.floor(Math.random()*5):1+Math.floor(Math.random()*6);
 const won=roll===face;if(won)player.gold+=stake*3;
 appendEventStory('action',face+'에 '+stake+'동화를 걸었습니다.');appendEventStory('response','주사위 윗면은 '+roll+'입니다. '+(won?stake*3+'동화를 받았습니다.':'판돈을 잃었습니다.'));render();
}
function renderOriginEvent(root){
 const state=originState(),leave=()=>{arrive('camp');render();};
 if(currentEvent==='diceGamble'){
  let stake=Math.min(originDiceStake,Math.max(1,Math.floor(player.gold))),face=originDiceFace;root.append(fieldSelect('맞힐 면',face,[1,2,3,4,5,6],v=>{face=Number(v);originDiceFace=face;}));
  const amount=moneyField('판돈',stake,Math.floor(player.gold));amount.input.addEventListener('input',()=>{stake=amount.get();originDiceStake=stake;});root.append(amount.wrap,button('놓인 주사위로 던진다',()=>playDice(face,stake,false),player.gold<1,{text:'판돈을 건다',betStart:true}));
  if(hasOriginItem('wornDice'))root.append(button('낡은 주사위를 내놓는다',()=>playDice(face,stake,true),player.gold<1,{text:'판돈을 건다',betStart:true}));root.append(button('떠난다',leave));return true;
 }
 if(currentEvent==='goblinToothOffering'){
  if(!state.goblinMeat){root.append(button('떠난다',leave));return true;}
  root.append(button('공물을 받고 지나간다',()=>{if(currentEvent!=='goblinToothOffering')return;const meat=state.goblinMeat;state.goblinMeat=null;if(meat){offerLoot([meat]);}else leave();render();}),button('공물을 두고 지나간다',()=>{state.goblinMeat=null;leave();}));return true;
 }
 if(currentEvent==='debtHouse'){
  state.debtRegion||=debtRegionFor(player.region);
  if(state.debtResolved){root.append(button('떠난다',leave));return true;}
  if(!state.debtStage)root.append(button('무시하고 간다',()=>debtFinish('그 집을 지나쳐 길을 이어갑니다.')),button('집을 방문해 빚을 갚으라고 독촉한다',()=>{if(state.debtResolved||state.debtStage||!hasOriginItem('oldDebtBond'))return;if(Math.random()<.5)receiveDebt();else{state.debtStage='refused';appendEventStory('response',"\"지금은 낼 돈이 없습니다.\" 채무자가 문을 반쯤 닫습니다.");render();}}));
  else if(state.debtStage==='refused')root.append(button('그냥 떠난다',()=>debtFinish('더 독촉하지 않고 돌아섭니다.')),button('습격한다',()=>debtCombat('debtor')),button('협박한다',()=>{if(state.debtResolved||state.debtStage!=='refused')return;if(getStats().cha>=originConfig().debtCharisma)receiveDebt();else debtFinish('목소리를 높였지만 채무자는 문을 닫고 나오지 않습니다.');}));return true;
 }
 if(currentEvent==='debtCollectionWitness'){
  if(state.debtResolved){root.append(button('떠난다',leave));return true;}
  root.append(button('무시하고 간다',()=>debtFinish('말다툼 소리를 뒤에 두고 걸음을 옮깁니다.')),button('채무자를 습격한다',()=>debtCombat('debtor')),button('채권자를 습격한다',()=>debtCombat('creditor')),button('둘 다 습격한다',()=>debtCombat('both')));return true;
 }
 return false;
}
function triggerSplendidRescue(actor,part,damage){
 if(!(actor.player||actor===player)||originState().revivalSpent||!player.equipped.includes('splendidNecklace')||!vitalParts(actor).includes(part)||damage<actor.body.parts[part].hp||battle?.sparring||battle?.arena||battle?.capture)return false;
 originState().revivalSpent=true;player.equipped.splice(player.equipped.indexOf('splendidNecklace'),1);
 const congenital=congenitalParts(actor);for(const [id,p]of Object.entries(actor.body.parts))if(!congenital.has(id))p.hp=p.max;
 actor.missing=[...actor.missing].filter(id=>congenital.has(id));player.missing=actor.missing;actor.body.fatal=false;player.body.fatal=false;
 for(const id of [...player.equipped])if(GOODS[id]?.prosthetic&&!congenital.has(GOODS[id].prosthetic)){player.equipped.splice(player.equipped.indexOf(id),1);addGood(id);}
 player.states=player.states.filter(id=>id!=='lingeringBleed');
 player.bleedingWounds={};actor.bleedingWounds={};actor.statuses=(actor.statuses||[]).filter(s=>!['bleeding','frozen','burning'].includes(s.id));player.regrowthDue={};
 notify('목걸이의 보석이 부서지고 전신의 상처가 아뭅니다.');if(battle)log('화려한 목걸이가 부서지며 치명상을 막고 전신의 부상을 회복했습니다.');return true;
}
function useNecronomicon(){
 if(!genuineCount('necronomicon')||player.dead||!canUseCombatItem(battle?heroBody():null))return;
 const choices=Object.keys(MAGIC).filter(id=>MAGIC[id].schoolMagic&&MAGIC[id].grade>=1&&MAGIC[id].grade<=5&&!player.knownMagic.includes(id));
 const learned=choices.length?pick(choices):null;
 recordLanguageReading('necronomicon');$('inventory-dialog').close();player.current.sanity=0;loseSanity();if(learned&&!player.dead){addGood('book_'+learned,1);recordJourney('네크로노미콘에서 '+MAGIC[learned].name+' 마법서를 얻었습니다.');}if(!player.dead&&!genuineCount('necronomicon'))addGood('necronomicon');render();notify((learned?MAGIC[learned].name+' 마법서를 얻었습니다. ':'')+'책을 읽자 정신이 무너졌습니다.');
}
function validateOriginItems(owner){const r=owner.originItems;if(!r)return;if(typeof r.debtResolved!=='boolean'||typeof r.revivalSpent!=='boolean'||r.debtRegion!==null&&!REGIONS[r.debtRegion]||![null,'refused','done','combat'].includes(r.debtStage)||r.goblinMeat!==null&&!GOODS[r.goblinMeat])throw Error('초기 물품 사건 기록 오류');}
