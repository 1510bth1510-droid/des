'use strict';
// All desktop HUD bounds are source-image coordinates from GUIDE_LAYOUT.
const GuideHUD=(()=>{
 let board=null,slots={},listOpen=false;
 const levelLabels={adventure:'모험가',smith:'대장장이',chef:'요리',baker:'제빵',pastryChef:'제과',brewer:'양조',preserver:'식품 가공',restaurateur:'식당 경영'};
 function quantize(value,max,steps){return Math.max(0,Math.min(steps,Math.round(value/Math.max(1,max)*steps)));}
 function place(el,rect){const [x,y,w,h]=rect;for(const [key,n]of Object.entries({left:x,top:y,width:w,height:h}))el.style[key]='calc(var(--hud-unit) * '+n+')';}
 function slot(id,action){const el=document.createElement(action?'button':'div');el.className='guide-slot guide-'+id;el.id='guide-'+id;if(action){el.type='button';el.addEventListener('click',action);}place(el,GUIDE_LAYOUT[id]);board.append(el);slots[id]=el;return el;}
 function open(id){if(id==='journal-dialog')renderJournal();render();$(id).showModal();}
 function set(id,text){if(slots[id]){slots[id].textContent=text;slots[id].title=text;}}
 function pixelBar(id,value,max,steps,row){
  const el=slots[id];if(!el)return;const filled=quantize(value,max,steps);el.dataset.steps=steps;el.dataset.filled=filled;
  el.setAttribute('role','progressbar');el.setAttribute('aria-valuenow',String(value));el.setAttribute('aria-valuemin','0');el.setAttribute('aria-valuemax',String(max));el.title=value+' / '+max;
  el.style.setProperty('--filled',filled/steps*100+'%');el.style.setProperty('--bar-row',String(row));
 }
 function icon(el,src,label){const image=document.createElement('img');image.src=src;image.alt=label||'';el.append(image);return image;}
 function action(id,text,dialog,iconSrc){const el=slot(id,()=>open(dialog));el.setAttribute('aria-label',text);if(iconSrc)icon(el,iconSrc);const label=document.createElement('span');label.textContent=text;el.append(label);return el;}
 function size(){if(!board)return;const mobile=window.innerWidth<720;document.body.classList.toggle('guide-mobile',mobile);const scale=mobile?3:Math.max(2,Math.floor(Math.min(window.innerWidth/240,window.innerHeight/118)));board.style.setProperty('--hud-unit',scale+'px');board.dataset.scale=scale;}
 function init(){
  if(board||typeof document.querySelector!=='function')return;
  $('settings-content').append($('save-button'));
  board=document.createElement('div');board.id='guide-board';$('game-screen').append(board);document.body.classList.add('guide-ui');
  for(const id of ['spText','mpText','sanityText','fatigueText','coin1','coin2','coin3','power','fame','points','states','date','time','period','xp','spBar','mpBar','sanityBar','fatigueBar'])slot(id);
  for(const id of ['spIcon','mpIcon','sanityIcon','fatigueIcon']){const el=slot(id);el.textContent=({spIcon:'SP',mpIcon:'MP',sanityIcon:'心',fatigueIcon:'疲'})[id];}
  slot('name',()=>open('traits-dialog'));
  const portrait=slot('portrait');portrait.append($('player-portrait'));
  slot('body');
  for(let i=0;i<3;i++)slot('coin'+(i+1)+'Image');
  for(const key of Object.keys(STAT_DEFS))if(GUIDE_LAYOUT[key]){const el=slot(key,()=>raiseStat(key));el.dataset.stat=key;}
  slot('level',()=>{listOpen=!listOpen;syncLevel();});slots.level.setAttribute('aria-haspopup','listbox');slots.level.setAttribute('aria-controls','displayed-level-select');
  const list=document.createElement('div');list.id='guide-level-list';list.hidden=true;board.append(list);
  for(const [id,label]of [['continent','대륙 지도'],['region','지역 지도'],['place','장소 지도']]){slot(id,()=>{renderMap();$('map-dialog').showModal();}).setAttribute('aria-label',label);}
  action('equipment','장비창','equipment-dialog','assets/equipment.png');action('inventory','소유 물품','inventory-dialog','assets/inventory.png');
  action('magic','소유 마법','magic-dialog');action('arts','소유 전투술','art-dialog');action('journal','일지','journal-dialog');
  for(const [id,label]of [['sleep','수면'],['rest','휴식']]){slot(id,()=>$(id+'-button').click()).textContent=label;}
  slot('logo',()=>showTitle()).textContent='디스토르티오';slot('settings',toggleSettings).setAttribute('aria-label','설정');slots.settings.textContent='⚙';
  slot('weather',()=>{const text=$('guide-weather-details');text.textContent=weatherDetailsText()+'\n'+thermalComfortText();$('guide-weather-dialog').showModal();}).setAttribute('aria-label','기상 상세정보');
  for(let i=0;i<6;i++){
   slot('party'+i+'Name',()=>showCompanion(i?player.allies[i-1]:null,i-1));
   slot('party'+i+'Info',()=>showCompanion(i?player.allies[i-1]:null,i-1)).textContent='정보';
   for(const [key,position,text]of [['Front','front','전열'],['Back','back','후열']]){slot('party'+i+key,()=>{
    const control=$('companions').children[i]?.querySelectorAll('button');const original=control?.[position==='front'?1:2];original?.click();
   }).textContent=text;}
  }
  const content=document.querySelector('#game-screen .content-column');place(content,GUIDE_LAYOUT.content);content.classList.add('guide-content');board.append(content);
  const dialog=document.createElement('dialog');dialog.id='guide-weather-dialog';const heading=document.createElement('h2');heading.textContent='기상 / 체감 정보';const details=document.createElement('p');details.id='guide-weather-details';const close=button('닫기',()=>dialog.close());dialog.append(heading,details,close);document.body.append(dialog);
  document.addEventListener('pointerdown',e=>{if(listOpen&&!e.target.closest('#guide-level,#guide-level-list')){listOpen=false;$('guide-level-list').hidden=true;slots.level.setAttribute('aria-expanded','false');}});
  window.addEventListener('resize',()=>{size();if(typeof PixelPanels!=='undefined')PixelPanels.update();});size();
 }
 function syncLevel(){
  const select=$('displayed-level-select'),holder=$('guide-level-list');if(!select||!holder)return;
  select.size=Object.keys(levelLabels).length;select.setAttribute('aria-label','표시할 레벨');select.setAttribute('role','listbox');holder.replaceChildren(select);holder.hidden=!listOpen;slots.level.setAttribute('aria-expanded',String(listOpen));
  if(!select.dataset.guideReady){select.dataset.guideReady='true';select.addEventListener('change',()=>{listOpen=false;holder.hidden=true;slots.level.setAttribute('aria-expanded','false');});
  select.addEventListener('keydown',e=>{if(e.key==='Escape'){listOpen=false;holder.hidden=true;slots.level.setAttribute('aria-expanded','false');slots.level.focus();}});
  }
  if(listOpen)select.focus();
 }
 function sync(){
  if(!hasRun)return;init();if(!board)return;
  const stats=getStats(),time=timeInfo(),field=player.displayedLevel||'adventure',smith=field==='smith',cook=field==='chef',trade=foodCareer(field),xp=smith?player.smithXP:cook?chefState().xp:trade?foodLife().xp[field]||0:player.xp,level=levelProgress(xp,smith||field==='adventure'?1:0);
  set('logo',$('home-link').textContent.trim());set('name',player.name);set('power','전투력 '+combatPower());set('level',(levelLabels[field]||'모험가')+' '+level.level);set('fame','명성 '+((cook||trade)?chefState().fame:smith?player.smithFame:player.fame));pixelBar('xp',level.current,level.next,48,0);
  slots.xp.setAttribute('aria-label','경험치');slots.points.dataset.available=String(player.statPoints>0);set('points','인과 '+player.statPoints);
  for(const [key,def]of Object.entries(STAT_DEFS))if(slots[key]){set(key,def.label+' '+stats[key]);slots[key].disabled=!!battle||player.dead||player.statPoints<=0;}
  const figure=$('resources').querySelector('.body-figure');if(figure)slots.body.replaceChildren(figure);slots.body.title='체력 '+player.current.hp+' / '+stats.hp;slots.body.dataset.hp=traitOn('painInsensitivity')?'':player.current.hp+' / '+stats.hp;
  for(const [key,value,max,row]of [['sp',player.current.sp,stats.sp,2],['mp',player.current.mp,stats.mp,3],['sanity',player.current.sanity,stats.sanity,4],['fatigue',player.fatigue,100,5]]){set(key+'Text',Math.round(value*100)/100+' / '+max);pixelBar(key+'Bar',value,max,40,row);slots[key+'Bar'].setAttribute('aria-label',key);}
  for(const id of ['sanityText','sanityBar','sanityIcon'])slots[id].hidden=traitOn('psychopath');
  localCoinIds().forEach((id,i)=>{set('coin'+(i+1),String(player.inventory[id]||0));slots['coin'+(i+1)+'Image'].replaceChildren(coinImage(id));});
  set('states',$('state-text').textContent);const region=currentRegion();set('continent',CONTINENTS[region.continent].name);set('region',region.name);set('place',serviceName(player.location));if(developer.enabled)slots.region.title+=' / 난이도 '+region.difficulty;
  set('date',time.calendarYear+'년 '+time.month+'월 '+time.monthDay+'일');slots.date.title='여행 '+Math.floor(player.elapsedHours/24)+'일 '+player.elapsedHours%24+'시간';set('time',String(time.hour).padStart(2,'0')+':'+String(time.minute).padStart(2,'0'));set('period',time.period);set('weather',weatherText());
  for(const [id,key]of [['magic','magic'],['arts','art']]){slots[id].querySelector('span').textContent=(id==='magic'?'소유 마법':'소유 전투술')+'\n'+(id==='magic'?player.activeMagic.length:player.activeArts.length)+' / '+limits()[key];}
  for(let i=0;i<6;i++){
   const exists=i===0||!!player.allies[i-1];for(const suffix of ['Name','Info','Front','Back'])slots['party'+i+suffix].hidden=!exists;
   if(!exists)continue;set('party'+i+'Name',i?ALLIES[player.allies[i-1]].name:player.name);
   const buttons=$('companions').children[i]?.querySelectorAll('button');for(const [suffix,index]of [['Front',1],['Back',2]]){const original=buttons?.[index];slots['party'+i+suffix].disabled=!!original?.disabled;slots['party'+i+suffix].setAttribute('aria-pressed',original?.getAttribute('aria-pressed')||'false');}
  }
  for(const id of ['sleep','rest'])slots[id].disabled=$(id+'-button').disabled;
  syncLevel();
 }
 if(typeof document.addEventListener==='function')document.addEventListener('DOMContentLoaded',init);
 return {init,sync,quantize,place};
})();
