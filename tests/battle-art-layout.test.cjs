const {create,assert,fs}=require('./harness.cjs');
create().run(`
draft=newTestDraft();commitCharacter();showGame();arrive('road');render();assert($('cooking-toggle').hidden);render();assert($('cooking-toggle').hidden);
arrive('intro');renderEvent();assert(!$('choices').textContent.includes('이름과'));assert(!$('choices').textContent.includes('이름을 묻는다'));
player.stats.inventorySlots=1000;testSetMoney(chefRestaurantPrice());forceJob('cook');arrive('shop_restaurant');buyChefRestaurant();enterChefSite('restaurant:'+player.region);render();assert(!$('cooking-toggle').hidden);render();assert(!$('cooking-toggle').hidden);leaveChefWork();render();assert($('cooking-toggle').hidden);
startBattle('phoenix');battle.started=true;const foe=living('enemy')[0];battle.bodyTargets={[foe.id]:'head'};Date={now:()=>PHOENIX_MOTION_EPOCH+650};const first=bodyFigure(foe,true);assert.equal(first.style.animationDelay,'-650ms');const head=first.children.find(p=>p.attributes['aria-label']?.startsWith('머리 '));assert(head);assert(head.children.some(n=>n.src==='assets/phoenix/head-choice.png'));Date={now:()=>PHOENIX_MOTION_EPOCH+925};const second=bodyFigure(foe,true);assert.equal(second.style.animationDelay,'-925ms');
battle=null;discoverJournalEntry('enemies','phoenix',ENEMIES.phoenix);journalTab='enemies';renderJournal();const all=n=>[n,...(n.children||[]).flatMap(all)];const frame=all($('journal-content')).find(n=>n.className==='journal-portrait-frame');assert(frame);assert.equal(frame.children[1].src,'assets/phoenix/frame.png');
`);
console.log('PASS: kitchen-only launcher, no identity question, continuing animation phase, selection sprite and portrait overlay');
