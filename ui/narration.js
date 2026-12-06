"use strict";

// ui/narration.js: 관련 기능을 한 곳에 모아 관리합니다.
function stopTypewriter() {
  if (typeTimer !== null) {
    clearInterval(typeTimer);
    typeTimer = null;
  }
}
function typeText(token, text, preservePrefix=false) {
  text=ProseStyle.narrate(currencyText(text));
  if (typeToken === token) return;
  stopTypewriter();
  typeToken = token;
  typeFullText = text;
  // 선택지는 미리 구성하되 서술이 끝나기 전에는 화면과 키보드 접근에서 숨깁니다.
  $("choices").hidden = true;
  const target = $("event-text");
  if(RichText.hasMarkup(text)){RichText.set(target,text);$('choices').hidden=false;return;}
  const prefix=preservePrefix&&text.startsWith(target.textContent)?target.textContent:"";
  target.textContent = prefix;
  const chars = Array.from(text);
  let i = Array.from(prefix).length;
  if (textSpeed===0 || devFlag('fastText') || window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) {
    RichText.set(target,text);
    $("choices").hidden = false;
    return;
  }
  if (i>=chars.length) {
    $("choices").hidden = false;
    return;
  }
  typeTimer = setInterval(() => {
    target.textContent += chars[i++];
    if (i >= chars.length) finishTypewriter();
  }, textSpeed);
}
function finishTypewriter() {
  stopTypewriter();
  RichText.set($("event-text"),typeFullText);
  $("choices").hidden = false;
}
function showGame() {
  if(typeof ScreenLoading!=="undefined"&&!ScreenLoading.active)return ScreenLoading.run(showGame);
  if(settingsOpen){settingsOpen=false;$("settings-screen").hidden=true;}
  $("creator-screen").hidden = true;
  $("title-screen").hidden = true;
  $("game-screen").hidden = false;
  document.body.classList.add("game-active");
  document.title = "여정 / 디스토르티오";
  render();
  $("chapter-title").focus();
}
function showTitle(e) {
  if(e)e.preventDefault();
  if(typeof ScreenLoading!=="undefined"&&!ScreenLoading.active)return ScreenLoading.run(()=>showTitle());
  renderJourneyContinue();
  if (e) e.preventDefault();
  stopTypewriter();
  $("game-screen").hidden = true;
  $("save-button").hidden = true;
  $("creator-screen").hidden = true;
  $("title-screen").hidden = false;
  document.body.classList.remove("game-active");
  document.title = "디스토르티오";
  if(typeof TitleCalendar!=='undefined')TitleCalendar.syncTitle();
  $("start-button").textContent = hasRun && !player.dead ? "모험 계속" : "시작";
  $("start-button").focus();
}
