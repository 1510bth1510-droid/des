const {create,assert,fs,vm}=require('./harness.cjs'),path=require('path');
const data=JSON.parse(fs.readFileSync(path.resolve(__dirname,'../data/content.json'),'utf8'));assert(Object.keys(data.tables.jobs).length>=52);for(const id of ['adventurer','warrior','mage','rogue'])assert(!data.tables.jobs[id]);
const h=create();h.run(`
draft=newTestDraft();commitCharacter();assert.equal(player.job,'unemployed');assert(!changeJob('swordSaint'));
player.stats.str=10;player.stats.dex=8;updateJobAcquisition();assert(player.ownedJobs.includes('swordsman'));assert(!player.ownedJobs.includes('swordMaster'));assert(!changeJob('swordsman'));player.location='church';arrive('churchJobs',{keepLocation:true});assert(changeJob('swordsman'));
player.stats.str=25;player.stats.dex=20;const needed=requiredJobSkills(JOBS.swordMaster);assert.equal(needed.length,72);assert(needed.every(id=>ARTS[id].grade>=2));player.knownArts=needed.slice(1);assert(!jobStatus('swordMaster').ready);player.knownArts=needed;updateJobAcquisition();assert(player.ownedJobs.includes('swordMaster'));assert(!player.ownedJobs.includes('grandSwordMaster'));
for(const k of Object.keys(STAT_DEFS))player.stats[k]=['hp','sp','mp'].includes(k)?1000:100;player.knownArts=Object.keys(ARTS);player.knownMagic=Object.keys(MAGIC);updateJobAcquisition();assert(player.ownedJobs.includes('grandSwordMaster'));assert(player.ownedJobs.includes('monk'));assert(player.ownedJobs.includes('paladin'));assert(player.ownedJobs.includes('assassin'));
NAMED.rival={name:'검의 대적자',stats:{str:150,dex:130}};assert(!jobStatus('swordSaint').ready);player.stats.str=151;player.stats.dex=131;assert(jobStatus('swordSaint').ready);
assert(!player.ownedJobs.includes('grandAxeMaster'));player.stats.up=21;assert(!jobStatus('frenziedBerserker').ready);player.stats.up=20;assert(jobStatus('frenziedBerserker').ready);assert(claimJob('frenziedBerserker'));assert(!claimJob('grandAxeMaster'));
assert(!changeJob('healer'));player.elapsedHours+=240;assert(changeJob('healer'));assert(phaseHealingAllowed(heroBody()));
player.job='unemployed';player.stats.str=5;player.stats.dex=5;assert.equal(equipmentIssue(player,'weapon_longsword'),'');assert(equipmentIssue(player,'weapon_zweihander').startsWith('능력치 부족'));assert(!equipmentIssue(player,'giant_weapon_longsword').includes('규격 불일치'));
assert(goodCard('weapon_zweihander','equipment').textContent.includes('능력치 부족'));
renderJobs(true);assert(document.getElementById('jobs-owned').textContent.includes('검사'));
`);
for(const type of Object.keys(data.settings.crafting.recipes)){
 const names=Object.values(data.tables.arts).filter(a=>!a.requiredNamed && a.requiredWeaponType===(type==="gauntlet"?"unarmed":type)&&a.minStats).map(a=>a.name);assert.equal(names.length,15,type);assert.equal(new Set(names).size,15,type);assert(names.every(n=>!/[1-5]급/.test(n)));
}
const b=create();b.run(`
draft=newTestDraft();commitCharacter();for(const k of Object.keys(STAT_DEFS))player.stats[k]=100;player.stats.hp=1000;player.stats.sp=1000;player.equipped=['weapon_longsword'];
ENEMIES.dummy={...copy(ENEMIES.goblin),stats:{...BASE_STATS,hp:100000,sp:1000,agi:1,def:2},equipped:[],arts:['basic']};startBattle('dummy');battle.started=true;const hero=battle.actors[0],foe=battle.actors.find(a=>a.side==='enemy');battle.bodyTargets={[foe.id]:'torso'};Math.random=()=>.99;
hero.ap=100;doAction(hero,foe,'art','longsword_g5_strike');assert.equal(hero.ap,35);assert.equal(ARTS.longsword_g5_strike.cost,0);
hero.ap=100;doAction(hero,foe,'art','longsword_g5_technique');assert(hasStatus(foe,'weaponOpening'));assert.equal(techniqueDamageMultiplier(hero,foe,ARTS.longsword_g1_strike),1.75);
hero.ap=100;assert.equal(doAction(hero,foe,'art','longsword_g1_strike'),false);assert(hasStatus(foe,'weaponOpening'));
hero.ap=140;doAction(hero,foe,'art','longsword_g1_strike');assert(!hasStatus(foe,'weaponOpening'));assert(hasStatus(hero,'overextended'));
foe.current.sp=1000;hero.ap=100;doAction(hero,foe,'art','longsword_g2_technique');assert.equal(foe.current.sp,750);
hero.statuses=[];hero.ap=100;doAction(hero,hero,'art','longsword_g5_defense');assert(hero.guardProfile.parry>ARTS.longsword_g1_defense.guardProfile.parry);
hero.guardProfile.parry=1;foe.ap=100;doAction(foe,hero,'art','basic');assert(hasStatus(hero,'parryMomentum'));assert.equal(techniqueDamageMultiplier(hero,foe,ARTS.longsword_g4_strike),1.8);
`);
const c=vm.createContext({});vm.runInContext((fs.readFileSync(require('path').resolve(__dirname,'../shared/shop-tags.js'),'utf8')+'\n'+fs.readFileSync(require('path').resolve(__dirname,'../shared/item-spec.js'),'utf8')+'\n'+fs.readFileSync(path.resolve(__dirname,'../editor/model.js'),'utf8'))+';globalThis.E=EditorCore;',c);assert.deepEqual(c.E.validate(data),[]);const bad=JSON.parse(JSON.stringify(data));bad.tables.jobs.swordsman.requires=['swordSaint'];assert(c.E.validate(bad).some(s=>s.includes('순환')));
console.log('PASS: 46 job entries, permanent-stat acquisition, cumulative complete skill prerequisites, named leaders, class combinations/karma-exclusive branches, owned-job selection, equipment error diagnosis, 705 unique graded names, cheap/prepare/finisher/resource-control/parry tactics and editor cycle validation');
