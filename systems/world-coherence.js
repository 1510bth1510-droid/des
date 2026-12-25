'use strict';
let damageCause=null;
function damageWithCause(cause,action){const prior=damageCause;damageCause=cause;try{return action();}finally{damageCause=prior;}}
function rememberInjury(entity,part,damage,before){if(!(entity.player||entity===player)||damage<=0)return;player.lastInjury={...(damageCause||{kind:'environment',event:EVENTS[currentEvent]?.title||'환경 피해'}),part,damage,before,remaining:entity.body.parts[part].hp,at:player.elapsedHours,round:battle?.round??null};}
function detailedDeath(reason){
 const actor=battle?.actors.find(a=>a.player)||player,parts=vitalParts(actor).filter(id=>actor.body?.parts[id]?.hp<=0||missingParts(actor).has(id)),injury=player.lastInjury;
 if(parts.length&&injury&&parts.includes(injury.part)&&injury.at===player.elapsedHours){
  const part=BODY_PARTS[injury.part]||injury.part;
  if(injury.kind==='attack')return injury.attacker+"의 \""+injury.skill+"\"에 "+part+' 부위가 파괴되어 사망했습니다.\n'+part+' HP '+injury.before+'에서 '+injury.damage+' 피해를 입었습니다.';
  if(injury.kind==='status')return (injury.source?injury.source+'에게서 받은 ':'')+injury.status+' '+injury.stacks+'스택의 지속 피해로 '+part+' 부위가 파괴되어 사망했습니다.\n'+part+' HP '+injury.before+'에서 '+injury.damage+' 피해를 입었습니다.';
  if(injury.kind==='recoil')return "\""+injury.skill+"\"의 반동으로 "+part+' 부위가 파괴되어 사망했습니다.';
  return (injury.event||reason)+'\n'+part+' 부위가 파괴되었습니다. 받은 피해 '+injury.damage+'입니다.';
 }
 if(parts.length)return reason+'\n파괴되거나 결손된 치명 부위: '+parts.map(id=>BODY_PARTS[id]||id).join(', ')+'.';
 const zero=DEATH_STATS.filter(k=>(actor.player?effective(actor):getStats())[k]<=0);return reason+(zero.length?'\n생존에 필요한 '+zero.map(k=>STAT_DEFS[k]?.label||k).join(', ')+' 수치가 0이 되었습니다.':'');
}
function anatomicalSkillAllowed(actor,skill){
 if(!skill)return false;const parts=actor.body?.parts||{},lost=missingParts(actor),frozen=frozenParts(actor),alive=id=>parts[id]?.hp>0&&!lost.has(id)&&!frozen.has(id),profile=actor.anatomy||ENEMIES[actor.templateId]?.anatomy||{};
 const torsoBite=skill===ARTS.natural_bite&&profile.mouth&&!parts.head&&actor.bodyPlan==='amorphous'&&alive('torso');
 if(skill.requiredPartsAny&&!torsoBite&&!skill.requiredPartsAny.some(alive))return false;
 if(skill.requiredParts&&!skill.requiredParts.every(alive))return false;
 if(skill===ARTS.basic)return profile.hands!==false&&['leftHand','rightHand'].some(part=>alive(part)&&!equippedItems(actor).some(id=>GOODS[id]?.weaponType&&GOODS[id].slots.includes(part)))&&['leftArm','rightArm'].some(alive);
 if(skill.requiredWeaponType==='unarmed')return profile.hands!==false&&['leftHand','rightHand'].some(alive)&&['leftArm','rightArm'].some(alive);
 if(skill.requiredWeaponType&&profile.hands===false&&!actor.mirrorDefense)return false;
 if(skill.requiredAnatomy){const trait=skill.requiredAnatomy;if(profile[trait]===false)return false;if(trait==='wings'&&!['leftWing','rightWing'].some(alive)&&!profile.wings)return false;if(['mouth','eyes'].includes(trait)&&!alive('head'))return false;if(trait==='eyes'&&hasStatus(actor,'blind'))return false;}
 return true;
}
Object.assign(BODY_PARTS,{frontLeftLeg:'왼앞다리',frontRightLeg:'오른앞다리',hindLeftLeg:'왼뒷다리',hindRightLeg:'오른뒷다리'});
BODY_PLANS.amorphous={weights:{torso:100},vital:['torso'],drawing:{torso:[[3,18,15,16],[5,14,11,4]]}};
BODY_PLANS.bivalve={weights:{torso:100},vital:['torso'],drawing:{torso:[[3,15,15,20]]}};
BODY_PLANS.mimicForm={weights:{head:45,neck:10,torso:45},vital:['head','neck','torso'],drawing:{head:[[3,7,15,15]],neck:[[9,22,3,3]],torso:[[5,25,11,13]]}};
BODY_PLANS.serpentine={weights:{head:20,torso:55,tail:25},vital:['head','torso'],drawing:{head:[[14,7,6,6]],torso:[[11,13,7,12],[3,22,12,7]],tail:[[1,29,7,9]]}};
BODY_PLANS.quadruped={weights:{head:14,neck:8,torso:40,frontLeftLeg:8,frontRightLeg:8,hindLeftLeg:8,hindRightLeg:8,tail:6},vital:['head','neck','torso'],drawing:{head:[[15,12,6,8]],neck:[[13,17,4,5]],torso:[[3,20,13,12]],frontLeftLeg:[[13,32,3,10]],frontRightLeg:[[10,32,2,8]],hindLeftLeg:[[3,32,3,10]],hindRightLeg:[[6,32,2,8]],tail:[[1,15,2,12]]}};
BODY_PLANS.wingedBeast={weights:{...Object.fromEntries(Object.entries(BODY_PLANS.quadruped.weights).map(([k,v])=>[k,v*.8])),leftWing:10,rightWing:10},vital:['head','neck','torso'],drawing:{...BODY_PLANS.quadruped.drawing,leftWing:[[0,4,7,15]],rightWing:[[7,4,7,15]]}};
for(const[plan,n]of [['insect',6],['arachnid',8]]){const weights={head:20,torso:50},drawing={head:[[8,6,5,7]],torso:[[6,13,9,20]]};for(let i=1;i<=n;i++){weights['crabLeg'+i]=30/n;drawing['crabLeg'+i]=[[i%2?1:15,15+Math.floor((i-1)/2)*5,5,2]];}BODY_PLANS[plan]={weights,vital:['head','torso'],drawing};}
function identityBook(){return player.identityKnowledge||={people:{},named:{}};}
function npcKey(person){return [person?.region,person?.gender,person?.name].join(':');}
function npcDisplayName(person,role='낯선 사람'){if(!person)return role;return person.publicIdentity||identityBook().people[npcKey(person)]?person.name:role;}
function revealNpcIdentity(person,role){if(!person)return;identityBook().people[npcKey(person)]={name:true,job:true};appendEventStory('response',"\"저는 "+person.name+"입니다.\""+(person.job?' '+JOBS[person.job]?.name+' 일을 한다고 설명합니다.':''));render();}
function namedIdentityKnown(id){return !!identityBook().named[id]||namedJoined(id)||NAMED[id]?.publicIdentity;}
function npcNamedDisplay(id){return namedIdentityKnown(id)?NAMED[id]?.name||'낯선 사람':({stein:'의사',lyra:'모험가',moriel:'특이한 보부상',lily:'웅인 소녀',lukanta:'거인족 거지',zakd:'중갑을 입은 남자',rey:'붙잡힌 사람',sabra:'갇혀 있던 학자',thomas:'낙인투성이 남자',bard:'음유시인',wanderingDoctor:'방랑 의사'})[id]||'낯선 사람';}
function npcNamePattern(name){return new RegExp('(?<![가-힣A-Za-z0-9])'+name.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')+'(?=$|[^가-힣A-Za-z0-9]|에게|에서|으로|한테|님|[은는이가을를의와과도])','g');}
function eventNamesPerson(event,name){return !!event?.text&&npcNamePattern(name).test(event.text);}
function npcNarration(text){
 for(const[id,n]of Object.entries(NAMED)){if(!n.name||namedIdentityKnown(id)||n.name==='방랑 의사')continue;
  if(new RegExp('(?:저는|내 이름은|이름은|이름이)\\s*'+n.name.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')).test(text)){identityBook().named[id]=true;continue;}
  text=text.replace(npcNamePattern(n.name),npcNamedDisplay(id));
 }
 return text;
}
function npcShopRole(shop){return CONTENT_DATA.settings.npcProfessions.shopRoles[shop]||(shop?.startsWith('clothier')?'clothier':'merchant');}
function chooseNpcProfession(){const entries=Object.entries(CONTENT_DATA.settings.npcProfessions.weights);let roll=Math.random()*entries.reduce((s,[,n])=>s+n,0);for(const[id,n]of entries){roll-=n;if(roll<0)return id;}return 'farmer';}
function npcCombatProfession(passerby){
 const base=copy(SOCIAL_NPCS[passerby.kind]||SOCIAL_NPCS.traveler),job=JOBS[passerby.job];if(!job)return base;
 base.job=passerby.job;const tier=Math.min(2,job.tier||1);if(job.track==='civilian'||foodWorker(passerby.job))return base;
 for(const[k,n]of Object.entries(job.minStats||{}))if(Number.isFinite(n))base.stats[k]=Math.max(base.stats[k]||0,n);
 const categories=job.categories||[],weapon=Object.values(CONTENT_DATA.tables.goods).find(g=>g.weaponType&&(job.weaponTypes?.includes(g.weaponType)||categories.includes(g.weaponCategory)));
 if(weapon){base.equipped=['weapon_'+weapon.weaponType];base.arts=Object.keys(ARTS).filter(id=>ARTS[id].requiredWeaponType===weapon.weaponType&&ARTS[id].grade>= (tier===2?2:4)&&!ARTS[id].requiredNamed).slice(0,7);}
 else if(/monk|boxer|fighter/i.test(passerby.job)){base.arts=['basic','kick',...Object.keys(ARTS).filter(id=>ARTS[id].requiredWeaponType==='unarmed'&&ARTS[id].grade>=3).slice(0,5)];}
 if(job.skillTable==='magic'){base.magic=Object.keys(MAGIC).filter(id=>!MAGIC[id].requiredNamed&&MAGIC[id].grade>=(tier===2?3:5)&&MAGIC[id].cost<=base.stats.mp&&(job.track==='healer'?MAGIC[id].action==='heal':MAGIC[id].action==='attack'&&MAGIC[id].element==='none')).slice(0,4);base.traits=[...new Set(base.magic.map(id=>'element_'+MAGIC[id].element).filter(id=>TRAITS[id]))];}
 if(passerby.job==='monk')base.arts=[...(base.arts||[]),'fieldMedicine'];
 base.stats.hp=Math.max(base.stats.hp,80*tier);base.name='행인';return base;
}
