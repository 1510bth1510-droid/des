const {create,assert}=require('./harness.cjs');
const data=require('../data/content.json');
for(const stage of [0,2,3,4,5,6,11,12,13,14,15,16,17,18,19,20,21,22,23,24,25,26,27,28])create().run(`
 showCreator();openLibraryScene(${stage});assert(!$('library-skip-controls').hidden);$('library-skip').fire('click');assert.equal(libraryScene,10);assert($('creator-appearance-page').hidden);assert($('creator-race-page').hidden);assert.equal($('creator-screen').dataset.book,'true');assert(!$('creator-points').hidden);assert($('library-skip-controls').hidden);assert.equal(draft.races.length,0);assert($('create-button').disabled);assert($('appearance-options').children.some(x=>x.children[0].textContent==='성별'));assert(!hasRun);
`);
const h=create();h.run(`
 showCreator();draft=newTestDraft();draft.races=['celestial','demon'];renderCreator();draft.skin='흰색';draft.eyes='빨강';draft.hair='흰색';draft.eyeShape='처진';draft.faceAccessoriesAuto=false;draft.faceAccessories=['acc_Tatoo'];
 // Use an actual permitted accessory, not an asset filename guess.
 draft.faceAccessories=FaceRig.allowedAccessories(draft).filter(x=>x.includes('Horn')).slice(0,1);
 draft.traits=['longevity'];draft.startItems={crackedWatch:true,flint:true};draft.name='보관검사';draft.startingAge=28;draft.wingColors={angel:'검정'};renderCreator();openLibraryScene(10);
 const selected=JSON.stringify(draft),bank=meta.bank,live=JSON.stringify(player);assert(saveCreationPreset(),$('creation-preset-status').textContent);globalThis.savedRaw=localStorage.getItem(CREATION_PRESET_KEY);globalThis.savedDraft=JSON.parse(savedRaw).draft;
 draft=newTestDraft();assert(loadCreationPreset(),$('creation-preset-status').textContent);for(const k of ['races','skin','eyes','hair','eyeShape','traits','startItems','faceAccessories','wingColors','height','startingAge','name'])assert.equal(JSON.stringify(draft[k]),JSON.stringify(savedDraft[k]),k);assert.equal(meta.bank,bank);assert.equal(JSON.stringify(player),live);assert(!hasRun);
 meta.bank=0;draft=newTestDraft();assert(loadCreationPreset());assert($('create-button').disabled);assert($('creation-preset-status').textContent.includes('不足')||$('creation-preset-status').textContent.includes('부족'));
 const before=JSON.stringify(draft);localStorage.setItem(CREATION_PRESET_KEY,'{');assert(!loadCreationPreset());assert.equal(JSON.stringify(draft),before);
 localStorage.setItem(CREATION_PRESET_KEY,JSON.stringify({version:1,draft:{...savedDraft,traits:['removedTrait']}}));assert(!loadCreationPreset());assert.equal(JSON.stringify(draft),before);
 localStorage.setItem(CREATION_PRESET_KEY,JSON.stringify({version:1,draft:{...savedDraft,startItems:{...savedDraft.startItems,travelTent:true,blankNotebook:true,beastToothNecklace:true,wornDice:true,oldDebtBond:true}}}));assert(loadCreationPreset());assert(!validStartingPossessions());assert($('create-button').disabled);assert($('creation-preset-status').textContent.includes('용량 초과'));
 $('creation-preset-edit').fire('click');assert.equal(libraryScene,10);assert.equal(draft.skin,'흰색');
`);
create().run(`showCreator();openLibraryScene(10);meta.bank=10000;for(const id of Object.keys(RACES).filter(id=>!RACES[id].parentRace&&(!RACES[id].raceType||RACES[id].raceType==='normal'))){draft={...newTestDraft(),races:[id]};renderCreator();draft.cheekFur=false;draft.furryMuzzle=false;assert(saveCreationPreset(),id+': '+$('creation-preset-status').textContent);draft=newTestDraft();assert(loadCreationPreset(),id+': '+$('creation-preset-status').textContent);assert.equal(draft.races[0],id);assert.equal(draft.cheekFur,false);assert.equal(draft.furryMuzzle,false);}`);
const fresh=create();fresh.context.raw=h.context.savedRaw;fresh.run(`showCreator();openLibraryScene(10);localStorage.setItem(CREATION_PRESET_KEY,raw);assert(loadCreationPreset());assert.equal(draft.name,'보관검사');`);
create().run(`showCreator();openLibraryScene(10);assert(!loadCreationPreset());assert($('creation-preset-status').textContent.includes('없음'));draft=newTestDraft();renderCreator();localStorage.setItem=()=>{throw Error('공간 부족');};assert(!saveCreationPreset());`);
const scenes=data.settings.libraryIntro.scenes;assert(scenes[12].revealGuide);assert(!JSON.stringify(scenes).includes('인과가 비었'));assert(!JSON.stringify(scenes).includes('장부가 정리'));assert(!JSON.stringify(scenes).includes('조정 비용'));
for(const s of scenes.filter(Boolean))for(const [label]of s.choices)assert(!/[?？]|습니까|까요|“|”/.test(label),label);
for(const [id,e]of Object.entries(data.tables.events))for(const choice of [...e.choices,...(e.approaches||[])])assert(!/[?？]|습니까|까요|^[“"]/.test(choice.text),id+': '+choice.text);
assert.equal(scenes[11].choices.find(c=>c[1]===12)[0],'여자의 정체를 묻는다.');
console.log('PASS: skip all intro/dialogue scenes, sex and race gate, persistent full creation choices, safe preset failures, budget/capacity revalidation, cosmetic preservation, identity question, concealed motive and action choices');
