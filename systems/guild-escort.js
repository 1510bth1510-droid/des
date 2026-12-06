'use strict';
function plantEncounterText(){const id=player.newLife.plant;return player.ecologyKnowledge&&GOODS[id]?'길가에서 '+GOODS[id].name+((GOODS[id].name.charCodeAt(GOODS[id].name.length-1)-44032)%28?'이':'가')+' 눈에 들어옵니다.':'길가에서 낯선 식물이 눈에 들어옵니다.';}
function refreshPlantObservation(){const id=player.newLife.plant;if(!GOODS[id])return;const story=ensureEventStory();const first=story.entries.find(e=>e.kind==='narrative');if(first)first.text=plantEncounterText();if(player.ecologyKnowledge){if(id!=='plant_oblivionTree')recordPlant(id);const description=GOODS[id].description;if(description&&!story.entries.some(e=>e.text===description))story.entries.push({kind:'response',text:description});}story.revision++;}
function finishPrisonEscort(){const p=player.prison;if(!p)return;const from=jurisdiction();delete p.escort;p.releaseAt=player.elapsedHours+(p.sentenceHours??Math.ceil(Math.max(0,getStats().up)*8));delete p.sentenceHours;movePlayerToRegion(p.town);player.location='prison';if(!player.visited.includes(p.town))player.visited.push(p.town);if(!player.openContinents.includes(REGIONS[p.town].continent))player.openContinents.push(REGIONS[p.town].continent);syncLocalWarrants(from);arrive('prisonCell',{keepLocation:true});}
function advancePrisonEscort(){
 const p=player.prison,e=p?.escort;if(!e||currentEvent!=='prisonEscort'||battle||player.dead)return;
 if(!e.remaining){finishPrisonEscort();render();return;}
 e.remaining--;e.step++;const roll=Math.floor(Math.random()*4);let text;
 spendTime(1,1);if(player.dead||player.prison!==p)return;
 if(roll===0){text='길가의 사람들이 당신을 알아보려 고개를 돌렸다. 지나친 뒤에도 시선이 따라붙었다. 경비병들은 걸음을 늦추지 않았다.';changeSanity(-1,'coercion');}
 else if(roll===1){const parts=Object.keys(player.body.parts).filter(id=>player.body.parts[id].hp>0);const part=pick(parts);text='행렬 밖에서 날아온 돌이 '+BODY_PARTS[part]+'에 맞았다. 주위에서 짧은 소란이 났지만 던진 사람을 붙잡는 손은 없었다. 당신은 상처를 남긴 채 호송의 보폭을 따라야 했다.';damageWithCause({kind:'environment',event:'죄수 호송 중 구경꾼이 던진 돌'},()=>damagePart(player,part,1));checkDeath();if(!player.dead)changeSanity(-1,'coercion');}
 else if(roll===2)text='길가의 움직임이 행렬을 비켜 갔다. 당신에게 말을 걸거나 다가오는 사람은 없었다. 정해진 길을 한 구간 더 지났다.';
 else{text='구경꾼들이 몰려와 호송 행렬에 걸음을 맞췄다. 이름을 모르는 얼굴들이 당신을 보며 말을 주고받았다. 피할 수 없는 거리가 한동안 이어졌다.';changeSanity(-3,'coercion');}
 if(player.dead||player.prison!==p)return;
 arrive('prisonEscort',{keepLocation:true});const story=ensureEventStory();story.entries=[{kind:'narrative',text}];story.revision++;render();
}
function skipPrisonEscort(){const escort=player.prison?.escort;if(!escort||currentEvent!=='prisonEscort'||battle||player.dead)return;let budget=escort.remaining+1;while(budget-->0&&player.prison?.escort===escort&&currentEvent==='prisonEscort'&&!battle&&!player.dead)advancePrisonEscort();}
function renderPrisonEscort(root){const e=player.prison.escort;root.append(paragraph(REGIONS[player.prison.town].name+' 감옥까지 '+e.remaining+'구간'),button(e.remaining?'걷기':'감옥에 들어간다',advancePrisonEscort,false,{forcedProgress:true}),button('호송 건너뛰기',skipPrisonEscort,!e.remaining,{forcedProgress:true}));}
function guildRecruitRecords(){
 const guild=player.guild;if(!guild.registered)return [];
 const rank=adventurerRank(),day=timeInfo().day,book=guild.recruits||={},key=player.region+':'+player.location;
 if(!book[key]||book[key].day!==day||book[key].rank!==rank){const rules=CONTENT_DATA.settings.guildRecruitment,target=Math.round(rules.rankPower[rank]*clamp(1+player.fame/rules.fameDivisor,rules.minimumFameFactor,rules.maximumFameFactor));book[key]={day,rank,candidates:['guard','healer'].filter(id=>ALLIES[id]).map(type=>({type,target,used:false}))};}
 return book[key].candidates;
}
function guildRecruitActor(record){
 const base=ALLIES[record.type];let low=.05,high=100,actor;
 for(let i=0;i<15;i++){const factor=(low+high)/2,stats=Object.fromEntries(Object.entries(base.stats).map(([k,n])=>[k,['up','inventorySlots','magicSlots','artSlots'].includes(k)?n:Math.max(k==='magicPower'?0:1,Math.round(n*factor))]));actor=makeActor({...base,stats},'ally',0);if(combatPower(actorEquippedStats(actor),actor)<record.target)low=factor;else high=factor;}
 return actor;
}
function guildRecruit(slot){
 if(currentEvent!=='guildHall'||areaAt(player.region,player.location)?.kind!=='guild'||!player.guild.registered||battle||player.dead||player.allies.length>=MAX_COMPANIONS||playerFlag('loneWalker',false))return;
 const record=guildRecruitRecords()[slot];if(!record||record.used)return;const actor=guildRecruitActor(record),index=player.allies.length;player.allies.push(record.type);saveCompanion(index,actor);record.used=true;notify(actor.name+'이 동료로 합류했습니다.');render();
}
function renderGuildRecruits(root){
 if(!player.guild.registered){root.append(paragraph('모험가 등록 필요.'));return;}
 const box=document.createElement('details'),summary=document.createElement('summary');summary.textContent='동료 모집';box.append(summary,paragraph("지원자 / 매일 갱신"));
 guildRecruitRecords().forEach((record,slot)=>{const actor=guildRecruitActor(record);box.append(paragraph(actor.name+" / 전투력 "+combatPower(actorEquippedStats(actor),actor)),paragraph(Object.entries(actor.stats).filter(([k])=>['hp','sp','mp','str','dex','agi','def','magicPower'].includes(k)).map(([k,n])=>(STAT_DEFS[k]?.label||k)+' '+n).join(" / ")),button(record.used?'이미 합류한 지원자':'동료로 모집하기',()=>guildRecruit(slot),record.used||player.allies.length>=MAX_COMPANIONS||playerFlag('loneWalker',false)));});root.append(box);
}
function validateEscortRecruitment(p){
 if(p.prison?.sentenceHours!==undefined&&(!Number.isFinite(p.prison.sentenceHours)||p.prison.sentenceHours<0))throw Error('호송 형기 오류');
 const e=p.prison?.escort;if(e&&(!REGIONS[e.origin]||![e.total,e.remaining,e.step].every(n=>Number.isSafeInteger(n)&&n>=0)||e.total!==e.remaining+e.step))throw Error('호송 기록 오류');
 for(const r of Object.values(p.guild?.recruits||{}))if(!Number.isInteger(r.day)||r.day<0||![1,2,3,4,5].includes(r.rank)||!Array.isArray(r.candidates)||r.candidates.length>2||r.candidates.some(c=>!['guard','healer'].includes(c.type)||!Number.isFinite(c.target)||c.target<1||c.target>3750||typeof c.used!=='boolean'))throw Error('길드 모집 기록 오류');
}
