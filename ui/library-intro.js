"use strict";

const LIBRARY_GENDER = 7, LIBRARY_APPEARANCE = 8, LIBRARY_RACE = 8;
const LIBRARY_SCENES = CONTENT_DATA.settings.libraryIntro.scenes;
let libraryScene = null;
let libraryGuideKnown=false;
let libraryNameEntered=false;
const LIBRARY_NAME_SCENE=29;
const libraryNameScene={title:"기록할 이름",revealGuide:true,paragraphs:['소노는 빈 책의 첫 줄에 펜을 가져갔다. "새 삶에서는 어떤 이름으로 불러 드릴까요?"'],choices:[]};
const INTRO_FALL_SHAKE_TEXT='바닥을 향해 떨어지고 있다는 걸 알아차렸다.';
let introShakeTargets=[];
function openingLibraryCause() {
  const last = meta.runs ? meta.lastDeath : null;
  return !meta.runs ? '고블린에게 목숨을 잃었습니다.' :
    last?.kind === 'age' ? '노환으로 사망했습니다.' :
    last?.name ? `${last.name}에게 목숨을 잃었습니다.` : '지난 생을 마쳤습니다.';
}
function previousLifeFame(){return validLastRunFame(meta.lastRunFame)??(player.dead?validLastRunFame(player.fame):null)??0;}
function libraryBookCover(fame=previousLifeFame()){
 const c=CONTENT_DATA.settings.libraryIntro.bookCover||{copperAt:500,silverAt:800,goldAt:1000},value=Math.abs(Number.isFinite(fame)?fame:0);
 return value>=c.goldAt?'금빛':value>=c.silverAt?'은빛':value>=c.copperAt?'구릿빛':'가죽';
}
function formatLibraryIntroText(text,cause=openingLibraryCause()){return String(text??'').replaceAll('{cause}',cause).replaceAll('{bookCover}',libraryBookCover());}
function openingLibraryText(cause=openingLibraryCause()){return formatLibraryIntroText(CONTENT_DATA.settings.libraryIntro.opening,cause);}
function writeLibraryText(node,text,dialogue=false){
 text=dialogue?formatLibraryIntroText(text):ProseStyle.narrate(formatLibraryIntroText(text));
 RichText.set(node,text);
 if(!RichText.plain(text).includes(INTRO_FALL_SHAKE_TEXT))return;
 const span=document.createElement('span');span.className='intro-fall-shake';span.textContent=INTRO_FALL_SHAKE_TEXT;
 if(typeof document.createTreeWalker==='function'){
  const walker=document.createTreeWalker(node,4);let leaf;
  while((leaf=walker.nextNode())){const start=leaf.textContent.indexOf(INTRO_FALL_SHAKE_TEXT);if(start<0)continue;leaf.replaceWith(document.createTextNode(leaf.textContent.slice(0,start)),span,document.createTextNode(leaf.textContent.slice(start+INTRO_FALL_SHAKE_TEXT.length)));introShakeTargets.push(span);break;}
 }else {const plain=RichText.plain(text),start=plain.indexOf(INTRO_FALL_SHAKE_TEXT);node.replaceChildren(document.createTextNode(plain.slice(0,start)),span,document.createTextNode(plain.slice(start+INTRO_FALL_SHAKE_TEXT.length)));introShakeTargets.push(span);}
}
function updateIntroTextEffects(){
 if($('creator-screen').hidden)return;
 for(const span of introShakeTargets){if(span.dataset.played==='true')continue;const rect=span.getBoundingClientRect();if(rect.top<=window.innerHeight*.85&&(rect.bottom??rect.top+1)>=0&&(rect.height??1)>0){span.dataset.played='true';}}
}
function startLibraryIntro() {
  if(typeof ScreenLoading!=="undefined"&&!ScreenLoading.active)return ScreenLoading.run(startLibraryIntro);
  if (hasRun && !player.dead) return showGame();
  libraryGuideKnown=false;
  libraryNameEntered=false;
  showCreator();
  openLibraryScene(0);
}
function skipLibraryIntro(){
 if($('creator-screen').hidden||libraryScene===null||libraryScene>=7&&libraryScene<=10)return;
 openLibraryScene(libraryNameEntered?LIBRARY_RACE:LIBRARY_NAME_SCENE);
}
function openLibraryScene(index) {
  if(typeof ScreenLoading!=="undefined"&&!ScreenLoading.active)return ScreenLoading.run(()=>openLibraryScene(index));
  if(index>=LIBRARY_GENDER&&index<=10){index=libraryNameEntered?10:LIBRARY_NAME_SCENE;if(index===10)CreatorBook.openIdentity();}
  introShakeTargets=[];
  libraryScene=index;
  const scene=index===LIBRARY_NAME_SCENE?libraryNameScene:LIBRARY_SCENES[index];
  if(scene?.revealGuide)libraryGuideKnown=true;
  const name=$('library-speaker-name');name.hidden=index<5||!scene;name.textContent=name.hidden?'':libraryGuideKnown?'소노':'???';
  const greetingName=$('library-greeting-speaker');greetingName.hidden=!scene?.greeting;greetingName.textContent=scene?.greeting?(libraryGuideKnown?'소노':'???'):'';
  renderLibraryCreatorStage();
  if (index===0) {
    const entries=CONTENT_DATA.settings.libraryIntro.fallParagraphs,configured=new Set(entries.map(e=>e.id));
    for(const id of [...Array.from({length:8},(_,i)=>'library-fall-p-'+(i+1)),'library-first-line','library-impact-lead']){const n=$(id);if(n)n.hidden=!configured.has(id);}
    for(const entry of entries){const node=$(entry.id);if(node){node.hidden=false;writeLibraryText(node,entry.text);}}
    for(const beat of $('library-fall').querySelectorAll?.('.library-fall-beat')||[]){const lines=[...beat.querySelectorAll('p[id]')];beat.hidden=lines.length>0&&lines.every(p=>p.hidden);}
    $('library-open-book').textContent=CONTENT_DATA.settings.libraryIntro.openBookLabel;
    const cause=openingLibraryCause();
    writeLibraryText($('library-fall-opening'),openingLibraryText(cause));
    $('library-fall-opening').focus({preventScroll:true});
    window.scrollTo(0,0);
    updateLibraryFall();
    return;
  }
  if (!scene) {
    $('library-scene-choices').replaceChildren();
    renderCreator();
    const traitsTitle=$('creator-title');
    traitsTitle.focus({preventScroll:true});
    window.scrollTo(0,0);
    return;
  }
  const heading=$('library-scene-title');
  RichText.set(heading,scene.title);
  const paragraphs=scene.paragraphs || scene.text.split('\n\n');
  const speech=index>=5;
  const textPanel=$('library-scene-text');
  textPanel.dataset.speech=String(speech);
  textPanel.replaceChildren(name,...paragraphs.map((text,i)=>{
    const line=document.createElement('p');line.className='library-paragraph';
    writeLibraryText(line,text);
    return line;
  }));
  $('library-dialogue').hidden=!scene.greeting;
  $('library-storyteller').hidden=!(speech||scene.greeting);
  $('library-greeting').hidden=!scene.greeting;
  writeLibraryText($('library-greeting'),scene.greeting||'',true);
  if(index===LIBRARY_NAME_SCENE){
    const label=document.createElement('label'),input=document.createElement('input');
    label.className='library-name-entry';input.setAttribute('aria-label','이름');input.id='library-name-input';input.type='text';input.maxLength=20;input.autocomplete='off';input.value=draft.name==='여행자'?'':draft.name||'';label.append(input);textPanel.append(label);
    const proceed=button('이 이름으로 기록한다.',()=>{const value=input.value.trim();if(!value){input.focus();return;}draft.name=value;libraryNameEntered=true;openLibraryScene(10);});
    input.addEventListener('keydown',e=>{if(e.key==='Enter'&&!e.isComposing){e.preventDefault();proceed.click();}});
    $('library-scene-choices').replaceChildren(proceed);heading.focus();window.scrollTo(0,0);alignLibraryPortrait();return;
  }
  const choices=scene.choices;
  $('library-scene-choices').replaceChildren(...choices.map(([label,next])=>button(label,()=>{
    if (libraryScene!==index) return;
    if (index===LIBRARY_RACE&&!draft.races.length) return;
    if (index===LIBRARY_GENDER) draft.gender=label.startsWith('남성')?'남성':'여성';
    openLibraryScene(next);
  })));
  if (index===LIBRARY_APPEARANCE || index===LIBRARY_RACE) renderCreator();
  heading.focus();
  window.scrollTo(0,0);
  updateIntroTextEffects();
  alignLibraryPortrait();
}
function renderLibraryCreatorStage() {
  const staged=libraryScene!==null;
  const scene=libraryScene===LIBRARY_NAME_SCENE?libraryNameScene:LIBRARY_SCENES[libraryScene];
  const falling=libraryScene===0;
  const configuring=staged&&libraryScene>=LIBRARY_GENDER&&libraryScene<=10;
  const showSono=!!scene&&(libraryScene>=5||!!scene.greeting);
  $('creator-sono-outside').hidden=!showSono;
  $('library-storyteller').hidden=!showSono;
  $('trait-summary-dock').hidden=!!scene||falling;
  $('creator-screen').dataset.stage=configuring?'configure':staged?'intro':'free';
  $('library-skip-controls').hidden=!staged||configuring||libraryScene===LIBRARY_NAME_SCENE;
  $('creator-title').textContent=libraryScene===10?'새 삶':'도서관';
  $('library-scene-title').hidden=configuring;
  $('library-fall').hidden=!falling;
  const immersive=!!scene && !configuring;
  $('creator-header').hidden=falling || immersive;
  $('library-story').dataset.immersive=String(immersive);
  $('library-story').hidden=!scene;
  $("library-scene-choices").hidden=!scene;
  $('creator-intro').hidden=falling || !!scene;
  $('creator-appearance-page').hidden=true;
  $('creator-race-page').hidden=true;
  $('creator-other-pages').hidden=falling || !!scene;
  $('creator-screen').dataset.book=String(!falling&&!scene);
  $('creator-name-field').hidden=falling || !!scene;
  $('creator-points').hidden=falling||!!scene;
  if (libraryScene===LIBRARY_RACE) {
    const next=$('library-scene-choices').children[0];
    if (next) next.disabled=!draft.races.length;
  }
}

function updateLibraryFall() {
  updateIntroTextEffects();
  const fall=$('library-fall');
  if (fall.hidden || $('creator-screen').hidden) return;
  const firstLineTop=$('library-first-line').getBoundingClientRect().top;
  const impactTop=$('library-impact-lead').getBoundingClientRect().top;
  const progress=clamp((window.innerHeight-firstLineTop)/Math.max(1,impactTop-firstLineTop),0,1);
  fall.style.setProperty('--fall-line', (progress*34)+'px');
  fall.dataset.landed=String(progress===1);
}

function alignLibraryPortrait(){
 if(typeof requestAnimationFrame!=='function')return;
 requestAnimationFrame(()=>{const dock=$('creator-sono-outside');if(dock.hidden)return;dock.style.setProperty('--sono-dialogue-offset','0px');const target=$('library-scene-text').dataset.speech==='true'?$('library-scene-text'):$('library-dialogue');const layout=$('creator-layout');dock.style.setProperty('--sono-dialogue-offset',(Math.max(0,target.getBoundingClientRect().top-layout.getBoundingClientRect().top)+24)+'px');});
}
window.addEventListener('resize',alignLibraryPortrait);
