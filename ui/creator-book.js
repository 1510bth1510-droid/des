'use strict';
const CreatorBook=(()=>{
 const labels=['인물 설정','신체적 장점','신체적 단점','정신적 장점','정신적 단점','시작 장비','삶의 목표'];
 const state={mark:0,pages:[0,0,0,0,0,0,0],chapters:[],turn:0};
 function pageCapacity(width=window.innerWidth){return Number.isFinite(width)&&width<=900?4:12;}
 const mentalBody=new Set(['foolish','giftedMind','idiot','worldReadingGenius','manaScholar','spellMemory','immune_control','sleep_resistance','amygdala','immune_confusion','immune_stun','narcolepsy','insomnia','distracted','calm','immune_curse','curseBurden']);
 const physicalMind=new Set(['teratoma','polydactyly','beautifulSkin','shinyHair','beautifulVoice','bodyHairControl','quickReflex','longevity','ascension','overflow','treeSyndrome','uglyVoice','lightweight','anosmia']);
 function sectionFor(id,t){const physical=physicalMind.has(id)||(!mentalBody.has(id)&&['신체','감각'].includes(t.group));return physical?(t.cost<0?2:1):(t.cost<0?4:3);}
 function topicFor(id,t){
  if(/missing_|congenital_|weakPart_/.test(id))return '신체 결손과 약점';
  if(t.category?.includes('상태'))return /immune_control|confusion|stun|curse|amygdala|Will|Mind/.test(id)?'정신과 저항':'체질과 저항';
  if(t.category==='속성 재능'||/mana|spell|bloodCasting|chant/i.test(id))return '마력과 주문';
  if(/regener|ageless|longevity|muscleMemory|slowForever|Phase|deathThreshold/i.test(id))return '재생과 수명';
  if(/beautiful|beauty|ugly|hideous|skin|hair|voice|presence|unnoticed|famous|FirstImpression/i.test(id))return '외모와 인상';
  if(/sleep|dream|nightmare|smok|drink|lightweight|halfSleep|narcolepsy|insomnia/i.test(id))return '수면과 습관';
  if(/lucky|protagonist|extra|growthLimit|martyr|emptySaint|loneWalker/i.test(id))return '운명과 성장';
  if(/sadist|masochist|sociable|outsider|solitude|petty|greed|klepto|pacifist|merciless|psychopath|cannibal|liar|upright|detectLies|intimidating/i.test(id))return '관계와 성향';
  if(/positive|optimistic|courage|hope|fragile|happiness|emptiness|selfLoathing|selfHarm|impatient|philosophy/i.test(id))return '감정과 의지';
  if(/wander|homesick|Direction|adventurer|swimmer|flightHabit/i.test(id))return '이동과 생활';
  if(t.category==='능력치')return '기초 능력';
  return t.category||t.group||'기타';
 }
 function arrangeTraits(entries){
  const byId=new Map(entries.map(e=>[e.id,e])),parent=new Map(entries.map(e=>[e.id,e.id])),families=[];
  const find=id=>{const p=parent.get(id);if(p===id)return id;const root=find(p);parent.set(id,root);return root;};
  for(const e of entries)for(const id of e.trait.requires||[])if(byId.has(id))parent.set(find(e.id),find(id));
  const components=new Map();for(const e of entries){const root=find(e.id);if(!components.has(root))components.set(root,[]);components.get(root).push(e);}
  for(const group of components.values()){
   const ids=new Set(group.map(e=>e.id)),remaining=[...group],ordered=[],done=new Set();
   while(remaining.length){const index=remaining.findIndex(e=>(e.trait.requires||[]).every(id=>!ids.has(id)||done.has(id)));const e=remaining.splice(index<0?0:index,1)[0];ordered.push(e);done.add(e.id);}
   families.push({topic:topicFor(ordered[0].id,ordered[0].trait),items:ordered});
  }
  const topics=new Map();for(const f of families){if(!topics.has(f.topic))topics.set(f.topic,[]);topics.get(f.topic).push(f.items);}
  const pages=[];
  for(const [topic,groups]of topics){let current=[];for(const group of groups){if(current.length&&current.length+group.length>pageCapacity()){pages.push({topic,items:current});current=[];}for(const item of group){current.push(item);if(current.length===pageCapacity()){pages.push({topic,items:current});current=[];}}}if(current.length)pages.push({topic,items:current});}
  return pages;
 }
 function batch(nodes,topic){const out=[];for(let i=0;i<nodes.length;i+=pageCapacity())out.push({topic,items:nodes.slice(i,i+pageCapacity()).map(card=>({card}))});return out;}
 function wrap(node,kind){const card=document.createElement('article');card.className='trait-card book-simple-option';card.append(paragraph(kind,'trait-category'),node);return card;}
 function detail(card){const box=$('creator-book-detail-content');const copy=card.cloneNode(true);for(const control of copy.querySelectorAll('button'))control.remove();box.replaceChildren(copy);$('creator-book-detail').showModal();}
 function init(){
  if($('creator-book').dataset.ready)return;
  $('creator-book').dataset.ready='true';
  $('creator-book-marks').replaceChildren(...labels.map((label,i)=>{
   const n=button(label,()=>{state.mark=i;state.turn++;draw();});
   n.className='creator-book-mark';n.setAttribute('aria-label',label);n.title=label;n.dataset.mark=String(i+1);n.textContent='';
   const rect=markRect(i),img=document.createElement('img');img.src='assets/guide/mark'+(i+1)+'.png';img.alt='';
   n.style.left='calc(var(--book-scale) * '+rect.x+'px)';n.style.top='calc(var(--book-scale) * '+(rect.y-38)+'px)';
   n.style.width='calc(var(--book-scale) * '+rect.width+'px)';n.style.height='calc(var(--book-scale) * '+rect.height+'px)';
   img.style.left='calc(var(--book-scale) * -'+rect.x+'px)';img.style.top='calc(var(--book-scale) * -'+rect.y+'px)';n.append(img);return n;
  }));
  $('creator-book-prev').addEventListener('click',()=>turn(-1));$('creator-book-next').addEventListener('click',()=>turn(1));
  $('creator-book-detail-close').addEventListener('click',()=>$('creator-book-detail').close());
  window.addEventListener('resize',()=>{if(state.capacity&&state.capacity!==pageCapacity()&&$('creator-screen').dataset.book==='true'){state.pages.fill(0);renderCreator();}else resize();});
 }
 function markRect(i){const x=[0,15,32,48,64,81,96,112];return {x:x[i],y:31,width:x[i+1]-x[i],height:7};}
 function bookScale(width,height){return Math.max(2,Math.floor(Math.min(width/128,Math.max(196,height-42)/90)));}
 function resize(){
  if(typeof window.innerWidth!=='number')return;
  const holder=$('creator-book').parentElement,workspace=holder.parentElement;const available=workspace?.clientWidth?(window.innerWidth>1100?workspace.clientWidth-384:workspace.clientWidth):holder.clientWidth;
  const scale=bookScale(available,window.innerHeight);
  $('creator-book').style.setProperty('--book-scale',String(scale));
  $('creator-layout').style.setProperty('--creator-book-width',scale*128+'px');$('creator-layout').style.setProperty('--creator-book-scale',String(scale));
 }
 function identityPages(){
  const card=(title,...nodes)=>{const box=document.createElement('article');box.className='trait-card book-setting-card';const h=document.createElement('h4');h.textContent=title;box.append(h,...nodes);return box;};
  const input=(title,type,value,min,max,change)=>{const label=document.createElement('label'),control=document.createElement('input');label.textContent=title;control.type=type;control.value=value;if(min!==undefined)control.min=min;if(max!==undefined)control.max=max;control.setAttribute('aria-label',title);control.addEventListener('change',()=>change(control.value));label.append(control);return label;};

  const genders=[['남성','male'],['여성','female']].map(([value,file])=>{
   const image=document.createElement('img');image.src='assets/gender-'+file+'.png';image.alt=value;image.width=64;image.height=64;image.className='book-gender-image';
   const choose=button(value,()=>{draft.gender=value;renderCreator();});choose.setAttribute('aria-pressed',String(draft.gender===value));choose.setAttribute('aria-label',value+' 선택');
   const option=card(value,image,paragraph(value+'으로 태어납니다.','trait-description'),choose);option.className+=' book-gender-card';option.dataset.selected=String(draft.gender===value);return option;
  });
  const base=[{topic:'성별',genderSpread:true,items:genders.map(card=>({card}))}];
  const raceEntries=Object.entries(RACES).filter(([,v])=>!v.raceType||v.raceType==='normal');
  const raceCards=[...$('race-options').children].map((n,i)=>card(raceEntries[i]?.[1].name||'종족',n,paragraph(raceEntries[i]?.[1].description||'','trait-description')));
  const info=raceInfo(draft);
  const size=input('키','range',draft.height,info.min,info.max,v=>{draft.height=Number(v);renderCreator();});
  const age=input('나이','number',draft.startingAge,CONTENT_DATA.settings.startingAge.minimum,Math.floor(lifespanForDraft(draft)),v=>{if(Number.isFinite(Number(v))){draft.startingAge=Number(v);renderCreator();}});
  const measures=[card('키 / '+draft.height+'cm',size),card('나이 / '+draft.startingAge+'세',age),card('시작 지역',...$('starting-region').children),];
  return [...base,...batch(raceCards,'종족 / 복수 선택 시 혼혈'),...creatorSubtypePages(card,batch),...batch(measures,'키 / 나이 / 시작 지역'),...batch(creatorAppearanceCards(card),'외모')];
 }
 function syncPreview(){if(!draft)return;paintPortrait($('creator-book-portrait'),draft,portraitPreview,false,draftStats().up);}
 function openIdentity(){state.mark=0;state.pages[0]=0;}
 function rebuild(){
  if(typeof document.querySelector!=='function'||$('creator-other-pages').hidden)return;
  init();state.capacity=pageCapacity();const chapters=Array.from({length:7},()=>[]);
  chapters[0]=[...identityPages(),...batch([...$('background-options').children],'출신 배경'),...batch([...$('handedness-options').children],'주손'),...batch([...$('orientation-options').children].map(n=>wrap(n,'성적 지향')),'성적 지향')];
  const grouped=Array.from({length:5},()=>[]);
  for(const root of [$('body-traits'),$('mind-traits')])for(const card of [...root.children]){
   if(card.hidden)continue;
   const id=card.dataset.traitId,t=TRAITS[id];
   if(t)grouped[sectionFor(id,t)].push({id,trait:t,card});
   else if(card.dataset.bodyGroup)grouped[2].push({id:card.dataset.bodyGroup,trait:{category:'결손',group:'신체',requires:[]},card});
  }
  for(let i=1;i<=4;i++)chapters[i]=arrangeTraits(grouped[i]);
  chapters[5]=batch([...$('starting-possessions').querySelectorAll('.starting-items-grid > .trait-card')],'여행 준비');
  chapters[6]=[...batch([...$('goal-options').children].map(n=>wrap(n,'주목표')),'주목표'),...batch([...$('side-goal-options').children].map(n=>wrap(n,'부목표')),'부목표')];
  state.chapters=chapters;if(state.pendingSubtype){const i=chapters[0].findIndex(p=>p.subtypeParent===state.pendingSubtype);if(i>=0){state.mark=0;state.pages[0]=i;}delete state.pendingSubtype;}draw();resize();syncPreview();
 }
 function draw(){
  const pages=state.chapters[state.mark]||[];state.pages[state.mark]=Math.max(0,Math.min(state.pages[state.mark],pages.length-1));
  const index=state.pages[state.mark],page=pages[index]||{topic:'',items:[]};
  $('creator-book-title').textContent=labels[state.mark];
  $('creator-mirror').hidden=false;
  $('creator-book-note').textContent=page.topic+(state.mark===5?' / 가방 '+inventoryCount(startingBag())+'/'+startingCapacity()+'칸':'');
  const cards=page.items.map(e=>e.card);
  for(const card of cards)decorateCyoaCard(card,state.mark);
  const slots=[...cards];while(slots.length<pageCapacity()){const empty=document.createElement('div');empty.className='book-empty-slot';empty.setAttribute('aria-hidden','true');slots.push(empty);}
  slots.forEach((slot,i)=>{slot.style.gridColumn=String(pageCapacity()===4?(i<2?1:3):Math.floor(i/6)*3+i%2+1);slot.style.gridRow=String(pageCapacity()===4?i%2+1:Math.floor(i%6/2)+1);});
  if(page.genderSpread){slots.length=2;slots.forEach((slot,i)=>{slot.style.gridColumn=pageCapacity()===4?(i===0?'1':'3'):(i===0?'1 / 3':'4 / 6');slot.style.gridRow='1 / -1';});}
  $('creator-book-grid').dataset.gender=String(!!page.genderSpread);
  $('creator-book-grid').replaceChildren(...slots);
  $('creator-book-counter').textContent=(index+1)+' / '+Math.max(1,pages.length);
  $('creator-book-prev').disabled=index===0;$('creator-book-next').disabled=index>=pages.length-1;
  for(const [i,n]of [...$('creator-book-marks').children].entries()){n.setAttribute('aria-pressed',String(i===state.mark));n.style.zIndex=String(i===state.mark?20:7-i);}
 }
 function turn(delta){const pages=state.chapters[state.mark]||[],index=state.pages[state.mark]+delta;if(index<0||index>=pages.length)return;state.turn++;state.pages[state.mark]=index;draw();}
 return {rebuild,resize,pageCapacity,bookScale,markRect,openIdentity,syncPreview,sectionFor,topicFor,arrangeTraits,state};
})();
function renderCreatorBook(){CreatorBook.rebuild();}
