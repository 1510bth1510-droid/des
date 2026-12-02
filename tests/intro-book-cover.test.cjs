const {create,assert,fs}=require('./harness.cjs');
const h=create();h.run(`
for(const[fame,label]of [[0,'가죽'],[499,'가죽'],[500,'구릿빛'],[799,'구릿빛'],[800,'은빛'],[999,'은빛'],[1000,'금빛'],[-499,'가죽'],[-500,'구릿빛'],[-800,'은빛'],[-1000,'금빛']])assert.equal(libraryBookCover(fame),label);
showCreator();openLibraryScene(0);assert($('library-fall-opening').textContent.startsWith('당신은 눈을 떴다.'));assert($('library-fall-opening').children.some(n=>n.className==='intro-fall-shake'));assert($('library-fall-p-5').hidden);assert($('library-fall-p-8').textContent.includes('가죽 표지'));assert(!$('library-fall-p-8').textContent.includes('{'));
meta.lastRunFame=800;player.fame=1000;assert.equal(libraryBookCover(),'은빛');
libraryScene=null;draft=newTestDraft();commitCharacter();player.runId='cover-life-one';player.fame=-1000;die('검사 중 사망');assert.equal(meta.lastRunFame,-1000);assert.equal(readMeta().lastRunFame,-1000);assert.equal(readMeta().lastDeath.fame,-1000);startLibraryIntro();assert($('library-fall-p-8').textContent.includes('금빛 표지'));
const file=JSON.stringify(createGameSave());meta.lastRunFame=0;loadGameSave(file);assert.equal(meta.lastRunFame,-1000);assert.equal(libraryBookCover(),'금빛');
const old=createGameSave();delete old.meta.lastRunFame;delete old.meta.lastDeath.fame;old.state.player.fame=810;loadGameSave(JSON.stringify(old));assert.equal(meta.lastRunFame,810);assert.equal(libraryBookCover(),'은빛');
const broken=createGameSave();broken.meta.lastRunFame=1001;assert.throws(()=>loadGameSave(JSON.stringify(broken)));assert.equal(meta.lastRunFame,810);
startLibraryIntro();libraryScene=null;meta.bank=100;draft=newTestDraft();commitCharacter();player.runId='cover-life-two';player.fame=10;die('다음 생 검사');assert.equal(meta.lastRunFame,10);assert.equal(libraryBookCover(),'가죽');die('중복 처리');assert.equal(meta.lastRunFame,10);
`);
const E=require('../editor/model.js'),d=require('../data/content.json');assert.deepEqual(E.validate(d),[]);const bad=E.clone(d);bad.settings.libraryIntro.bookCover.goldAt=1200;assert(E.validate(bad).some(e=>e.includes('bookCover')));
console.log('PASS: revised intro and hidden paragraph state, book directive replaced, strict +/- fame boundaries, previous-life history over current fame, browser/save persistence, old dead-save recovery, invalid save rejection and next-life replacement');
