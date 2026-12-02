const {create,assert,fs}=require('./harness.cjs'),path=require('path'),rig=require('../shared/face-rig.js');
const root=path.resolve(__dirname,'..');
assert.equal(Object.keys(rig.expressions).length,24);
assert.equal(new Set(Object.values(rig.expressions).map(JSON.stringify)).size,24);
for(const race of ['human','celestial','demon','automaton','dragonkin'])for(const emotion of Object.keys(rig.expressions))for(const blink of [false,true]){
 const layers=rig.plan({races:[race],faceTattoo:'볼 무늬',faceScale:'볼 비늘',eyeShape:'처진'},emotion,blink),ids=layers.map(x=>x.id);
 const at=x=>ids.indexOf(x);
 assert(at('base')<ids.findIndex(x=>x.startsWith('eye_')));
 if(ids.some(x=>x.startsWith('eyeball_')))assert(ids.findIndex(x=>x.startsWith('eyeball_'))<at('base'));
 if(blink){assert(ids.includes('eye_Close'));assert(!ids.some(x=>x.startsWith('eyeball_')));}
 assert(at('acc_Tattoo4')<at('hair_16'));assert(at('acc_Scale3')<at('hair_16'));assert(at('acc_Ear')>at('hair_16'));
 if(race==='demon')assert(at('acc_Horn2')>at('hair_16'));
 for(const l of layers){const b=fs.readFileSync(path.join(root,l.src));assert.equal(b.readUInt32BE(16),64);assert.equal(b.readUInt32BE(20),64);}
}
assert(rig.plan({races:['demon']},'공포').some(x=>x.id==='acc_Fang2'));
assert(rig.plan({races:['demon']},'평온함').some(x=>x.id==='acc_Fang1'));
const h=create();h.run(`meta.bank=1000;showCreator();for(const id of ['celestial','demon','automaton','dragonkin']){assert(RACES[id]);hasRun=false;libraryScene=null;meta.bank=1000;draft={...newTestDraft(),races:[id],eyeShape:'처진',faceTattoo:'볼 무늬'};commitCharacter();assert(player.appearance.races.includes(id));assert.equal(player.appearance.eyeShape,'처진');assert.equal(player.appearance.faceTattoo,'볼 무늬');assert(REGIONS[player.region]);}setPortraitEmotion('기쁨');assert.equal(currentPortraitEmotion(),'기쁨');portraitMood.until=0;assert.equal(currentPortraitEmotion(),'평온함');syncPlayerPortrait();const face=$('player-portrait'),first=face.children[0];syncPlayerPortrait();assert.equal(face.children[0],first);portraitBlink.closed=true;syncPlayerPortrait();assert(face.children.some(x=>x.dataset.layer==='eye_Close'));portraitBlink.closed=false;syncPlayerPortrait();assert(face.children.some(x=>x.dataset.layer==='eye_Sad'));hasRun=false;showCreator();libraryScene=10;assert.equal(currentMusicCue().mode,'special');`);
console.log('PASS: 24 distinct expression recipes, 64x64 assets, anatomical layers, mouth-matched fangs, four playable races, saved choices, expression expiry and non-resetting portraits');
