'use strict';
let portraitMood={emotion:'평온함',until:0,event:null},portraitPreview='평온함';
const portraitBlink={closed:false,at:Date.now()+3500,until:0};
function setPortraitEmotion(emotion,duration=8000){if(!FaceRig.expressions[emotion])return false;portraitMood.emotion=emotion;portraitMood.until=Date.now()+duration;syncPlayerPortrait();return true;}
function portraitReact(text){
 const rules=[['절망',/절망|모두 죽|희망.*없|정신.*0/],['사랑',/사랑|입맞춤|연인|청혼/],['수치심',/구경꾼|따가운 시선|돌에 맞|낙인/],['질투',/질투|시샘/],['혐오',/구더기|썩은 냄새|역겨/],['공포',/공포|두려|겁에|납치/],['분노',/분노|격분|빼앗|강탈/],['후회',/후회|돌이킬/],['연민',/도움을 청|부상당한|굶주린/],['안도',/구출|구해|무사히|치료|회복/],['슬픔',/슬픔|우울|장례|묻습니다/],['놀람',/갑자기|튀어나|기습/],['흥미',/발견|낯선|살핍/],['감탄',/장관|거대한.*날개|피닉스/],['희망',/기회|희망/],['만족',/보상|보수|품삯|완성/],['기쁨',/기쁨|기분이 좋|축하/],['혼란',/혼란|같은 날짜|다른 방향/],['불안',/수배|검문|위협/],['어색함',/어색|말없이 마주/],['지루함',/지루|할 일|조용한 주방/],['동경',/동경|존경/],['즐거움',/노래|흥얼|공연/]];
 const found=rules.find(([,p])=>p.test(String(text)));if(found)setPortraitEmotion(found[0]);
}
function currentPortraitEmotion(){if(player.dead)return '절망';return Date.now()<portraitMood.until?portraitMood.emotion:'평온함';}
function paintPortrait(root,a,emotion,closed,up=0){if(!root)return;if(a?.customPortrait){const signature='custom:'+a.customPortrait;root.className='player-face';root.setAttribute('role','img');root.setAttribute('aria-label','사용자 초상');if(root.dataset.signature===signature)return;root.dataset.signature=signature;const img=document.createElement('img');img.src=a.customPortrait;img.alt='';img.dataset.customPortrait='true';root.replaceChildren(img);return;}const plan=FaceRig.plan(a,emotion,closed,{up}),signature=JSON.stringify(plan);root.className='player-face';root.setAttribute('role','img');root.setAttribute('aria-label',(emotion==='평온함'?'기본 표정':emotion)+(closed?" / 눈 감음":''));if(root.dataset.signature===signature)return;root.dataset.signature=signature;root.replaceChildren(...plan.map((l,i)=>{const img=document.createElement('img');img.src=l.src;img.alt='';img.width=64;img.height=64;img.style.zIndex=String(i);img.style.opacity=String(l.opacity);img.dataset.layer=l.id;return img;}));}
function syncPlayerPortrait(){
 if(draft){if(typeof CreatorBook!=='undefined')CreatorBook.syncPreview();paintPortrait($('creator-portrait'),draft,portraitPreview,false,draftStats().up);paintPortrait($('race-portrait'),draft,portraitPreview,false,draftStats().up);}
 if(hasRun){const key=currentEvent+':'+player.eventCount;if(portraitMood.event!==key){portraitMood.event=key;const map={passingSadness:'슬픔',passingJoy:'기쁨',prisonCell:'수치심',prisonEscort:'불안',childReunion:'안도',loot:'만족',phoenixEncounter:'감탄',bardPerformance:'즐거움',emptyApothecary:'불안',snakeOilExposed:'혐오'};if(map[currentEvent]){portraitMood.emotion=map[currentEvent];portraitMood.until=Date.now()+10000;}}paintPortrait($('player-portrait'),player.appearance,currentPortraitEmotion(),portraitBlink.closed||player.dead,getStats().up);}
}
function renderPortraitOptions(root){
 $('creator-custom-portrait').replaceChildren();renderCustomPortraitControls($('creator-custom-portrait'));
 const expression=$('creator-mirror-expression');expression.replaceChildren(fieldSelect('표정 미리보기',portraitPreview,Object.keys(FaceRig.expressions),v=>{portraitPreview=v;syncPlayerPortrait();}));
 if(!Array.isArray(draft.faceAccessories)||draft.faceAccessoriesAuto!==false){const base={...draft};delete base.faceAccessories;draft.faceAccessoriesAuto=true;draft.faceAccessories=FaceRig.validAccessories(FaceRig.plan(base).map(x=>x.id).filter(x=>FaceRig.conflicts[x]));}
 for(const wing of ['angel','demon','eagle']){const label=document.createElement('label'),check=document.createElement('input');check.type='checkbox';check.checked=(draft.faceWings||FaceRig.phenotype(draft).wings).includes(wing);check.addEventListener('change',()=>{const current=draft.faceWings||FaceRig.phenotype(draft).wings;draft.faceWings=check.checked?[...new Set([...current,wing])]:current.filter(id=>id!==wing);renderCreator();});label.dataset.appearanceGroup='wings';label.append(check,document.createTextNode(({angel:'천사',demon:'악마',eagle:'독수리'}[wing])+' 날개'));root.append(label);const control=fieldSelect(({angel:'천사',demon:'악마',eagle:'독수리'}[wing])+' 날개색',draft.wingColors?.[wing]||{angel:'흰색',demon:'검정',eagle:'갈색'}[wing],['검정','흰색','갈색'],v=>{draft.wingColors={...draft.wingColors,[wing]:v};syncPlayerPortrait();});control.dataset.appearanceGroup='wings';root.append(control);}
 for(const [key,title]of [['cheekFur','볼의 털'],['furryMuzzle','주둥이']]){const label=document.createElement('label'),check=document.createElement('input');check.type='checkbox';check.checked=draft[key]??(key==='furryMuzzle'||FaceRig.phenotype(draft).full);check.addEventListener('change',()=>{draft[key]=check.checked;syncPlayerPortrait();});label.append(check,document.createTextNode(title));label.dataset.appearanceGroup='fur';root.append(label);}

 for(const [kind,title]of [['ear','귀'],['horn','뿔'],['tattoo','문신'],['scale','비늘']]){
  const group=document.createElement('fieldset'),legend=document.createElement('legend');legend.textContent=title;group.className='face-accessories';group.dataset.appearanceGroup=kind;group.append(legend);
  for(const[name,role]of Object.entries(FaceRig.accessoryGroups[kind])){
   const id='acc_'+role;const label=document.createElement('label'),input=document.createElement('input');input.type='checkbox';input.checked=draft.faceAccessories.includes(id);input.disabled=false;input.title='';input.setAttribute('aria-label',name);
   input.addEventListener('change',()=>{draft.faceAccessoriesAuto=false;draft.faceAccessories=FaceRig.validAccessories(input.checked?[...draft.faceAccessories,id]:draft.faceAccessories.filter(x=>x!==id));renderCreator();});label.append(input,document.createTextNode(name));group.append(label);
  }root.append(group);
 }
 $('creator-mirror-reset').replaceChildren(button('종족 기본',()=>{delete draft.faceAccessories;delete draft.appearanceCategories;delete draft.faceWings;delete draft.cheekFur;delete draft.furryMuzzle;draft.faceAccessoriesAuto=true;renderCreator();}));
}
if(typeof document.addEventListener==='function')setInterval(()=>{
 if(document.hidden||!hasRun||$('game-screen').hidden)return;const now=Date.now();if(!portraitBlink.closed&&now>=portraitBlink.at){portraitBlink.closed=true;portraitBlink.until=now+140;}else if(portraitBlink.closed&&now>=portraitBlink.until){portraitBlink.closed=false;portraitBlink.at=now+2800+Math.random()*4200;}syncPlayerPortrait();
},90);

