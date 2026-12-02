const {create,assert,fs}=require('./harness.cjs'),rig=require('../shared/face-rig'),Rules=require('../shared/item-spec');
const layers=a=>rig.plan(a),ids=a=>layers(a).map(x=>x.id);
for(const root of ['beast','demihuman'])for(const animal of ['cat','wolf','horse','fox','tiger','bear','deer']){
 const a={races:[root],subraces:{[root]:root+'_'+animal}},list=ids(a),nose=root==='beast'?'acc_FurryNose2':'acc_FurryNose';
 assert(list.includes(nose),root+animal);assert(list.indexOf(nose)<list.indexOf('mouth_Normal'));
 if(animal==='fox')assert(list.includes('acc_Ear2')&&list.includes('acc_Ear2-1'));
 if(animal==='deer')assert(list.includes('acc_Horn1'));
 if(root==='demihuman'&&animal==='horse')assert(list.includes('acc_Ear3'));
}
for(const races of [['celestial','demon'],['demon','celestial']]){
 const wings=layers({races,wingColors:{angel:'흰색',demon:'갈색'}}).filter(l=>/Wing$/.test(l.id));assert.equal(wings.length,1);assert.equal(wings[0].id,races[0]==='celestial'?'acc_AngleWing':'acc_DemonWing');assert.equal(wings[0].color,'회색');
}
assert.equal(rig.expressions['수치심'][1],'Sad');
assert(!fs.existsSync(require('path').resolve(__dirname,'../assets/face/source/acc_Furry2.png')));
assert(fs.existsSync(require('path').resolve(__dirname,'../assets/face/source/acc_FurryNose2.png')));
const h=create();h.run(`
 meta.bank=1000;showCreator();openLibraryScene(7);$('library-scene-choices').children[0].fire('click');assert.equal(libraryScene,8);assert(!$('creator-race-page').hidden&&!$('creator-appearance-page').hidden);assert($('library-scene-choices').children[0].disabled);
 for(const name of ['수인','천족'])$('race-options').children.find(x=>x.textContent===name).fire('click');
 assert.equal($('race-subtypes').children.length,1);const choice=$('race-subtypes').children[0].children[1];choice.value='beast_deer';choice.fire('change');assert.equal(draft.subraces.beast,'beast_deer');assert(draft.faceAccessories.includes('acc_Horn1'));assert(draft.faceAccessories.includes('acc_EarLong'));assert.equal(raceInfo(draft).min,Math.round((RACES.beast_deer.min+RACES.celestial.min)/2));assert.equal(draft.height,Math.round((raceInfo(draft).min+raceInfo(draft).max)/2));
 $('race-options').children.find(x=>x.textContent==='언데드').fire('click');assert.equal($('race-subtypes').children.length,2);assert(selectedRaceParents(draft).includes('beast_deer'));assert(selectedRaceParents(draft).includes('undead_zombie'));
 $('library-scene-choices').children[0].fire('click');assert.equal(libraryScene,10);commitCharacter();assert(hasRun);assert.equal(player.appearance.subraces.beast,'beast_deer');const save=createGameSave();loadGameSave(JSON.stringify(save));assert.equal(player.appearance.subraces.beast,'beast_deer');
 assert(!Object.keys(GOODS).some(x=>/^(giant_|smallfolk_)/.test(x)));assert(!Object.values(GOODS).some(x=>x.equipmentScale));assert(!Object.values(RACES).some(x=>x.equipmentScale));
 const base='weapon_dagger';for(const race of ['human','giant','smallfolk']){const actor={race,stats:{str:100,agi:100,dex:100}};assert(equipmentFits(actor,base));}
 assert.equal(resolveItemSpec({id:'giant_weapon_dagger',material:'mithril'}),resolveItemSpec({id:'weapon_dagger',material:'mithril'}));
 const legacy=migrateEquipmentSizes({inventory:{expandedBag:2,giant_expandedBag:3,smallfolk_expandedBag:4},equipped:['giant_weapon_dagger'],color:'color_red__smallfolk_clothShirt',equipmentScale:'giant'});assert.equal(legacy.inventory.expandedBag,9);assert.deepEqual(legacy.equipped,['weapon_dagger']);assert.equal(legacy.color,'color_red__clothShirt');assert(!('equipmentScale'in legacy));
 const old=createGameSave();old.state.player.inventory={...old.state.player.inventory,giant_expandedBag:1,smallfolk_expandedBag:1,expandedBag:1};loadGameSave(JSON.stringify(old));assert.equal(player.inventory.expandedBag,3);assert(!player.inventory.giant_expandedBag);
 draft={...newTestDraft(),races:['human','giant']};const info=raceInfo(draft);assert.equal(info.min,Math.round((RACES.human.min+RACES.giant.min)/2));assert.equal(info.max,Math.round((RACES.human.max+RACES.giant.max)/2));
`);
const data=JSON.parse(fs.readFileSync(require('path').resolve(__dirname,'../data/content.json')));assert.deepEqual(require('../editor/model').validate(data),[]);assert(data.tables.races.beast_bear.name.includes('熊'));assert(data.tables.races.beast_deer&&data.tables.races.demihuman_deer);
assert.deepEqual(Rules.preview(data,{id:'weapon_dagger',material:'wood',equipmentScale:'giant'}),Rules.preview(data,{id:'weapon_dagger',material:'wood'}));
console.log('PASS: combined creation, independently saved hybrid subtypes/averaged height, exact furry noses/ears/deer antlers, first-parent gray wings, non-smiling shame, common equipment and quantity-preserving old-save migration');

create().run(`assert.equal(raceIdOf('수인'),'beast');assert.equal(raceIdOf('웅족'),'beast_bear');const [type,r]=Object.entries(allCraftRecipes()).find(([k,v])=>CONTENT_DATA.tables.goods[v.baseId].weaponType);const old='crafted_'+stableMaterialId(type+'|iron|giant'),normal=materialVariantId(r.baseId,'iron');const result=migrateCraftedEquipmentIds({craftedGoods:{[old]:{type,material:'iron',scale:'giant'}},inventory:{[old]:2,[normal]:3},equipped:['quality|'+old+'|low','leftHeld_'+old]});assert.equal(result.inventory[normal],5);assert(result.equipped[0].includes(normal));assert.equal(result.equipped[1],'leftHeld_'+normal);assert(!result.craftedGoods[normal].scale);`);
