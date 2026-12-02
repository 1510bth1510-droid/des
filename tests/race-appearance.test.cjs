const {create,assert,fs}=require('./harness.cjs'),rig=require('../shared/face-rig.js');
const ids=(a,up=0)=>rig.plan(a,'평온함',false,{up}).map(x=>x.id);
for(const a of [{races:[]},{races:['human']}]){assert(ids(a).includes('acc_Ear'));assert(!ids(a).includes('acc_Furry'));}
assert(!ids({races:['celestial']},69).includes('acc_halo1-1'));
assert(ids({races:['celestial']},70).includes('acc_halo1-1'));
assert(ids({races:['celestial','demon']}).includes('acc_halo1-1'));
assert(!ids({races:['demon']},100).includes('acc_halo1-1'));
for(const animal of ['cat','wolf','horse','fox','tiger','bear','eagle','snake','shark','frog']){
 for(const root of ['beast','demihuman']){
  const a={races:[root],subrace:root+'_'+animal},p=rig.phenotype(a),layers=ids(a);
  assert.equal(p.fur,['cat','wolf','horse','fox','tiger','bear'].includes(animal));
  assert.equal(layers.includes('acc_Furry'),p.fur&&root==='beast');
  assert.equal(layers.includes('acc_Ear2-1'),animal==='fox');
  assert.equal(layers.includes('acc_EgleWing'),animal==='eagle');
  if(layers.includes('acc_FurryNose2'))assert(layers.indexOf('acc_FurryNose2')<layers.indexOf('mouth_Normal'));
  const injected=ids({...a,faceAccessories:['acc_EarLong']});assert(!injected.includes('acc_EarLong'));
 }
}
assert.equal(rig.phenotype({races:['beast'],subrace:'beast_horse'}).pupil,'가로');
assert.equal(rig.phenotype({races:['celestial']}).skin,'흰색');
assert.equal(rig.phenotype({races:['demon']}).skin,'검정');
for(const color of ['검정','흰색','갈색'])assert(rig.plan({races:['beast'],subrace:'beast_eagle',wingColors:{eagle:color}}).find(x=>x.id==='acc_EgleWing').color===color);
assert(!rig.hairs['사이드테일']&&!rig.hairs['웨이브 머리']);
assert(Object.values(rig.expressions).filter(x=>x[3]).length<=3);
const h=create();h.run(`showCreator();assert(!draft.races.length);assert($('create-button').disabled);openLibraryScene(LIBRARY_RACE);assert($('library-scene-choices').children[0].disabled);$('library-scene-choices').children[0].fire('click');assert.equal(libraryScene,LIBRARY_RACE);const celestial=$('race-options').children.find(x=>x.textContent==='천족');celestial.fire('click');assert.equal(draft.skin,'흰색');assert(!$('library-scene-choices').children[0].disabled);assert(!$('creator-appearance-page').hidden&&!$('creator-race-page').hidden);$('library-scene-choices').children[0].fire('click');assert.equal(libraryScene,10);draft.skin='파랑';renderCreator();assert.equal(draft.skin,'파랑');draft.races=['demon'];draft.subrace=null;renderCreator();assert.equal(draft.skin,'검정');assert.equal(draft.pupil,'세로');assert(!$('race-options').children.some(x=>/P$/.test(x.textContent)));draft.races=[];renderCreator();assert($('create-button').disabled);commitCharacter();assert(!hasRun);`);
console.log('PASS: race-first creation, empty selection guards, anatomy/fur/pupils/skin, white/black/brown wings, conditional halo, muzzle order and reduced blush');

create().run(`draft={...newTestDraft(),races:['celestial']};commitCharacter();player.stats.up=69;syncPlayerPortrait();assert(!$('player-portrait').children.some(x=>x.dataset.layer==='acc_halo1-1'));player.stats.up=70;syncPlayerPortrait();assert($('player-portrait').children.some(x=>x.dataset.layer==='acc_halo1-1'));`);
