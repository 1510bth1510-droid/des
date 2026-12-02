const {create}=require('./harness.cjs');
function check(code){create().run(`draft=newTestDraft();commitCharacter();showGame();${code}`);}
check(`
currentEvent='camp';
for(let i=0;i<12;i++)nutritionHour();player.elapsedHours=12;
assert.equal(nutritionState().hunger,1200);assert(advanceMealEncounter());
currentEvent='camp';assert(!advanceMealEncounter());
for(let i=0;i<12;i++)nutritionHour();player.elapsedHours=24;
assert(advanceMealEncounter());
const before=nutritionState().hunger;consumeFoodEnergy('food_bread');
assert.equal(nutritionState().hunger,before-GOODS.food_bread.calories);
`);
check(`
for(let day=0;day<7;day++){nutritionState().intake=500;for(let i=0;i<24;i++)nutritionHour();}
assert(traitOn('nutritionThin'));const thin=getStats().def;player.traits=player.traits.filter(t=>t!=='nutritionThin');assert(getStats().def>thin);player.traits.push('nutritionThin');
for(let day=0;day<7;day++){nutritionState().intake=2400;for(let i=0;i<24;i++)nutritionHour();}assert(!traitOn('nutritionThin'));
for(let day=0;day<7;day++){nutritionState().intake=4000;for(let i=0;i<24;i++)nutritionHour();}assert(traitOn('nutritionObese'));
const heavy=getStats();player.traits=player.traits.filter(t=>t!=='nutritionObese');const normal=getStats();assert(heavy.agi<normal.agi&&heavy.sp<normal.sp&&heavy.cha<normal.cha);
const saved=createGameSave();loadGameSave(JSON.stringify(saved));assert.equal(nutritionState().history.length,7);
`);
check(`
player.languages={native:'west',read:{west:[],east:[],central:[]}};
for(let i=1;i<=4;i++)recordLanguageReading('language_east_'+i);
assert(!knowsLanguage('east'));recordLanguageReading('language_east_4');assert.equal(languageState().read.east.length,4);
recordLanguageReading('language_east_5');assert(knowsLanguage('east'));
player.traits.push('languageTalent');for(let i=1;i<=3;i++)recordLanguageReading('language_central_'+i);assert(knowsLanguage('central'));
player.traits.push('anosmia');assert(!choiceAllowed({text:'냄새를 맡는다'}));
player.traits.push('greed');assert(!choiceAllowed({text:'공짜로 도와준다',effects:{}}));assert(choiceAllowed({text:'품삯을 받는다',effects:{gold:5}}));
`);
check(`
player.traits.push('masochist');player.current.sanity=20;currentEvent='prisonEscort';changeSanity(-4,'coercion');assert.equal(player.current.sanity,24);
currentEvent='camp';const prior=player.current.sanity;changeSanity(-2,'sleep');assert.equal(player.current.sanity,prior-2);
player.traits=['sadist','masochist'];player.current.sanity=20;startBattle('goblin');const hero=battle.actors.find(a=>a.player),foe=battle.actors.find(a=>a.side==='enemy');
recordPainExchange(foe,10,{kind:'attack',attacker:actorName(hero)});assert.equal(player.current.sanity,21);
recordPainExchange(hero,10,{kind:'attack',attacker:actorName(foe)});assert.equal(player.current.sanity,22);
`);
check(`
const life=raceInfo(draft).life;draft.traits.push('longevity');assert.equal(lifespanForDraft(draft),life*1.5);draft.startingAge=Math.floor(life*1.5);assert(validStartingAge(draft));
openLibraryScene(11);assert.equal($('creator-screen').dataset.stage,'intro');assert.equal($('library-speaker-name').textContent,'???');
openLibraryScene(12);assert.equal($('library-speaker-name').textContent,'소노');openLibraryScene(11);assert.equal($('library-speaker-name').textContent,'소노');
assert.equal((LIBRARY_SCENES[6].paragraphs||LIBRARY_SCENES[6].text.split('\\n\\n')).length,3);
`);
console.log('PASS nutrition: hourly hunger, 2 prompts/day, calorie intake, 7-day body traits, save roundtrip, languages, choices, pain traits, longevity, intro identity');
check(`
player.inventory={food_bread:2,tavernAle:1};nutritionState().hunger=3000;
const hp=player.current.hp;use('food_bread');assert.equal(nutritionState().hunger,3000-GOODS.food_bread.calories);assert.equal(player.current.hp,hp);
const energy=nutritionState().intake;use('tavernAle');assert.equal(nutritionState().intake,energy+GOODS.tavernAle.calories);
player.languages={native:'west',read:{west:[],east:[],central:[]}};player.inventory.language_east_1=1;use('language_east_1');assert.equal(languageState().read.east.length,1);assert(!genuineCount('language_east_1'));
const state=createGameSave();state.state.player.nutrition.hunger=-1;assert.throws(()=>loadGameSave(JSON.stringify(state)));
`);
check(`
player.current.sanity=30;player.fatigue=80;spendTime(4,0,'sleep');const normalFatigue=player.fatigue;
player.traits.push('nightmares');player.current.sanity=30;player.fatigue=80;spendTime(4,0,'sleep');assert(player.fatigue>normalFatigue);assert(player.current.sanity<30);
`);
console.log('PASS actual food/alcohol use, primer consumption, invalid save rejection and nightmare sleep');
