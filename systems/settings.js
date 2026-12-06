'use strict';

/* 개발 도구는 설정에서 명시적으로 켰을 때만 작동합니다. 일반 플레이에 저장되지 않습니다. */
let settingsOpen = false,
  settingsReturn = null,
  settingsFallScroll = null;
const developer = {
  enabled: false,
  cheats: {},
  forceStatus: false,
  forceChoice: false,
  forcedOutcome: null,
  forceDeath: false,
  showHidden: false,
  freezeRandom: false,
  disabledEvents: [],
  forcing: false
};
function toggleSettings() {
  if(typeof ScreenLoading!=="undefined"&&!ScreenLoading.active)return ScreenLoading.run(toggleSettings);
  if (settingsOpen) return closeSettings();
  settingsReturn = ['title-screen', 'creator-screen', 'game-screen'].find(id => !$(id).hidden) || 'title-screen';
  settingsFallScroll = settingsReturn==='creator-screen' && libraryScene===0 ? window.scrollY : null;
  settingsOpen = true;
  $('save-button').hidden = true;
  for (const id of ['title-screen', 'creator-screen', 'game-screen']) $(id).hidden = true;
  $('settings-screen').hidden = false;
  renderSettings();
}
function closeSettings() {
  if(typeof ScreenLoading!=="undefined"&&!ScreenLoading.active)return ScreenLoading.run(closeSettings);
  settingsOpen = false;
  $('settings-screen').hidden = true;
  $(settingsReturn || 'title-screen').hidden = false;
  if (settingsReturn === 'creator-screen') renderCreator();else if (hasRun) render();
  if (settingsReturn==='creator-screen' && libraryScene===0 && settingsFallScroll!==null) {
    window.scrollTo(0,settingsFallScroll);
    updateLibraryFall();
  }
  settingsFallScroll=null;
  if (battle && !battle.waiting) pumpBattle();
}
const settingsLoadButton=$('load-button'),settingsSaveButton=$('save-button');
const TEXT_SPEED_KEY='distortio-text-speed';
let textSpeed=24;
try{const n=Number(localStorage.getItem(TEXT_SPEED_KEY));if(localStorage.getItem(TEXT_SPEED_KEY)!==null&&[0,6,12,24,48,80].includes(n))textSpeed=n;}catch{}
function setTextSpeed(n){if(![0,6,12,24,48,80].includes(n))return;textSpeed=n;try{localStorage.setItem(TEXT_SPEED_KEY,String(n));}catch{}if(typeTimer!==null)finishTypewriter();}
const ATTACK_FORMULA_KEY='eldria-preview-formulas';
let showAttackFormula=false;
try { showAttackFormula=localStorage.getItem(ATTACK_FORMULA_KEY)==='on'; } catch {}
function renderSettings() {
  const root = $('settings-content');
  root.replaceChildren();
  if(settingsLoadButton)root.append(settingsLoadButton);
  if(settingsSaveButton){settingsSaveButton.hidden=!hasRun;root.append(settingsSaveButton);}
  const speedControl=fieldSelect('텍스트 출력 속도',String(textSpeed),[['80','아주 느림'],['48','느림'],['24','보통'],['12','빠름'],['6','아주 빠름'],['0','즉시 표시']],value=>setTextSpeed(Number(value)));
  speedControl.querySelector('select')?.setAttribute('aria-label','텍스트 출력 속도');root.append(speedControl);
  if(typeof InterfaceLayout!=='undefined')InterfaceLayout.renderSettingsButton(root);
  renderMusicSettings(root);
  if(typeof TitleCalendar!=='undefined')TitleCalendar.renderSettings(root);
  const formulas=button("공격 미리보기 계산식 / "+(showAttackFormula?'켜짐':'꺼짐'),()=>{
    showAttackFormula=!showAttackFormula;
    try { localStorage.setItem(ATTACK_FORMULA_KEY,showAttackFormula?'on':'off'); } catch {}
    renderSettings();
  });
  formulas.setAttribute('aria-pressed',String(showAttackFormula));
  root.append(formulas);
  root.append(button(`개발자 모드: ${developer.enabled ? '켜짐' : '꺼짐'}`, () => {
    developer.enabled = !developer.enabled;
    $('developer-character').hidden = !developer.enabled;
    if(hasRun){renderWorld();renderMap();}
    if(draft&&!$('creator-screen').hidden)renderCreator();
    renderSettings();
  }));
  if (!developer.enabled) return;
  renderDeveloperConsole(root);
}
function eventBlocked(id) {
  return developer.enabled && developer.disabledEvents.includes(id);
}
