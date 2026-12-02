'use strict';
const assert=require('assert'),fs=require('fs'),path=require('path'),crypto=require('crypto'),{Player}=require('../shared/music-player.js');
class FakeAudio{
 constructor(){this.events={};this.volume=0;this.paused=true;this.currentTime=0;this.plays=0;FakeAudio.instances.push(this);}
 addEventListener(k,f){this.events[k]=f;}
 play(){this.paused=false;this.plays++;return Promise.resolve();}
 pause(){this.paused=true;}
 removeAttribute(k){if(k==='src')this.src='';}
 load(){}
 fire(k){this.events[k]?.();}
}FakeAudio.instances=[];
let now=0;const tracks={a:{src:'a.mp3',title:'a'},b:{src:'b.mp3',title:'b'},c:{src:'c.mp3',title:'c'}};
const modes={town:{tracks:['a'],volume:.5,loop:true},field:{tracks:['b'],volume:.2,loop:true},battle:{tracks:['a','b'],volume:.7,loop:true},threat:{tracks:['c'],volume:.8,loop:true},special:{tracks:['c'],volume:.4,loop:false},outdoor:{tracks:['a'],volume:.2,loop:false}};
const make=()=>new Player({Audio:FakeAudio,tracks,modes,random:()=>0,now:()=>now});
const p=make();p.update({mode:'town',key:'town'});assert(!p.active,'wait for a browser gesture');p.unlock();assert(p.active);assert(p.active.audio.loop);const town=p.active.audio;town.currentTime=37;
now=700;p.tick();assert.equal(town.volume,.225);for(let i=0;i<10;i++)p.update({mode:'town',key:'town'});assert.strictEqual(p.active.audio,town);assert.equal(town.currentTime,37);assert.equal(town.plays,1);
p.update({mode:'field',key:'field'});assert.equal(p.channels.length,2);now+=350;p.tick();assert(town.volume>0&&town.volume<.225);assert(p.active.audio.volume>0);now+=350;p.tick();assert(town.paused);assert.equal(p.channels.length,1);
p.configure({volume:.2});now+=700;p.tick();assert(Math.abs(p.active.audio.volume-.04)<1e-9);
p.setVisible(false);assert(p.active.audio.paused);const old=p.active.audio;now+=100000;p.tick();p.setVisible(true);assert(!old.paused);assert.strictEqual(p.active.audio,old);
p.update({mode:'battle',key:'fight1'});assert.equal(p.active.id,'a');assert(!p.active.audio.loop);p.active.audio.fire('ended');assert.equal(p.active.id,'b');
p.update({mode:'threat',key:'fight1'});assert.equal(p.active.id,'c');for(let i=0;i<15;i++)p.update({mode:i%2?'field':'town',key:i%2?'field':'town'});assert(p.channels.length<=2);now+=1000;p.tick();assert.equal(p.channels.length,1);
p.update({mode:'special',key:'mage:23'});const special=p.active.audio;assert(!special.loop);special.fire('ended');assert(p.completedSpecial.has('mage:23'));p.update({mode:'town',key:'town'});p.update({mode:'special',key:'mage:23'});assert.notEqual(p.active?.audio,special);assert.notEqual(p.active?.key,'mage:23','one cue cannot replay after returning to the background');p.update({mode:'special',key:'mage:24'});assert.equal(p.active.key,'mage:24');
p.update({mode:'outdoor',key:'outdoor'});assert(!p.active,'switching from another track must still begin with silence');now+=44999;p.update({mode:'outdoor',key:'outdoor'});assert(!p.active);now+=1;p.update({mode:'outdoor',key:'outdoor'});assert(p.active);now+=20000;p.tick();assert(!p.active);assert(p.nextOutdoor>now);
p.configure({enabled:false});now+=700;p.tick();assert.equal(p.channels.length,0);p.unlock();assert(!p.active);p.configure({enabled:true});p.update({mode:'town',key:'town'});assert(p.active);p.active.audio.fire('error');assert(p.failed.has('a'));p.update({mode:'town',key:'town'});assert(!p.active);p.retry();assert(p.active);p.update({mode:'silence',key:'silence'});now+=700;p.tick();assert.equal(p.channels.length,0);
const silent=new Player({Audio:null,tracks,modes});silent.unlock();silent.update({mode:'town',key:'town'});assert(!silent.active);
console.log('PASS: gesture gating, repeat renders preserve position, crossfades/volume/tab suspension, playlist rotation, single-use event cues, intermittent outdoor silence, mute and media failures');
const {create}=require('./harness.cjs');const h=create();h.run(`
 draft=newTestDraft();commitCharacter();showGame();currentEvent='camp';player.region='central_town';player.travel=null;assert.equal(currentMusicCue().mode,'town');
 player.region='central_forest';assert.equal(currentMusicCue().mode,'outdoor');currentEvent='wildlife';assert.equal(currentMusicCue().mode,'field');currentEvent='towerFloor';assert.equal(currentMusicCue().mode,'dungeon');currentEvent='namelessMage';player.eventCount=14;assert.equal(currentMusicCue().mode,'special');musicPlayer.completedSpecial.add('namelessMage:14');assert.equal(currentMusicCue().mode,'field');
 const originalPower=combatPower;combatPower=(s)=>s.musicPower;const hero={player:true,side:'ally',current:{hp:1}},enemy={side:'enemy',current:{hp:1}};const originalEffective=effective;effective=a=>({musicPower:a.player?100:a.power});
 const below={actors:[hero,{...enemy,power:299}],narrativeId:'below'};const exact={actors:[hero,{...enemy,power:300}],narrativeId:'exact'};assert(!musicBattleThreat(below));assert(musicBattleThreat(exact));exact.actors[1].power=1;assert(musicBattleThreat(exact),'battle mood stays stable during temporary stat changes');battle=below;assert.equal(currentMusicCue().mode,'battle');battle=exact;assert.equal(currentMusicCue().mode,'threat');
 combatPower=originalPower;effective=originalEffective;battle=null;player.dead=true;assert.equal(currentMusicCue().mode,'silence');player.dead=false;showTitle();assert.equal(currentMusicCue().mode,'silence');
 musicPrefs.enabled=false;musicPrefs.volume=.17;musicPrefs.mapping.town=['droning'];saveMusicPrefs();const saved=readMusicPrefs();assert.equal(saved.enabled,false);assert.equal(saved.volume,.17);assert.equal(saved.mapping.town[0],'droning');
 renderSettings();assert($('settings-content').children.some(n=>n.className==='music-settings'));
`);
const root=path.resolve(__dirname,'..'),analysis=JSON.parse(fs.readFileSync(root+'/reference/music-analysis.json','utf8'));assert.equal(analysis.length,8);assert.equal(new Set(analysis.map(x=>x.sha256)).size,7);
for(const [file,source]of Object.entries({'droning-shadows.mp3':'Droning Shadows.mp3','lute-quiet-song.mp3':"Lute's Quiet Song.mp3",'modal-minor-drive.mp3':'Modal Minor Drive.mp3','ominous-drones.mp3':'Ominous Drones.mp3','shadowed-ballad.mp3':'Shadowed Ballad.mp3','steel-and-string-variant.mp3':'Steel and String (1).mp3','steel-and-string.mp3':'Steel and String.mp3'})){const bytes=fs.readFileSync(root+'/assets/music/'+file);assert.equal(crypto.createHash('sha256').update(bytes).digest('hex'),analysis.find(x=>x.file===source).sha256);}
console.log('PASS: context priority, exact +200 enemy threshold and stable battle mood, settings persistence, seven unchanged audio assets and measured duplicate detection');
(async()=>{
 class LockedAudio extends FakeAudio{play(){this.paused=true;return Promise.reject(Object.assign(new Error('blocked'),{name:'NotAllowedError'}));}}
 const locked=new Player({Audio:LockedAudio,tracks,modes});locked.unlock();locked.update({mode:'town',key:'town'});await Promise.resolve();await Promise.resolve();assert(locked.blocked);assert(!locked.failed.size,'browser policy must not blacklist a valid file');locked.destroy();
 console.log('PASS: autoplay rejection stays recoverable and never blocks gameplay');
})().catch(e=>{console.error(e);process.exitCode=1;});
