const {create,assert,fs}=require('./harness.cjs'),path=require('path'),data=require('../data/content.json');
const html=fs.readFileSync(path.resolve(__dirname,'../index.html'),'utf8');
assert(/id="library-skip"[^>]*>skip<\/button>/.test(html));assert.deepEqual(data.settings.libraryIntro.scenes[7].choices.map(c=>c[0]),['여성','남성']);assert(!html.includes('다음 사건을 만나거나 모험을 준비하세요.'));assert(!html.includes('인과 손실'));
create().run(`
 showCreator();libraryNameEntered=true;openLibraryScene(10);draft=newTestDraft();meta.bank=draftCost();renderCreator();
 const bank=meta.bank;assert(toggleStartingItem('splendidNecklace'));assert(draft.startItems.splendidNecklace);assert.equal($('creator-points').textContent,'잔여 인과 -20');assert($('create-button').disabled);assert.equal(meta.bank,bank);assert(!hasRun);commitCharacter();assert(!hasRun);
 assert(saveCreationPreset());draft=newTestDraft();assert(loadCreationPreset());assert(draft.startItems.splendidNecklace);assert.equal($('creator-points').textContent,'잔여 인과 -20');assert($('create-button').disabled);
 assert(toggleStartingItem('splendidNecklace'));assert(!$('create-button').disabled);commitCharacter();assert(hasRun);assert.equal(genuineCount('splendidNecklace'),0);
`);
create().run(`showCreator();libraryNameEntered=true;openLibraryScene(10);draft=newTestDraft();meta.bank=0;renderCreator();const ids=['crackedWatch','rustyThomasDagger','beastToothNecklace','wornDice','blankNotebook'];for(const id of ids)assert(toggleStartingItem(id));assert(!toggleStartingItem('travelTent'));assert(toggleStartingItem('starterPouch'));assert(toggleStartingItem('travelTent'));assert(validStartingPossessions());assert(meta.bank-draftCost()<0);`);
for(const flags of [[],['greed'],['greed','anosmia','masochist']])create(undefined,.6).run(`
 draft=newTestDraft();commitCharacter();showGame();player.traits.push(...${JSON.stringify(flags)});player.languages={native:'east',read:{west:[],east:[],central:[]}};player.stats.up=1;player.current.sanity=10000;player.stats.sanity=10000;
 arrestPlayer();render();assert.equal(currentEvent,'prisonEscort');const total=player.prison.escort.total;assert(total>0);
 const clickProgress=()=>{const c=$('choices').children.find(n=>n.textContent==='걷기'||n.textContent==='감옥에 들어간다');assert(c,'missing escort progress');assert(!c.hidden);assert(!c.disabled);c.fire('click');};
 clickProgress();assert.equal(player.prison.escort.step,1);loadGameSave(JSON.stringify(createGameSave()));assert.equal(player.prison.escort.remaining,total-1);
 let remaining=total+1;while(player.prison?.escort&&remaining-->0)clickProgress();assert.equal(currentEvent,'prisonCell');assert(!player.prison.escort);
 if(traitOn('greed')){assert(narrativeChoiceBlocked({text:'돈을 받지 않고 돕는다'}));}
`);
const h=create();h.run(`
 const ticks=[];setInterval=(fn,ms)=>{if(ms===30000)ticks.push(fn);return 123;};draft=newTestDraft();commitCharacter();showGame();assert.equal(ticks.length,1);
 const a=$('game-message').textContent;assert(GAME_TIPS.includes(a));const elapsed=player.elapsedHours,event=currentEvent,text=$('event-text').textContent;
 for(let i=0;i<5;i++)renderGameMessage();assert.equal($('game-message').textContent,a);ticks[0]();assert(GAME_TIPS.includes($('game-message').textContent));assert.notEqual($('game-message').textContent,a);assert.equal(player.elapsedHours,elapsed);assert.equal(currentEvent,event);assert.equal($('event-text').textContent,text);
 notify('현재 사건 알림');render();assert.equal($('game-message').textContent,'현재 사건 알림');ticks[0]();assert.equal($('game-message').textContent,'현재 사건 알림');
 arrive('road');render();assert(GAME_TIPS.includes($('game-message').textContent));assert.notEqual($('game-message').textContent,'현재 사건 알림');
 notify('같은 사건의 새 알림');renderGameMessage();assert.equal($('game-message').textContent,'같은 사건의 새 알림');arrive('road');render();assert(GAME_TIPS.includes($('game-message').textContent));
 notify('저장 전 알림');const saved=JSON.stringify(createGameSave());loadGameSave(saved);assert(GAME_TIPS.includes($('game-message').textContent));assert.equal(ticks.length,1);
 const before=JSON.stringify(player),previous=$('game-message').textContent,random=Math.random;Math.random=()=>{throw Error('Tips must not consume gameplay randomness');};renderGameMessage(true);assert.notEqual($('game-message').textContent,previous);Math.random=random;assert.equal(JSON.stringify(player),before);
 $('game-screen').hidden=true;const hiddenTip=$('game-message').textContent;ticks[0]();assert.equal($('game-message').textContent,hiddenTip);$('game-screen').hidden=false;ticks[0]();assert.notEqual($('game-message').textContent,hiddenTip);
`);
console.log('PASS: concise skip/gender labels, currency rename, negative item budget with final/capacity gates, visible escort clicks through jail with greed/foreign language/save-load, scoped notices, 30-second nonrepeating tips and independent gameplay RNG');