function validCustomPortrait(value){
 return typeof value==='string'&&value.length<=2000000&&(/^https?:\/\/[^\s]+$/i.test(value)||/^data:image\/(png|jpeg|webp|gif);base64,[A-Za-z0-9+/=]+$/.test(value));
}
let customPortraitRequest=0;
function renderCustomPortraitControls(root){
 const box=document.createElement('details');box.className='custom-portrait-controls';
 const title=document.createElement('summary');title.textContent='사용자 초상';
 const file=document.createElement('input');file.type='file';file.accept='image/png,image/jpeg,image/webp,image/gif';file.setAttribute('aria-label','초상 파일');
 const url=document.createElement('input');url.type='url';url.placeholder='https://';url.setAttribute('aria-label','초상 이미지 링크');url.value=/^https?:/.test(draft.customPortrait||'')?draft.customPortrait:'';
 const status=paragraph('');status.setAttribute('aria-live','polite');
 const apply=src=>{if(!validCustomPortrait(src)){status.textContent='이미지 주소를 확인하세요.';return;}const request=++customPortraitRequest,target=draft,img=new Image();img.onload=()=>{if(request!==customPortraitRequest||target!==draft)return;draft.customPortrait=src;syncPlayerPortrait();status.textContent='적용됨.';};img.onerror=()=>{if(request===customPortraitRequest)status.textContent='이미지를 불러올 수 없습니다.';};img.src=src;};
 file.addEventListener('change',()=>{const f=file.files?.[0];if(!f)return;const request=++customPortraitRequest,target=draft;if(!/^image\/(png|jpeg|webp|gif)$/.test(f.type)){status.textContent='PNG, JPG, WebP, GIF 파일을 선택하세요.';return;}if(f.size>1500000){status.textContent='1.5MB 이하 이미지를 선택하세요.';return;}const reader=new FileReader();reader.onload=()=>{if(request===customPortraitRequest&&target===draft)apply(String(reader.result));};reader.onerror=()=>{status.textContent='파일을 읽을 수 없습니다.';};reader.readAsDataURL(f);});
 box.append(title,file,url,button('링크 적용',()=>apply(url.value.trim())),button('기본 외모',()=>{++customPortraitRequest;delete draft.customPortrait;syncPlayerPortrait();status.textContent='';url.value='';file.value='';}),status);root.append(box);
}
