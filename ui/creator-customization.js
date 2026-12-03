'use strict';
const APPEARANCE_GROUPS={hair:'머리와 털',eyes:'눈',skin:'피부',ear:'귀',horn:'뿔',tattoo:'문신',scale:'비늘',fur:'주둥이와 볼털',wings:'날개'};
function creatorAppearanceCards(card){
 const source=[...$('appearance-options').children],groups={hair:source.slice(1,3),eyes:source.slice(3,6),skin:source.slice(6,7)};
 for(const node of [...$('portrait-options').children]){const group=node.dataset.appearanceGroup;if(group)(groups[group]||=[]).push(node);}
 if(!Array.isArray(draft.appearanceCategories)){const p=FaceRig.phenotype(draft);draft.appearanceCategories=['hair','eyes','skin','ear',...Object.keys(FaceRig.accessoryGroups).filter(k=>k!=='ear'&&(draft.faceAccessories||[]).some(id=>Object.values(FaceRig.accessoryGroups[k]).includes(id.slice(4)))),...(p.fur?['fur']:[]),...(p.wings.length?['wings']:[])];}
 const cards=draft.appearanceCategories.filter(id=>APPEARANCE_GROUPS[id]).map(id=>{
  const remove=button('x',()=>{draft.appearanceCategories=draft.appearanceCategories.filter(k=>k!==id);draft.faceAccessoriesAuto=false;if(FaceRig.accessoryGroups[id])draft.faceAccessories=draft.faceAccessories.filter(x=>!Object.values(FaceRig.accessoryGroups[id]).includes(x.slice(4)));if(id==='hair')draft.hairStyle='대머리';if(id==='fur'){draft.cheekFur=false;draft.furryMuzzle=false;}if(id==='wings')draft.faceWings=[];renderCreator();});remove.className='appearance-remove';remove.setAttribute('aria-label',APPEARANCE_GROUPS[id]+' 카테고리 삭제');
  const box=card(APPEARANCE_GROUPS[id],remove,...(groups[id]||[]));box.className+=' appearance-group-card';return box;
 });
 const available=Object.keys(APPEARANCE_GROUPS).filter(id=>!draft.appearanceCategories.includes(id));
 if(available.length){const select=document.createElement('select');select.setAttribute('aria-label','추가할 외모 카테고리');for(const id of available){const option=document.createElement('option');option.value=id;option.textContent=APPEARANCE_GROUPS[id];select.append(option);}select.value=available[0];const add=button('+',()=>{const id=select.value;draft.appearanceCategories.push(id);if(id==='hair'&&draft.hairStyle==='대머리')draft.hairStyle='단발';if(id==='fur'){draft.cheekFur=true;draft.furryMuzzle=true;}if(id==='wings')draft.faceWings=FaceRig.phenotype(draft).wings.length?FaceRig.phenotype(draft).wings:['angel'];renderCreator();});add.setAttribute('aria-label','외모 카테고리 추가');cards.push(card('외모 카테고리 추가',select,add));}
 return cards;
}
function creatorSubtypePages(card,batch){
 const pages=[];
 for(const parent of draft.races){const children=raceChildren(parent);if(!children.length)continue;const selected=selectedRaceParents({...draft,races:[parent]});
  const cards=children.map(([id,r])=>{const action=button(r.name,()=>{const before=selectedRaceParents({...draft,races:[parent]}),next=before.includes(id)?before.filter(x=>x!==id):[...before,id];if(!next.length)return;draft.subraceSelections={...draft.subraceSelections,[parent]:next};draft.subraces[parent]=next[0];draft.subrace=draft.races.length===1?next[0]:null;draft.beast=RACES[next[0]].shortName||RACES[next[0]].name;renderCreator();});action.setAttribute('aria-pressed',String(selected.includes(id)));return card(r.name,paragraph(r.description||'','trait-description'),action);});
  for(const page of batch(cards,RACES[parent].name+' 아종 / 복수 선택 시 혼혈')){page.subtypeParent=parent;pages.push(page);}
 }
 return pages;
}
function decorateCyoaCard(card,section){
 if(card.dataset.cyoaReady)return;
 const action=[...card.children].find(n=>n.tagName==='BUTTON'&&!n.className?.includes('appearance-remove'));
 if(!action||card.className.includes('appearance-group-card')||card.querySelector?.('input,select,textarea'))return;
 card.dataset.cyoaReady='true';card.className+=' cyoa-card';
 let title=[...card.children].find(n=>n.tagName==='H4'),image=[...card.children].find(n=>n.tagName==='IMG');
 const parts=action.textContent.split(' / ');if(!title){title=document.createElement('h4');title.textContent=parts[0];}
 if(!image){image=document.createElement('img');image.src=section===5?'assets/equipment.png':section===6?'assets/world_map_1.png':card.dataset.traitId?'assets/inventory.png':'assets/gender-'+(draft.gender==='남성'?'male':'female')+'.png';image.alt='';image.dataset.sharedArtwork='true';}
 image.className='cyoa-card-image';
 const rest=[...card.children].filter(n=>n!==title&&n!==image&&n!==action);
 if(parts.length>1&&!rest.some(n=>n.tagName==='P'&&!n.className?.includes('trait-category')))rest.push(paragraph(parts.slice(1).join(' / '),'trait-description'));
 action.className+=' cyoa-card-action';card.replaceChildren(image,title,...rest,action);
 card.setAttribute('role','button');card.tabIndex=action.disabled?-1:0;card.setAttribute('aria-disabled',String(!!action.disabled));card.setAttribute('aria-pressed',action.getAttribute?.('aria-pressed')||'false');card.setAttribute('aria-label',title.textContent);
 const choose=e=>{if(e.target?.closest?.('input,select,textarea,a,button'))return;if(!action.disabled)action.click();};card.addEventListener('click',choose);card.addEventListener('keydown',e=>{if(e.target!==card||!['Enter',' '].includes(e.key))return;e.preventDefault();if(!action.disabled)action.click();});
}
