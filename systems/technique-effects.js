"use strict";
function artAPCost(skill){return skill.apCost||100;}
function finishTechnique(actor,skill,landed=false){
 if(landed&&skill.apRefund)actor.ap=Math.min(actorAPMax(actor),actor.ap+skill.apRefund);
 for(const spec of skill.selfStatuses||[])addStatus(actor,spec);
 for(const id of skill.cleanseSelf||[]){const s=actor.statuses.find(s=>s.id===id&&!s.permanent);if(s){s.stacks--;if(s.stacks<=0)actor.statuses=actor.statuses.filter(x=>x!==s);}}
}
function techniqueDamageMultiplier(actor,target,skill){
 let ratio=1;
 if(skill.comboWith&&hasStatus(skill.comboWith==='parryMomentum'?actor:target,skill.comboWith))ratio*=skill.comboMultiplier||1;
 if(skill.executeBelow&&target.current.hp<=effective(target).hp*skill.executeBelow)ratio*=2;
 return ratio;
}
function hitTechniqueEffects(actor,target,skill){
 if(skill.manaSiphon){const gain=Math.floor(target.current.mp*skill.manaSiphon);actor.current.mp=Math.min(effective(actor).mp,actor.current.mp+gain);}
 if(skill.dispelBuffs)target.statuses=target.statuses.filter(s=>s.permanent||!BATTLE_STATUSES[s.id]?.beneficial);
 if(skill.breakGuard){target.guarding=false;target.guardProfile=null;}
 for(const [key,ratio]of Object.entries(skill.resourceDrain||{}))if(['sp','mp'].includes(key))target.current[key]=Math.max(0,Math.floor(target.current[key]*(1-ratio)));
 if(skill.consumeCombo&&skill.comboWith){const owner=skill.comboWith==='parryMomentum'?actor:target;owner.statuses=owner.statuses.filter(s=>s.id!==skill.comboWith);}
}
