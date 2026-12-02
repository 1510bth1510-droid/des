'use strict';
function rememberRegrowth(actor,part){
 const delay=flagValue(actor,'limbRegrowthHours',0);if(!delay||vitalParts(actor).includes(part)||congenitalParts(actor).has(part))return;
 const owner=garmentOwner(actor);(owner.regrowthDue||={})[part]??=player.elapsedHours+delay;
}
function tickSuperRegeneration(actor){
 const owner=garmentOwner(actor),delay=flagValue(actor,'limbRegrowthHours',0);if(!delay||actor.current.hp<=0||actor.body?.fatal)return;
 const due=owner.regrowthDue||={};
 for(const part of missingParts(actor))rememberRegrowth(actor,part);
 const rank=part=>/Shoulder/.test(part)?0:/Arm|Leg/.test(part)?1:/Hand|Foot/.test(part)?2:3;
 for(const part of Object.keys(due).sort((a,b)=>rank(a)-rank(b))){
  if(!missingParts(actor).has(part)&&actor.body?.parts[part]?.hp>0){delete due[part];continue;}
  if(due[part]<=player.elapsedHours&&!vitalParts(actor).includes(part)&&!congenitalParts(actor).has(part)&&restoreBodyPart(actor,part))delete due[part];
 }
}
