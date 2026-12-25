"use strict";
// Permanent stats decide acquisition; changing jobs cannot bootstrap another title.
function jobProgressStats(){return {...player.stats};}
function normalizeJobState(){
 if(!JOBS[player.job])player.job='unemployed';
 player.ownedJobs=[...new Set(['unemployed',...(player.ownedJobs||[]).filter(id=>JOBS[id])])];
 if(!player.ownedJobs.includes(player.job))player.job='unemployed';
}
let jobSkillCache=null;
function jobSkillCatalog(){
 const signature=[Object.keys(ARTS).length,Object.keys(MAGIC).length,Object.keys(GOODS).length].join(':');
 if(jobSkillCache?.signature===signature)return jobSkillCache;
 const typeCategory={unarmed:"gauntlet"};for(const g of Object.values(GOODS))if(g.weaponType)typeCategory[g.weaponType]=g.weaponCategory;
 const entries=Object.entries(ARTS).filter(([,a])=>!a.requiredNamed&&a.requiredWeaponType&&a.minStats&&a.grade).map(([id,a])=>({id,grade:a.grade,type:a.requiredWeaponType,category:typeCategory[a.requiredWeaponType]}));
 jobSkillCache={signature,entries,magic:Object.entries(MAGIC).filter(([,skill])=>skill.schoolMagic)};return jobSkillCache;
}
function requiredJobSkills(job){
 if(!job.skillMinGrade)return [];
 const catalog=jobSkillCatalog();
 if(job.skillTable==='magic'){
 const known=new Set(player.knownMagic),filter=([,a])=>a.grade>=job.skillMinGrade&&a.grade<=5;
 if(job.track==='healer')return catalog.magic.filter(e=>filter(e)&&e[1].element==='life').map(([id])=>id);
 const groups=Object.keys(MAGIC_LABELS).map(el=>catalog.magic.filter(e=>filter(e)&&e[1].element===el).map(([id])=>id));
 return groups.sort((a,b)=>a.filter(id=>!known.has(id)).length-b.filter(id=>!known.has(id)).length)[0]||[];
 }
 return catalog.entries.filter(a=>a.grade>=job.skillMinGrade&&a.grade<=5&&(job.weaponTypes?job.weaponTypes.includes(a.type):(job.categories||[]).some(cat=>cat===a.category||cat===a.type))).map(a=>a.id);
}
function namedStatLeaders(keys){
 const result={};
 for(const key of keys){let value=0,names=[];
  for(const [id,n] of Object.entries(NAMED)){
   const live=battle?.actors.find(a=>a.namedId===id),saved=player.namedState?.[id]?.snapshot;
   const raw=(live?.stats||saved?.stats||n.stats||{})[key]||0;
   const amount=Array.isArray(raw)?raw[1]:raw;
   if(amount>value){value=amount;names=[n.name];}else if(amount===value)names.push(n.name);
  }result[key]={value,names};
 }return result;
}
function jobStatus(id){
 const j=JOBS[id];if(!j)return {ready:false,reasons:['없는 직업입니다.']};
 const owned=new Set(player.ownedJobs||[]),stats=jobProgressStats(),reasons=[];
 if(j.npcOnly)reasons.push('NPC의 생활 직업입니다.');
 if(['temporaryTeacher','schoolTeacher'].includes(id)&&(!player.teaching||id==='schoolTeacher'&&!player.teaching.permanent))reasons.push('학교의 채용이 필요합니다.');
 if(foodCareer(id)&&!foodCareerReady(id))reasons.push('식품 분야의 생산 또는 판매 경험이 필요합니다.');
 if(ARTISAN_JOBS.includes(id)&&!artisanJobReady(id)) reasons.push('관련 제작법과 재련법이 필요합니다.');
 for(const prior of j.requires||[])if(!owned.has(prior))reasons.push('선행: '+JOBS[prior].name);
 for(const other of j.excludes||[])if(owned.has(other))reasons.push(JOBS[other].name+'와 양립할 수 없습니다.');
 for(const [k,n] of Object.entries(j.minStats||{}))if((stats[k]||0)<n)reasons.push(STAT_DEFS[k].label+' '+(stats[k]||0)+' / '+n);
 if(id==='magicScholar' && !magicScholarQualified()) reasons.push('한 속성의 1~5급 일반 마법을 모두 익혀야 합니다.');
 const skills=requiredJobSkills(j),known=new Set(j.skillTable==='magic'?player.knownMagic:player.knownArts),missing=skills.filter(s=>!known.has(s));
 if(j.skillMinGrade && !skills.length)reasons.push('해당 등급의 기술 정의가 필요합니다.');
 if(missing.length)reasons.push('필요 기술 '+(skills.length-missing.length)+' / '+skills.length+'개 보유');
 if(j.karmaMax!==undefined&&(stats.up||0)>j.karmaMax)reasons.push('카르마 '+(stats.up||0)+' / '+j.karmaMax+' 이하');
 const leaders=j.highestNamed?namedStatLeaders(Object.keys(j.minStats||{})):{};
 for(const [key,leader] of Object.entries(leaders))if((stats[key]||0)<=leader.value)reasons.push('네임드 최고 '+STAT_DEFS[key].label+' '+leader.value+' 초과 필요');
 return {ready:reasons.length===0,reasons,skills,missing,leaders};
}
function acquireJob(id,manual=false){
 normalizeJobState();if(player.dead||player.ownedJobs.includes(id)||!jobStatus(id).ready||JOBS[id].manualChoice&&!manual)return false;
 player.ownedJobs.push(id);return true;
}
let lastJobProgress='';
function jobProgressKey(){return JSON.stringify([player.runId,player.stats,player.knownArts,player.knownMagic,player.ownedJobs,Object.keys(ARTS).length,Object.keys(MAGIC).length,Object.entries(NAMED).map(([id,n])=>[id,n.stats,player.namedState?.[id]?.snapshot?.stats,battle?.actors.find(a=>a.namedId===id)?.stats])]);}
function updateJobAcquisition(){
 normalizeJobState();if(player.dead)return;
 const progress=jobProgressKey();if(progress===lastJobProgress)return;
 let changed=true;
 while(changed){changed=false;for(const [id,j]of Object.entries(JOBS))if(!j.manualChoice&&acquireJob(id))changed=true;}
 lastJobProgress=jobProgressKey();
}
function claimJob(id){if(battle)return false;const ok=acquireJob(id,true);if(ok){updateJobAcquisition();notify(JOBS[id].name+' 직업을 획득했습니다.');render();}return ok;}
function changeJob(id){normalizeJobState();if(battle||player.dead||!churchReady()||!player.ownedJobs.includes(id)||player.job===id)return false;player.nextJobChange=player.elapsedHours+CHURCH_COOLDOWN;player.job=id;reconcileSizeEquipment();clampResources();checkDeath();render();return true;}
function forceJob(id){if(!JOBS[id])return false;player.ownedJobs||=[];if(!player.ownedJobs.includes(id))player.ownedJobs.push(id);player.job=id;return true;}
function jobFlags(actor){return actor?.player||actor===player?JOBS[player.job]?.flags||{}:JOBS[actor?.job]?.flags||{};}
function openJobChange(){if(battle||player.dead)return;
 if(!churchReady()) {
  if(player.location==='church') return notify('다음 전직 신청까지 '+Math.ceil(Math.max(0,player.nextJobChange-player.elapsedHours)/24)+'일 남았습니다.');
  return notify('전직: 성당');
 }
 updateJobAcquisition();renderJobs(true);$('jobs-dialog').showModal();}
function renderJobs(force=false){
 if(!force&&!$('jobs-dialog').open)return;
 const root=$('jobs-list');root.replaceChildren();
 $('jobs-owned').replaceChildren(...player.ownedJobs.map(id=>button(JOBS[id].name+(player.job===id?" / 선택 중":''),()=>changeJob(id),!!battle||player.dead||!churchReady()||player.job===id)));
 for(const [id,j]of Object.entries(JOBS)){
  const owned=player.ownedJobs.includes(id);if(!owned&&(!j.manualChoice||!jobStatus(id).ready))continue;
  const card=document.createElement('article');card.className='job-card';card.append(paragraph(j.name),paragraph('활성 효과: '+Object.entries(j.bonuses||{}).map(([k,v])=>STAT_DEFS[k].label+' +'+v).join(" / ")));
  card.append(button(owned?player.job===id?'선택 중':'전직':j.name+' 획득',()=>owned?changeJob(id):claimJob(id),!!battle||player.dead||!churchReady()||player.job===id));root.append(card);
 }
}
