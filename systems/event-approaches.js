'use strict';
// Optional contextual actions share the normal outcome/payment pipeline.
function approachState(){return player.eventApproaches||={used:{},flags:{}};}
function eventFlag(id,local=false){const flag=approachState().flags[id];return !!flag&&(!local||flag.region===player.region);}
function matchesEventIdentity(c={}){
 const a=player.appearance||{},p=c.appearance?FaceRig.phenotype(a):null;
 if(c.age&&!range(age(),c.age))return false;
 if(c.ecologyKnowledge!==undefined&&!!player.ecologyKnowledge!==c.ecologyKnowledge)return false;
 if(Object.entries(c.current||{}).some(([key,r])=>!range(player.current[key]??0,r)))return false;
 if((c.usableParts||[]).some(id=>!(player.body?.parts[id]?.hp>0)))return false;
 if((c.missingParts||[]).some(id=>player.body?.parts[id]?.hp>0))return false;
 if((c.eventFlagsAll||[]).some(id=>!eventFlag(id))||(c.eventFlagsLocal||[]).some(id=>!eventFlag(id,true))||(c.eventFlagsNone||[]).some(id=>eventFlag(id)))return false;
 for(const [key,values]of Object.entries(c.appearance||{})){
  const actual=key==='animal'?p.animal:key==='wing'?p.wings:key==='fur'?p.fur:key==='accessory'?FaceRig.plan(a).map(l=>l.id):a[key];
  if(!values.some(v=>Array.isArray(actual)?actual.includes(v):actual===v))return false;
 }
 return true;
}
function approachAvailable(c){
 const spells=c.conditions?.magic||[];
 if(spells.length&&(player.magicSealed||spells.some(id=>!player.knownMagic.includes(id))||player.current.mp<spells.reduce((n,id)=>n+MAGIC[id].cost,0)))return false;
 return !approachState().used[currentEvent+':'+c.id]&&choiceAllowed(c)&&canPay(c.effects);}
function chooseEventApproach(index){
 const c=EVENTS[currentEvent]?.approaches?.[index];
 if(!c||battle||hasBattleAftermath()||choiceResult||pendingLoot.length||hasLooseGoods()||encounterShop?.refused||!approachAvailable(c))return false;
 return withThomasChoice(()=>chooseEvent(-1,null,false,c));
}
function renderEventApproaches(root){
 if(player.dead||battle||choiceResult||pendingLoot.length||hasLooseGoods()||encounterShop?.refused||hasBattleAftermath())return;
 const choices=EVENTS[currentEvent]?.approaches||[];
 const available=choices.map((c,i)=>({c,i})).filter(({c})=>approachAvailable(c));if(!available.length)return;
 const group=document.createElement('div');group.className='event-approaches';
 for(const {c,i}of available)group.append(button((c.conditions?.magic||[]).map(id=>MAGIC[id].name+" (MP "+MAGIC[id].cost+") / ").join("")+c.text,()=>chooseEventApproach(i),false,c));
 root.append(group);
}
function renderBattleApproaches(root){
 if(!battle||battle.started||battle.eventApproachPrepared)return;
 const hero=battle.actors.find(a=>a.player);if(!hero||hero.current.sp<2)return;
 for(const c of CONTENT_DATA.settings.eventExpansion.combatApproaches){if(!branchConditionsMet(c))continue;
  root.append(button(c.text,()=>{
   if(!battle||battle.started||battle.eventApproachPrepared||!branchConditionsMet(c)||hero.current.sp<2)return;
   battle.eventApproachPrepared=true;hero.current.sp-=2;player.current.sp=hero.current.sp;
   addStatus(hero,{id:'stat',key:c.stat,amount:c.amount,turns:3,stacks:1});appendEventStory('response',c.resultText);render();
  }));
 }
}
function appearancePointCost(a={}){
 const cfg=CONTENT_DATA.settings.appearanceCosts||{},p=FaceRig.phenotype(a);let total=0;
 for(const [key,prices]of Object.entries(cfg.fields||{})){
  if(key==='skin'&&a.skin===p.skin||key==='pupil'&&a.pupil===p.pupil)continue;
  total+=prices[a[key]]||0;
 }
 const baseline={...a};delete baseline.faceAccessories;const natural=new Set(FaceRig.plan(baseline).map(l=>l.id));
 for(const id of a.faceAccessories||[])if(!natural.has(id))total+=cfg.accessories?.[id]||0;
 return total;
}
function appearancePricedOptions(key,values){const cfg=CONTENT_DATA.settings.appearanceCosts?.fields?.[key]||{},p=FaceRig.phenotype(draft);return values.map(value=>{const n=key==='skin'&&value===p.skin||key==='pupil'&&value===p.pupil?0:cfg[value]||0;return[value,value+(n?" / -"+n:'')];});}
// Local clues lead back into play after three further encounters, without replacing travel/locked jobs.
function discoverApproachFollowup(){
 const candidates=Object.entries(EVENTS).filter(([id,e])=>id!==currentEvent&&e.conditions?.eventFlagsLocal?.length&&eventEligible(e)&&e.conditions.eventFlagsLocal.every(flag=>player.eventCount-(approachState().flags[flag]?.eventCount??Infinity)>=3));
 candidates.sort((a,b)=>Math.min(...a[1].conditions.eventFlagsLocal.map(id=>approachState().flags[id].eventCount))-Math.min(...b[1].conditions.eventFlagsLocal.map(id=>approachState().flags[id].eventCount))||a[0].localeCompare(b[0]));
 if(!candidates.length)return false;
 if(!arrive(candidates[0][0],{keepChanges:true}))return false;render();return true;
}

// A shared clue can come from different actions. Only recall a specific past
// incident when its origin was actually recorded; old saves use neutral prose.
function followupContextOpening(id){
 const flag=EVENTS[id]?.conditions?.eventFlagsLocal?.[0],origin=flag&&approachState().flags[flag]?.sourceEvent;
 if(id==='wheelwrightReturn'&&['helper','overturnedCart'].includes(origin))return '길에서 다시 만난 수레에 당신이 손을 보탰던 흔적이 남아 있었다. 받침 옆으로 새 치수가 적혔다. 주인이 그 자리를 가리키며 다음 수리를 함께 봐 달라고 했다. 끝난 일이 다른 작업의 시작이 되어 있었다.';
 if(id==='physicianReturn'&&['wanderingDoctor','doctorStein','injuredGuard','injuredGuardAfter'].includes(origin))return '앞서 상태를 살피던 일과 이어지는 쪽지가 의사에게서 왔다. 관찰한 변화와 당신이 설명한 증상이 다른 줄에 적혀 있었다. 다시 비교할 때가 된 기록이었다.';
 return null;
}
