'use strict';
// Audio state is independent of saves and game time. Rendering never restarts a track.
const MusicPlayback = (() => {
 class Player {
  constructor({Audio,tracks,modes,random=Math.random,now=()=>Date.now(),onStatus=()=>{}}){
   Object.assign(this,{Audio,tracks,modes,random,now,onStatus});this.enabled=true;this.master=.45;this.unlocked=false;this.visible=true;this.channels=[];this.active=null;this.cue={mode:'silence',key:'silence'};this.failed=new Set();this.last={};this.finishedSpecial=null;this.completedSpecial=new Set();this.nextOutdoor=0;this.outdoorUntil=0;this.blocked=false;this.lastError='';
  }
  configure({enabled=this.enabled,volume=this.master}={}){this.enabled=!!enabled;this.master=Math.max(0,Math.min(1,Number(volume)||0));if(!this.enabled||!this.master)this.stop();else this.reconcile();this.onStatus();}
  unlock(){this.unlocked=true;this.blocked=false;this.reconcile();if(this.active?.audio.paused)this.play(this.active);}
  setVisible(visible){if(this.visible===visible)return;this.visible=visible;if(!visible){this.hiddenAt=this.now();for(const c of this.channels)c.audio.pause();}else{const delay=this.now()-(this.hiddenAt??this.now());for(const c of this.channels)if(c.fade)c.fade.at=Math.min(this.now(),c.fade.at+delay);if(this.nextOutdoor)this.nextOutdoor+=delay;if(this.outdoorUntil)this.outdoorUntil+=delay;this.hiddenAt=null;this.reconcile();if(this.active?.audio.paused)this.play(this.active);}}
  update(cue){const old=this.cue;this.cue=cue||{mode:'silence',key:'silence'};if(old.key!==this.cue.key||old.mode!==this.cue.mode){if(this.cue.mode==='outdoor'){this.nextOutdoor=this.now()+this.gap();this.outdoorUntil=0;}this.finishedSpecial=null;}this.reconcile();this.tick();}
  gap(){return 45000+this.random()*75000;}
  target(){return this.master*(this.modes[this.cue.mode]?.volume||0);}
  select(mode){const ids=(this.modes[mode]?.tracks||[]).filter(id=>this.tracks[id]&&!this.failed.has(id));const pool=ids.length>1?ids.filter(id=>id!==this.last[mode]):ids;return pool[Math.floor(this.random()*pool.length)]||null;}
  reconcile(){
   if(!this.enabled||!this.master||this.cue.mode==='silence'){this.stop();return;}
   if(!this.visible||!this.unlocked||this.blocked||!this.Audio)return;
   if(this.completedSpecial.has(this.cue.key)&&this.cue.mode==='special')return;
   if(this.cue.mode==='outdoor'&&this.now()<this.nextOutdoor){if(this.active?.mode!=='outdoor')this.stop();return;}
   if(this.active?.mode===this.cue.mode&&this.active.key===this.cue.key){this.fade(this.active,this.target());return;}
   const id=this.select(this.cue.mode);if(!id){this.stop();return;}
   let audio;try{audio=new this.Audio();}catch{this.lastError='음악 재생을 지원하지 않습니다.';return;}
   const c={audio,id,mode:this.cue.mode,key:this.cue.key,fade:null,ended:false};
   audio.preload='none';audio.src=this.tracks[id].src;audio.loop=!!this.modes[c.mode].loop&&this.modes[c.mode].tracks.filter(id=>this.tracks[id]&&!this.failed.has(id)).length===1;audio.volume=0;
   audio.addEventListener('ended',()=>{if(c!==this.active)return;this.dispose(c);if(c.mode==='special'){this.finishedSpecial=c.key;this.completedSpecial.add(c.key);if(this.completedSpecial.size>64)this.completedSpecial.delete(this.completedSpecial.values().next().value);}else if(c.mode==='outdoor'){this.nextOutdoor=this.now()+this.gap();this.outdoorUntil=0;}else this.reconcile();this.onStatus();});
   audio.addEventListener('error',()=>this.failure(c));
   // Keep at most one outgoing channel, including during rapid screen changes.
   for(const old of [...this.channels])if(old!==this.active)this.dispose(old);
   if(this.active)this.fade(this.active,0,true);
   this.active=c;this.channels.push(c);this.last[c.mode]=id;this.lastError='';
   if(c.mode==='outdoor')this.outdoorUntil=this.now()+20000+this.random()*20000;
   this.fade(c,this.target());this.play(c);this.onStatus();
  }
  play(c){try{const p=c.audio.play();if(p?.catch)p.catch(e=>{if(!this.channels.includes(c))return;if(e?.name==='NotAllowedError'){this.blocked=true;this.onStatus();}else this.failure(c);});}catch(e){if(e?.name==='NotAllowedError')this.blocked=true;else this.failure(c);}}
  failure(c){if(!this.channels.includes(c))return;this.failed.add(c.id);this.lastError='음악 파일을 재생하지 못했습니다: '+this.tracks[c.id].title;this.dispose(c);this.onStatus();}
  fade(c,to,dispose=false){if(c.fade?.to===to&&c.fade.dispose===dispose)return;if(!dispose&&!c.fade&&c.audio.volume===to)return;c.fade={from:c.audio.volume,to,at:this.now(),duration:700,dispose};}
  tick(){if(!this.visible)return;const now=this.now();for(const c of [...this.channels])if(c.fade){const f=c.fade,p=Math.min(1,Math.max(0,(now-f.at)/f.duration));c.audio.volume=Math.max(0,Math.min(1,f.from+(f.to-f.from)*p));if(p===1){c.fade=null;if(f.dispose)this.dispose(c);}}
   if(this.cue.mode==='outdoor'&&this.active&&this.outdoorUntil&&now>=this.outdoorUntil){const old=this.active;this.active=null;this.fade(old,0,true);this.nextOutdoor=now+this.gap();this.outdoorUntil=0;this.onStatus();}
  }
  stop(){if(!this.active&&!this.channels.length)return;for(const c of this.channels)this.fade(c,0,true);this.active=null;this.onStatus();}
  dispose(c){c.audio.pause();c.audio.removeAttribute?.('src');c.audio.load?.();this.channels=this.channels.filter(x=>x!==c);if(this.active===c)this.active=null;}
  retry(){this.failed.clear();this.lastError='';this.blocked=false;this.unlock();}
  destroy(){for(const c of [...this.channels])this.dispose(c);}
 }
 return {Player};
})();
if(typeof module!=='undefined')module.exports=MusicPlayback;
