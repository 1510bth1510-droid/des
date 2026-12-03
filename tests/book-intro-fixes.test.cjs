const {create,assert,fs}=require('./harness.cjs'),g=create();
g.run(`
 for(const index of [2,3,4,5]){showCreator();openLibraryScene(index);assert(!$('library-story').hidden);assert($('library-scene-text').textContent.length>40);assert($('library-scene-text').children.length>=2);}
 for(const index of [7,8,9,10]){openLibraryScene(index);assert.equal(libraryScene,10);assert.equal($('creator-screen').dataset.book,'true');assert(!$('creator-other-pages').hidden);assert($('library-story').hidden);assert(!$('creator-points').hidden);assert.equal(CreatorBook.state.mark,0);}
 for(const [width,height]of [[1664,1080],[1408,900],[1536,1000],[1316,926]]){
  const oldScale=Math.floor(Math.min(Math.min(width,1152)/128,(height-180)/106));
  const current=CreatorBook.bookScale(width,height);assert(current>oldScale);assert(current>Math.floor(Math.min(width/128,Math.max(196,height-140)/98)));assert(current*98+42<=height);
 }
 for(let i=0;i<7;i++){const r=CreatorBook.markRect(i);assert.equal(r.x,22+5*i);assert.equal(r.y,31);assert(r.width>=5);}
 const markup=PixelPanels.paperMarkup(1152,1800,9);assert(!markup.includes('fill="#e8ddbf"'));assert(markup.includes('shape-rendering="crispEdges"'));
`);
const css=fs.readFileSync(__dirname+'/../ui/creator-book.css','utf8');assert(css.includes('z-index:-1!important'));assert(css.includes('#library-story {position:relative!important;z-index:2!important;}'));assert(!css.includes('display:flex;align-items:end;gap:0;z-index:6'));
console.log('PASS: visible text in intro scenes 2-5, all creation entry points open bookmark 1, enlarged viewport-safe book, native 128px bookmark coordinates and opaque seam-free backdrop layer');
