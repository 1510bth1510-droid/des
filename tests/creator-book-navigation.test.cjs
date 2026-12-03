const {create,assert}=require('./harness.cjs');const g=create();
g.run(`
 const makeElement=document.createElement;
 document.createElement=tag=>{const e=makeElement(tag);e.tagName=tag.toUpperCase();e.hidden=false;return e;};
 const proto=Object.getPrototypeOf($('creator-book'));
 proto.append=function(...xs){for(const x of xs){if(x.parentElement)x.parentElement.children=x.parentElement.children.filter(y=>y!==x);this.children.push(x);x.parentElement=this;}};
 proto.replaceChildren=function(...xs){for(const x of this.children)x.parentElement=null;this.children=[];this._text='';this.append(...xs);};
 proto.querySelector=function(s){if(s==='h4')return this.children.find(n=>n.tagName==='H4')||null;return null;};
 proto.querySelectorAll=function(s){const all=[];const walk=n=>{for(const x of n.children||[]){if(s==='.starting-items-grid > .trait-card'&&x.className?.includes('trait-card')&&n.className?.includes('starting-items-grid'))all.push(x);walk(x);}};walk(this);return all;};
 document.querySelector=()=>null;
 draft=newTestDraft();libraryScene=10;$('creator-screen').hidden=false;renderCreator();
 assert.equal($('creator-book-marks').children.length,7);
 assert.equal($('creator-book-grid').children.length,12);
 assert(CreatorBook.state.chapters[0].length>6);
 assert(CreatorBook.state.chapters[0].some(p=>p.topic.startsWith('종족')));
 assert(CreatorBook.state.chapters[0].some(p=>p.topic==='외모'));
 assert.equal(CreatorBook.state.chapters[5].length,2);
 assert.equal($('creator-book-prev').disabled,true);
 const male=$('creator-book-grid').children[0],female=$('creator-book-grid').children[1];
 assert(male.className.includes('book-gender-card'));assert(female.className.includes('book-gender-card'));
 male.children.find(n=>n.tagName==='BUTTON').fire('click');assert.equal(draft.gender,'남성');
 $('creator-book-grid').children[1].children.find(n=>n.tagName==='BUTTON').fire('click');assert.equal(draft.gender,'여성');
 assert.equal($('creator-mirror').hidden,false);
 for(let i=0;i<12;i++){const slot=$('creator-book-grid').children[i];assert.equal(slot.style.gridColumn,String(Math.floor(i/6)*3+i%2+1));assert.equal(slot.style.gridRow,String(Math.floor(i%6/2)+1));}
 assert.equal(CreatorBook.state.mark,0);assert.equal(CreatorBook.state.pages[0],0);

 $('creator-book-next').fire('click');
`);g.flush(20);
assert.equal(g.run('CreatorBook.state.pages[0]'),1);
g.run(`const raceCard=$('creator-book-grid').children[0],raceControl=raceCard.children.find(n=>n.tagName==='BUTTON');const beforeRace=JSON.stringify(draft.races);raceControl.fire('click');assert.notEqual(JSON.stringify(draft.races),beforeRace);$('creator-book-grid').children[0].children.find(n=>n.tagName==='BUTTON').fire('click');assert(draft.races.length>0);assert.equal(CreatorBook.state.pages[0],1);`);
g.run(`
 $('creator-book-marks').children[5].fire('click');assert.equal(CreatorBook.state.mark,5);
 assert.equal($('creator-book-title').textContent,'시작 장비');
 const card=$('creator-book-grid').children[0],id=card.dataset.startingItem;
 assert(id);card.children.find(n=>n.tagName==='BUTTON').fire('click');assert.equal(draft.startItems[id],true);
 assert.equal(CreatorBook.state.mark,5);assert.equal($('creator-book-grid').children.length,12);
 $('creator-book-marks').children[0].fire('click');assert.equal(CreatorBook.state.pages[0],1);
 assert.equal($('creator-book-note').textContent,'종족 / 복수 선택 시 혼혈');
 $('creator-book-marks').children[6].fire('click');assert.equal($('creator-book-note').textContent,'주목표');
`);
console.log('PASS: actual bookmark/page handlers, independent section positions, twelve slots after rerender and illustrated gender choices, starting-item selection and goal access');
