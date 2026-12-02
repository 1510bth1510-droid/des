"use strict";
const LEVEL_CAP=CONTENT_DATA.settings.progression?.cap||2000;
function levelTotal(level,start=0){level=Math.max(start,Math.min(LEVEL_CAP,Math.floor(level)));const n=level-start;return n*100+n*(n-1)/2;}
function levelForXP(xp,start=0){return Math.min(LEVEL_CAP,Math.max(start,start+Math.floor((-199+Math.sqrt(199*199+8*Math.max(0,xp)))/2)));}
function levelProgress(xp,start=0){const level=levelForXP(xp,start);return {level,current:level===LEVEL_CAP?0:Math.floor(xp-levelTotal(level,start)),next:level===LEVEL_CAP?0:100+level-start};}
function grantCareerXP(field,xp){
 const owner=field==='chef'?chefState():player,key=field==='chef'?'xp':field==='smith'?'smithXP':'xp',start=field==='chef'?0:1;
 const before=levelForXP(owner[key]||0,start);owner[key]=Math.min(levelTotal(LEVEL_CAP,start),Math.max(0,owner[key]||0)+Math.max(0,field==='chef'?xp:Math.round(xp)));
 const levels=levelForXP(owner[key],start)-before;if(field==='adventure')player.statPoints+=levels*3;return levels;
}
function cookingCompletionXP(complexity,price,portions){return Math.max(0,3*complexity*Math.log1p(price/20)*Math.sqrt(portions));}
function migrateProgression(owner){
 if(owner.progressionVersion===1)return;
 const oldAdventure=Math.min(LEVEL_CAP,1+Math.floor((owner.xp||0)/100));owner.xp=levelTotal(oldAdventure,1)+(oldAdventure<LEVEL_CAP?(owner.xp||0)%100:0);
 const oldSmith=Math.min(LEVEL_CAP,1+Math.floor((owner.smithXP||0)/100));owner.smithXP=levelTotal(oldSmith,1)+(oldSmith<LEVEL_CAP?(owner.smithXP||0)%100:0);
 if(owner.chef){const oldChef=Math.min(LEVEL_CAP,Math.floor(Math.sqrt((owner.chef.xp||0)/40)));owner.chef.xp=levelTotal(oldChef,0);}
 owner.progressionVersion=1;
}
