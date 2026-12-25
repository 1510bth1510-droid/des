"use strict";

// 진입점: 데이터와 기능 스크립트 로드 후 화면 이벤트만 연결합니다.
// 브라우저 기본 dialog가 초점 이동·Esc 닫기·배경 입력 차단을 담당합니다.
for (const dialog of document.querySelectorAll("dialog")) {
  const status = paragraph("", "popup-status help-text");
  status.setAttribute("role", "status");
  dialog.append(status);
}
for (const opener of document.querySelectorAll("[data-popup]")) opener.addEventListener("click", () => {
  render();
  if(opener.dataset.popup==='jobs-dialog')renderJobs(true);
  if(opener.dataset.popup==='journal-dialog')renderJournal();
  $(opener.dataset.popup).showModal();
});
for (const close of document.querySelectorAll("[data-close]")) close.addEventListener("click", () => close.closest("dialog").close());
for (const [id, j] of Object.entries(JOBS)) {
  const n = document.createElement("option");
  n.value = id;
  n.textContent = j.name;
  $("job-select").append(n);
}
for (const [id, label] of Object.entries(SOCIALS)) {
  const n = document.createElement("option");
  n.value = id;
  n.textContent = label;
  $("social-select").append(n);
}
$("job-select").value = player.job;
$("social-select").value = player.social;
$("job-select").addEventListener("change", () => {
  if (battle) return;
  if(developer.enabled)forceJob($("job-select").value);else changeJob($("job-select").value);
  checkDeath();
  render();
});
$("social-select").addEventListener("change", () => {
  if (battle) return;
  player.social = $("social-select").value;
  render();
});
$("start-button").addEventListener("click", startLibraryIntro);
$('library-skip').addEventListener('click',skipLibraryIntro);
$('creation-preset-edit').addEventListener('click',()=>openLibraryScene(LIBRARY_RACE));
$('creation-preset-save').addEventListener('click',saveCreationPreset);
$('creation-preset-load').addEventListener('click',loadCreationPreset);
$("library-open-book").addEventListener("click", () => { if (libraryScene===0) openLibraryScene(2); });
window.addEventListener("scroll", updateLibraryFall, {passive:true});
window.addEventListener("resize", updateLibraryFall);
$("back-button").addEventListener("click", showTitle);
$("home-link").addEventListener("click", showTitle);
$("rest-button").addEventListener("click", () => {
  if (battle) return;
  arrive("rest");
  render();
});
$("sleep-button").addEventListener("click", () => {
  if (battle) return;
  arrive("sleep");
  render();
});
$("create-button").addEventListener("click", commitCharacter);
$("creator-back").addEventListener("click", showTitle);
$("name-input").addEventListener('input', () => {
  draft.name = $('name-input').value.slice(0, 20);
  const input=$('name-input'), start=input.selectionStart, end=input.selectionEnd;
  renderCreator();
  input.setSelectionRange?.(start,end);
});
$('age-input').addEventListener('change',()=>{const n=Number($('age-input').value);if(!Number.isFinite(n))return;draft.startingAge=n;renderCreator();});
$("height-input").addEventListener("input", () => {
  draft.height = Number($("height-input").value);
  $("height-label").textContent = `키 ${draft.height}cm`;
});
$("settings-button").addEventListener("click", toggleSettings);
$("save-button").addEventListener("click", saveGameFile);
$("continue-button").addEventListener("click",()=>continueLocalJourney());
$("exit-button").addEventListener("click", () => {
  window.close();
  // A normal browser tab may refuse script-initiated closing.
  setTimeout(() => window.location.replace("about:blank"), 0);
});
$("previous-autosave-button").addEventListener("click",()=>continueLocalJourney(true));
$("load-button").addEventListener("click", ()=>$("load-file").click());
$("load-file").addEventListener("change", () => loadPickedGame($("load-file")));
$("settings-back").addEventListener("click", closeSettings);
document.querySelector?.('#game-screen .story-panel')?.addEventListener('click',e=>{if(typeTimer!==null&&!e.target.closest('button,a,input,select,textarea'))finishTypewriter();});
$("map-dialog").addEventListener("close",()=>{player.caravanSelecting=false;});
$("map-button").addEventListener("click", () => {
  renderMap();
  $("map-dialog").showModal();
});
meta = readMeta();
renderJourneyContinue();
validateData();
validateGuildData();
render();

$('creator-return').addEventListener('click',()=>{$('creator-back').click();});
