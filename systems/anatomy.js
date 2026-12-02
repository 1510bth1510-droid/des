"use strict";

const BODY_PLANS={
  fish:{weights:{head:18,torso:38,tail:14,tailFin:12,dorsalFin:9,pectoralFin:9},
    vital:['head','torso'],drawing:{head:[[15,18,5,7]],torso:[[6,16,9,11]],tail:[[4,20,2,3]],tailFin:[[0,16,4,11]],dorsalFin:[[9,11,5,5]],pectoralFin:[[10,27,5,5]]}},
  bird:{weights:{head:12,neck:9,torso:31,leftWing:13,rightWing:13,leftLeg:7,rightLeg:7,leftFoot:4,rightFoot:4},
    vital:['head','neck','torso'],drawing:{head:[[8,4,5,6]],neck:[[9,10,3,5]],torso:[[7,15,7,13]],leftWing:[[0,13,7,13]],rightWing:[[14,13,7,13]],leftLeg:[[8,28,2,8]],rightLeg:[[11,28,2,8]],leftFoot:[[5,36,5,3]],rightFoot:[[11,36,5,3]]}}
};
// Variable limbs use stable part IDs so wounds, targeting and saves refer to the same limb.
for(let i=1;i<=32;i++){BODY_PARTS['tentacle'+i]='다리 '+i;BODY_PARTS['crabLeg'+i]='다리 '+i;}
Object.assign(BODY_PARTS,{leftClaw:'왼집게',rightClaw:'오른집게',tailFin:'꼬리지느러미',dorsalFin:'등지느러미',pectoralFin:'가슴지느러미'});
BODY_PLANS.whale={weights:{head:20,torso:44,pectoralFin:10,tail:16,tailFin:10},vital:['head','torso'],drawing:{head:[[15,16,6,10]],torso:[[6,14,9,13]],pectoralFin:[[10,27,4,7]],tail:[[3,18,3,6]],tailFin:[[0,14,3,14]]}};
BODY_PLANS.cephalopod={weights:{head:22,torso:38},vital:['head','torso'],drawing:{head:[[7,3,7,10]],torso:[[5,13,11,10]]}};
BODY_PLANS.crustacean={weights:{head:18,torso:36,leftClaw:13,rightClaw:13},vital:['head','torso'],drawing:{head:[[8,8,5,7]],torso:[[6,15,9,14]],leftClaw:[[0,3,5,10],[3,12,3,6]],rightClaw:[[16,3,5,10],[15,12,3,6]]}};
BODY_PLANS.merfolk={weights:{...Object.fromEntries(Object.entries(PART_WEIGHTS).filter(([id])=>!['leftLeg','rightLeg','leftFoot','rightFoot','tail'].includes(id))),tail:14,tailFin:6},vital:[...VITAL_BODY_PARTS]};
function actorBodyPlan(entity) {
 return entity?.bodyPlan || entity?.body?.plan || 'humanoid';
}
function bodyLimbCount(entity){
 const n=entity&&typeof entity==='object'?(entity.limbCount??entity.body?.limbCount):null;
 return Math.max(1,Math.min(32,Number.isSafeInteger(n)?n:8));
}
function bodyPlanDefinition(entity,count){
 const plan=typeof entity==='string'?entity:actorBodyPlan(entity),base=BODY_PLANS[plan];
 if(!base)return {weights:PART_WEIGHTS,vital:VITAL_BODY_PARTS};
 if(!['cephalopod','crustacean','insect','arachnid'].includes(plan))return base;
 const n=bodyLimbCount(typeof entity==='string'?{bodyPlan:plan,limbCount:count}:entity),weights=Object.fromEntries(Object.entries(base.weights).filter(([k])=>!k.startsWith('crabLeg'))),drawing=Object.fromEntries(Object.entries(base.drawing).filter(([k])=>!k.startsWith('crabLeg')));
 for(let i=1;i<=n;i++){
  const id=(plan==='cephalopod'?'tentacle':'crabLeg')+i;
  weights[id]=(plan==='cephalopod'?40:20)/n;
  drawing[id]=plan==='cephalopod'?[[1+(i-1)*19/n,23,Math.max(.3,19/n*.6),18-(i%3)*2]]:[[(i%2)?1:15,19+Math.floor((i-1)/2)*Math.min(3,21/Math.ceil(n/2)),5,1.2]];
 }
 return {...base,weights,drawing};
}
function bodyDrawing(entity){
 const plan=actorBodyPlan(entity);
 return plan==='merfolk'?{...Object.fromEntries(Object.entries(BODY_DRAWING).filter(([id])=>!['leftLeg','rightLeg','leftFoot','rightFoot','tail'].includes(id))),tail:[[7,28,7,10],[8,38,5,3]],tailFin:[[4,41,13,3]]}:bodyPlanDefinition(entity).drawing||BODY_DRAWING;
}
function vitalParts(entity) {
  if (drugBenefitActive(entity,'necrogen')) return ['head'];
  const traits=entity.player || entity===player ? player.traits : entity.traits || [];
  const normal=traits.includes('teratoma')?[]:bodyPlanDefinition(entity).vital;
  return [...new Set([...normal,...traits.filter(id=>id.startsWith('weakPart_')).map(id=>id.slice(9))])];
}
function phoenixRecoverPart(actor,id) {
  if (bodyRecoveryBlocked(actor)) return;
  const part=actor.body.parts[id];
  if (!part) return;
  part.hp=part.max;
  actor.body.fatal=false;
  actor.missing=actor.missing.filter(key=>key!==id);
  log(actorName(actor)+'의 '+BODY_PARTS[id]+' 부위가 불꽃 속에서 재생됩니다.');
}
function phoenixDestruction(actor,id) {
  if (!battle || actor.templateId!=='phoenix') return false;
  if (!vitalParts(actor).includes(id)) {
    (actor.phoenixRegrowth ||= {})[id]=battle.round+2;
    return false;
  }
  if (actor.phoenixReborn) return false;
  actor.phoenixReborn=true;
  phoenixRecoverPart(actor,id);
  log('피닉스가 단 한 번, 잿더미에서 되살아납니다.');
  return true;
}
function tickPhoenix(actor) {
  for (const [id,due] of Object.entries(actor.phoenixRegrowth || {})) {
    if (due>battle.round) continue;
    delete actor.phoenixRegrowth[id];
    phoenixRecoverPart(actor,id);
  }
}

function migrateAquaticBody(actor){
 const source=ENEMIES[actor.templateId];
 if(actor.templateId==='phoenix')actor.bodyPlan='phoenix';
 if(source?.bodyPlan && actor.bodyPlan==='fish' && ['cephalopod','whale','merfolk','crustacean'].includes(source.bodyPlan)){
  actor.bodyPlan=source.bodyPlan;actor.limbCount=source.limbCount;
 }
 if(actor.body){syncBodyMax(actor,actor.body.maxTotal);actor.missing=(actor.missing||[]).filter(id=>Object.hasOwn(actor.body.parts,id));phoenixGround(actor);}
}
