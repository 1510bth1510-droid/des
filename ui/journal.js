"use strict";

let journalTab='records';
function openQuestLetter() {
  const active=player.guild.active;
  if (!active) return;
  $('quest-letter-title').textContent="의뢰문 / "+active.quest.name;
  $('quest-letter-details').replaceChildren(...questLetterDetails(active).map(line=>paragraph(line)));
  $('quest-letter-dialog').showModal();
}
function renderJournal() {
  if(journalTab==='enemies')journalTab='creatures';
  if(journalTab==='notes'&&!genuineCount('blankNotebook'))journalTab='records';
  const tabs=$('journal-tabs');
  tabs.replaceChildren();
  for (const [id,label] of [['records','모험 기록'],['lore','세계 기록'],['plants','식물 도감'],['creatures','생물 도감'],['items','아이템 도감'],['named','네임드 NPC 도감'],['notes','자유 메모'],['achievements','도전과제']]) {
    if(id==='notes'&&!genuineCount('blankNotebook'))continue;
    const control=button(label,()=>{journalTab=id;renderJournal();});
    control.setAttribute('aria-pressed',String(journalTab===id));
    tabs.append(control);
  }
  const root=$('journal-content');
  root.replaceChildren();
  if (journalTab==='creatures') {renderEvolutionBestiary(root);return;}
  if (journalTab==='plants') {renderPlantJournal(root);return;}
  if (journalTab==='lore') {
    const lore=CONTENT_DATA.settings.worldLore;
    const loreParagraph=text=>paragraph(text,'help-text',true);
    if (!lore) {
      root.append(paragraph('세계 기록이 없습니다.'));
      return;
    }
    const section=(title,...entries)=>{
      const details=document.createElement('details');
      details.className='item-card';
      const summary=document.createElement('summary');
      summary.textContent=title;
      details.append(summary,...entries);
      return details;
    };
    for (const [title,description] of lore.chapters || []) root.append(section(title,loreParagraph(description)));
    const categories=new Map();
    for (const creature of lore.creatures || []) {
      if (!categories.has(creature.category)) categories.set(creature.category,[]);
      categories.get(creature.category).push(loreParagraph(creature.name+" / "+creature.record+
        (creature.description?" - "+creature.description:'')));
    }
    for (const index of player.mageVisit.asked) {
      const [question, , history]=MAGE_QUESTIONS[index];
      root.append(section(question,loreParagraph(history)));
    }
    for (const index of player.mageVisit.shown) {
      const {label,answer}=MAGE_EVIDENCE[index];
      root.append(section(label,loreParagraph(answer)));
    }
    const bestiary=[...categories].map(([title,entries])=>section(title,...entries));
    root.append(section('생태와 전승',...bestiary));
    return;
  }
  if (journalTab==='achievements') {
    for (const [id,entry] of Object.entries(ACHIEVEMENTS)) root.append(paragraph(entry.name+" / "+(meta.achievements[id] ? meta.achievements[id]+'일째 달성' : '미달성')+" / "+entry.description));
    return;
  }
  if (journalTab==='notes') {
    const notes=document.createElement('textarea');
    notes.value=player.journal.notes;
    notes.rows=12;
    notes.maxLength=20000;
    notes.setAttribute('aria-label','모험 자유 메모');
    notes.placeholder='기억하고 싶은 내용을 자유롭게 적으세요.';
    notes.addEventListener('input',()=>{player.journal.notes=notes.value.slice(0,20000);});
    root.append(notes);
    return;
  }
  if (journalTab==='records') {
    if (player.guild.active) root.append(button('진행 중인 의뢰문 열기',openQuestLetter));
    if (player.travel) root.append(paragraph("현재 목적지 / "+REGIONS[player.travel.destination].name+" / 남은 이동 "+player.travel.remaining+'회'));
    for (const order of player.craftOrders.filter(order=>!order.claimed)) {
      root.append(paragraph("제작 의뢰 / "+(GOODS[order.output]?.name || '장비')+" / "+(order.readyAt<=player.elapsedHours?'수령 가능':Math.ceil((order.readyAt-player.elapsedHours)/24)+'일 남음')));
    }
    for (const entry of [...player.journal.records].reverse()) root.append(paragraph(entry.day+"일째 / "+(REGIONS[entry.region]?.name || '')+" / "+entry.text));
  } else {
    const entries=Object.entries(player.journal[journalTab]).filter(([id])=>journalTab!=='enemies'||!id.startsWith('named:'));
    entries.sort(([,a],[,b])=>a.name.localeCompare(b.name,'ko'));
    for (const [id,entry] of entries) {
      const card=document.createElement('article');
      card.className='item-card';
      const details=document.createElement('details');
      const summary=document.createElement('summary');
      const currentEnemy=journalTab==='enemies' && id!=='socialEncounter' ? ENEMIES[id] : null;
      summary.textContent=currentEnemy?.name || entry.name;
      if(journalTab==='enemies'&&id==='phoenix'){const holder=document.createElement('div');holder.className='journal-portrait-frame';const portrait=document.createElement('img');portrait.src='assets/phoenix/portrait.png';portrait.alt='피닉스';portrait.className='phoenix-portrait';const frame=document.createElement('img');frame.src='assets/phoenix/frame.png';frame.alt='';frame.className='journal-portrait-border';holder.append(portrait,frame);details.append(holder);}
      details.append(summary,paragraph(entry.day+"일째 / "+(REGIONS[entry.region]?.name || '')+'에서 처음 기록'));
      if (entry.detail) details.append(paragraph(entry.detail));
      if (currentEnemy?.description || entry.description) details.append(paragraph(currentEnemy?.description || entry.description));
      if (journalTab==='named') details.append(paragraph(namedDead(id)?'사망':namedJoined(id)?'동료':'만난 적 있음'),paragraph('호감도 '+affinity(id)+' / 100'+(player.namedState[id]?.romance?" / 연인":'')));
      card.append(details);
      root.append(card);
    }
  }
  if (!root.children.length) root.append(paragraph('아직 기록이 없습니다.'));
}
