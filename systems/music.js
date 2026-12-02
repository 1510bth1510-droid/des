'use strict';
const MUSIC_TRACKS={
 lute:{title:"Lute's Quiet Song",src:'assets/music/lute-quiet-song.mp3'},
 modal:{title:'Modal Minor Drive',src:'assets/music/modal-minor-drive.mp3'},
 ominous:{title:'Ominous Drones',src:'assets/music/ominous-drones.mp3'},
 droning:{title:'Droning Shadows',src:'assets/music/droning-shadows.mp3'},
 shadowed:{title:'Shadowed Ballad',src:'assets/music/shadowed-ballad.mp3'},
 steel:{title:'Steel and String',src:'assets/music/steel-and-string.mp3'},
 steelVariant:{title:'Steel and String (1)',src:'assets/music/steel-and-string-variant.mp3'}
};
const MUSIC_DEFAULT_MODES={
 town:{label:"마을 / 도시",tracks:['lute'],volume:.5,loop:true},
 field:{label:'필드 탐험',tracks:['modal'],volume:.26,loop:true},
 dungeon:{label:'던전',tracks:['ominous'],volume:.4,loop:true},
 battle:{label:'전투',tracks:['steel','steelVariant'],volume:.65,loop:true},
 threat:{label:'강적 전투',tracks:['shadowed'],volume:.72,loop:true},
 special:{label:'특별 이벤트',tracks:['droning'],volume:.44,loop:false},
 outdoor:{label:'조용한 야외',tracks:['lute'],volume:.2,loop:false}
};
const MUSIC_SETTINGS_KEY='distortio-music-v1';
function readMusicPrefs(){let v={};try{v=JSON.parse(localStorage.getItem(MUSIC_SETTINGS_KEY)||'{}')||{};}catch{}const mapping={};for(const[mode,def]of Object.entries(MUSIC_DEFAULT_MODES)){mapping[mode]=Array.isArray(v.mapping?.[mode])?[...new Set(v.mapping[mode].filter(id=>Object.hasOwn(MUSIC_TRACKS,id)))]:[...def.tracks];}return {enabled:typeof v.enabled==='boolean'?v.enabled:true,volume:Number.isFinite(v.volume)?Math.max(0,Math.min(1,v.volume)):.45,mapping};}
let musicPrefs=readMusicPrefs();
const musicModes=Object.fromEntries(Object.entries(MUSIC_DEFAULT_MODES).map(([id,v])=>[id,{...v,tracks:musicPrefs.mapping[id]}]));
const musicPlayer=new MusicPlayback.Player({Audio:typeof Audio==='function'?Audio:null,tracks:MUSIC_TRACKS,modes:musicModes,onStatus:()=>refreshMusicStatus()});
musicPlayer.enabled=musicPrefs.enabled;musicPlayer.master=musicPrefs.volume;
const musicThreatByBattle=new WeakMap();
let musicIntroDraft=null,musicIntroSerial=0;
const MUSIC_SPECIAL_EVENTS=new Set(['phoenixEncounter','namelessMage','wanderingNamelessMage','lilyRecruit','childReunion','lukantaExpedition','towerCeiling','reyPyre']);
const MUSIC_DUNGEON_EVENTS=new Set(['suspiciousCave','caveBatSwarm','caveBat','caveSpring','abandonedMine','mineBattle','mineExit','apothecaryCellar','mageCellarDoor','galionPrison','galionBasementGate','towerFloor','towerScene','fallenTowerTwins','prisonCell','prisonEscape','corpseHeap']);
const MUSIC_QUIET_EVENTS=new Set(['camp','road','rest','sleep','forcedSleep','lifeResult','commerceResult']);
function musicBattleThreat(encounter=battle){
 if(!encounter)return false;
 if(musicThreatByBattle.has(encounter))return musicThreatByBattle.get(encounter);
 const hero=encounter.actors.find(a=>a.player);const playerPower=hero?combatPower(effective(hero),hero):combatPower();
 const strong=encounter.actors.filter(a=>a.side==='enemy'&&a.current.hp>0).some(a=>combatPower(effective(a),a)>=playerPower+200);
 musicThreatByBattle.set(encounter,strong);return strong;
}
function currentMusicCue(){
 const silence={mode:'silence',key:'silence'};
 if(!hasRun||$('game-screen').hidden){
  if((!$('creator-screen').hidden||settingsOpen&&settingsReturn==='creator-screen')&&libraryScene!==null){if(musicIntroDraft!==draft){musicIntroDraft=draft;musicIntroSerial++;musicPlayer.completedSpecial.clear();}return {mode:'special',key:'intro-library:'+musicIntroSerial};}
  if(!(settingsOpen&&settingsReturn==='game-screen'))return silence;
 }
 if(player.dead)return silence;
 if(battle)return {mode:musicBattleThreat()?'threat':'battle',key:'combat-'+battle.narrativeId};
 const specialKey=currentEvent+':'+player.eventCount;
 if(MUSIC_SPECIAL_EVENTS.has(currentEvent)&&!musicPlayer.completedSpecial.has(specialKey))return {mode:'special',key:specialKey};
 if(player.mine||MUSIC_DUNGEON_EVENTS.has(currentEvent))return {mode:'dungeon',key:'dungeon'};
 // A settlement's surroundings are still outdoors while travelling or exploring.
 const settled=!!REGIONS[player.region]?.settlementType&&!player.travel;
 if(['wildlife','wildlifeHunt','plantEncounter','beastsFighting','emptyNest','saddledHorse','overturnedCart'].includes(currentEvent))return {mode:'field',key:'field'};
 if(settled)return {mode:'town',key:'town'};
 if(MUSIC_QUIET_EVENTS.has(currentEvent))return {mode:'outdoor',key:'outdoor'};
 return {mode:'field',key:'field'};
}
function syncMusic(){musicPlayer.setVisible(!document.hidden);musicPlayer.update(currentMusicCue());refreshMusicStatus();}
function saveMusicPrefs(){try{localStorage.setItem(MUSIC_SETTINGS_KEY,JSON.stringify(musicPrefs));}catch{}musicPlayer.configure({enabled:musicPrefs.enabled,volume:musicPrefs.volume});}
function refreshMusicStatus(){const out=$('music-status');if(!out)return;const track=musicPlayer.active&&MUSIC_TRACKS[musicPlayer.active.id];out.textContent=!musicPrefs.enabled?'음악 꺼짐':musicPlayer.lastError||(!musicPlayer.Audio?'이 브라우저는 음악 재생을 지원하지 않습니다.':musicPlayer.blocked||!musicPlayer.unlocked?'화면을 클릭하면 음악이 재생됩니다.':track?"재생 중 / "+track.title:musicPlayer.cue.mode==='outdoor'?"야외 / 잠시 고요합니다.":'현재 재생 중인 음악 없음');}
function renderMusicSettings(root){
 const section=document.createElement('section');section.className='music-settings';section.append(paragraph('배경 음악'));
 const toggle=button("음악 / "+(musicPrefs.enabled?'켜짐':'꺼짐'),()=>{musicPrefs.enabled=!musicPrefs.enabled;saveMusicPrefs();if(musicPrefs.enabled){musicPlayer.unlock();syncMusic();}renderSettings();});toggle.setAttribute('aria-pressed',String(musicPrefs.enabled));section.append(toggle);
 const label=document.createElement('label');label.textContent='음악 음량 ';const volume=document.createElement('input');volume.type='range';volume.min='0';volume.max='100';volume.step='1';volume.value=String(Math.round(musicPrefs.volume*100));volume.setAttribute('aria-label','음악 음량');const value=document.createElement('output');value.textContent=volume.value+'%';
 volume.addEventListener('input',()=>{musicPrefs.volume=Number(volume.value)/100;value.textContent=volume.value+'%';saveMusicPrefs();musicPlayer.unlock();});label.append(volume,value);section.append(label);
 const status=document.createElement('p');status.id='music-status';status.setAttribute('role','status');section.append(status);
 section.append(button('음악 재생 다시 시도',()=>{musicPlayer.retry();syncMusic();}));
 const details=document.createElement('details'),summary=document.createElement('summary');summary.textContent='상황별 음악 선택';details.append(summary);
 for(const[mode,def]of Object.entries(musicModes)){const field=document.createElement('fieldset'),legend=document.createElement('legend');legend.textContent=def.label;field.append(legend);for(const[id,track]of Object.entries(MUSIC_TRACKS)){const row=document.createElement('label'),input=document.createElement('input');input.type='checkbox';input.checked=musicPrefs.mapping[mode].includes(id);input.addEventListener('change',()=>{musicPrefs.mapping[mode]=input.checked?[...new Set([...musicPrefs.mapping[mode],id])]:musicPrefs.mapping[mode].filter(v=>v!==id);musicModes[mode].tracks=musicPrefs.mapping[mode];saveMusicPrefs();musicPlayer.stop();syncMusic();});row.append(input,document.createTextNode(track.title));field.append(row);}details.append(field);}
 details.append(paragraph("복수 선택: 교대 재생 / 미선택: 무음"));
 details.append(button('기본 배정으로 되돌리기',()=>{for(const[id,v]of Object.entries(MUSIC_DEFAULT_MODES))musicPrefs.mapping[id]=musicModes[id].tracks=[...v.tracks];saveMusicPrefs();musicPlayer.stop();syncMusic();renderSettings();}));section.append(details);root.append(section);refreshMusicStatus();
}
if(typeof document.addEventListener==='function'){
 const unlock=()=>musicPlayer.unlock();document.addEventListener('pointerdown',unlock,{passive:true});document.addEventListener('keydown',unlock);
 document.addEventListener('visibilitychange',()=>{musicPlayer.setVisible(!document.hidden);if(!document.hidden)syncMusic();});
 window.addEventListener('pagehide',()=>musicPlayer.setVisible(false));window.addEventListener('pageshow',()=>syncMusic());
 setInterval(syncMusic,500);
 setInterval(()=>musicPlayer.tick(),50);
}
