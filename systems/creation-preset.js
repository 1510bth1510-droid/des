"use strict";

// Creation choices are separate from the current adventure and its save slot.
const CREATION_PRESET_KEY='distortio.creation-preset.v1';
function creationPresetStatus(text){$('creation-preset-status').textContent=text;}
function creationPresetDraft(value){
 if(!value||typeof value!=='object'||Array.isArray(value))throw Error('설정 형식이 올바르지 않습니다.');
 const next=newDraft();
 const strings=['name','gender','hair','hairStyle','pupil','eyes','eyeShape','skin','beast','background','undead','handedness','orientation','goal'];
 for(const key of strings){if(typeof value[key]!=='string'||value[key].length>100)throw Error('저장된 '+key+' 항목을 확인할 수 없습니다.');next[key]=value[key];}
 next.name=next.name.slice(0,20);
 for(const key of ['height','startingAge']){if(!Number.isFinite(value[key]))throw Error('키 또는 나이가 올바르지 않습니다.');next[key]=value[key];}
 for(const key of ['races','traits','sideGoals']){if(!Array.isArray(value[key])||value[key].length>300||value[key].some(v=>typeof v!=='string'))throw Error('선택 목록이 올바르지 않습니다.');next[key]=[...new Set(value[key])];}
 const has=(db,id)=>typeof id==='string'&&Object.hasOwn(db,id);
 if(next.races.some(id=>!has(RACES,id)||RACES[id].parentRace)||next.traits.some(id=>!has(TRAITS,id))||next.sideGoals.some(id=>!has(SIDE_GOALS,id))||!has(GOALS,next.goal)||!has(CONTENT_DATA.tables.backgrounds,next.background))throw Error("현재 버전에 없는 종족 / 특성 / 목표가 들어 있습니다.");
 if(!['여성','남성'].includes(next.gender)||!HANDEDNESS_OPTIONS.includes(next.handedness)||!['opposite','same','both','none'].includes(next.orientation))throw Error('성별 또는 성향 설정이 올바르지 않습니다.');
 if(!COLORS.includes(next.hair)||!COLORS.includes(next.eyes)||!appearanceChoices('skinColors').includes(next.skin)||!appearanceChoices('hairStyles').includes(next.hairStyle)||!appearanceChoices('pupils').includes(next.pupil)||!Object.hasOwn(FaceRig.eyes,next.eyeShape))throw Error('현재 버전에 없는 외모가 들어 있습니다.');
 if(value.startingRegion!==null&&!has(REGIONS,value.startingRegion))throw Error('현재 버전에 없는 출발 지역입니다.');
 next.startingRegion=value.startingRegion;
 next.subraceSelections={};for(const [parent,ids]of Object.entries(value.subraceSelections||{})){if(!has(RACES,parent)||!Array.isArray(ids)||ids.some(id=>!has(RACES,id)||RACES[id].parentRace!==parent))throw Error('아종 혼혈 설정이 올바르지 않습니다.');next.subraceSelections[parent]=[...new Set(ids)];}
 next.appearanceCategories=Array.isArray(value.appearanceCategories)?value.appearanceCategories.filter(id=>['hair','eyes','skin','ear','horn','tattoo','scale','fur','wings'].includes(id)):undefined;
 next.subraces={};
 if(!value.subraces||typeof value.subraces!=='object'||Array.isArray(value.subraces))throw Error('아종 설정이 올바르지 않습니다.');
 for(const [parent,id]of Object.entries(value.subraces)){if(!has(RACES,parent)||!has(RACES,id)||RACES[id].parentRace!==parent)throw Error('현재 버전에 없는 아종입니다.');next.subraces[parent]=id;}
 if(value.subrace!==null&&!has(RACES,value.subrace))throw Error('현재 버전에 없는 아종입니다.');next.subrace=value.subrace;
 next.startItems={};
 if(!value.startItems||typeof value.startItems!=='object'||Array.isArray(value.startItems))throw Error('시작 물품 목록이 올바르지 않습니다.');
 for(const [id,on]of Object.entries(value.startItems)){if(!has(originConfig().items,id)||typeof on!=='boolean')throw Error('현재 버전에 없는 시작 물품입니다.');next.startItems[id]=on;}
 next.hybridMode=next.races.length>1;
 next.faceAccessoriesAuto=value.faceAccessoriesAuto!==false;
 for(const key of ['cheekFur','furryMuzzle'])if(value[key]!==undefined){if(typeof value[key]!=='boolean')throw Error('털과 주둥이 설정이 올바르지 않습니다.');next[key]=value[key];}
 if(value.faceAccessories!==undefined){if(!Array.isArray(value.faceAccessories)||value.faceAccessories.length>100||value.faceAccessories.some(v=>typeof v!=='string'||!FaceRig.allowedAccessories(next).includes(v)))throw Error('현재 혈통에 맞지 않는 외모 장식입니다.');next.faceAccessories=[...new Set(value.faceAccessories)];}
 if(value.customPortrait!==undefined){if(!validCustomPortrait(value.customPortrait))throw Error('초상 이미지가 올바르지 않습니다.');next.customPortrait=value.customPortrait;}
 if(value.faceWings!==undefined){if(!Array.isArray(value.faceWings)||value.faceWings.some(id=>!['angel','demon','eagle'].includes(id)))throw Error('날개 설정이 올바르지 않습니다.');next.faceWings=[...new Set(value.faceWings)];}
 next.wingColors={};
 for(const [id,color]of Object.entries(value.wingColors||{})){if(!['angel','demon','eagle'].includes(id)||!['검정','흰색','갈색'].includes(color))throw Error('날개 색상이 올바르지 않습니다.');next.wingColors[id]=color;}
 for(const id of next.traits){const t=TRAITS[id];if(!t.requires.every(x=>next.traits.includes(x))||t.excludes.some(x=>next.traits.includes(x)))throw Error('선행 조건이나 충돌하는 특성을 다시 확인해야 합니다.');}
 // A saved ancestry must not reset the player's saved skin, pupil or accessories.
 next.faceAncestry=JSON.stringify([next.races,selectedRaceParents(next)]);
 return next;
}
function saveCreationPreset(){
 if($('creator-screen').hidden||libraryScene!==10&&libraryScene!==null)return false;
 try{const saved=creationPresetDraft(draft);localStorage.setItem(CREATION_PRESET_KEY,JSON.stringify({version:1,draft:saved}));creationPresetStatus('저장됨.');return true;}
 catch(e){creationPresetStatus('저장 실패: '+(e?.message||'저장 공간 오류.'));return false;}
}
function loadCreationPreset(){
 if($('creator-screen').hidden||libraryScene!==10&&libraryScene!==null)return false;
 try{const raw=localStorage.getItem(CREATION_PRESET_KEY);if(!raw){creationPresetStatus('저장된 설정 없음.');return false;}if(raw.length>2200000)throw Error('저장된 설정이 너무 큽니다.');const saved=JSON.parse(raw);if(saved?.version!==1)throw Error('지원하지 않는 설정 버전입니다.');const next=creationPresetDraft(saved.draft);draft=next;renderCreator();
 const warnings=[];if(!draft.races.length)warnings.push('종족 미선택');if(draftCost()>meta.bank)warnings.push('잔여 인과 부족');if(!validStartingPossessions())warnings.push('가방 용량 초과');
 creationPresetStatus('불러옴.'+(warnings.length?' '+warnings.join(" / "):''));return true;
 }catch(e){creationPresetStatus('불러오기 실패: '+(e?.message||'저장 공간 오류.'));return false;}
}
