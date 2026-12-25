const {fs,vm,assert}=require('./harness.cjs'),path=require('path'),crypto=require('crypto');
const root=path.resolve(__dirname,'..'),c={};vm.createContext(c);vm.runInContext(fs.readFileSync(root+'/assets/title-calendar-images.js','utf8')+';this.images=TITLE_CALENDAR_IMAGES;',c);
const hashes=require('../reference/title-theater-asset-hashes.json');
for(const [name,hash]of Object.entries(hashes)){const file=fs.readFileSync(root+'/assets/title-calendar/'+name),embedded=Buffer.from(c.images[name].split(',')[1],'base64');assert(file.equals(embedded));assert.equal(crypto.createHash('sha256').update(file).digest('hex'),hash);}
const css=fs.readFileSync(root+'/ui/title-calendar.css','utf8');
assert(!css.includes('#calendar-alert'));assert(!/blur\(/.test(css));assert(css.includes('body #world-backdrop > #title-backdrop{display:block!important'));assert(css.includes('#title-backdrop[hidden]{display:none!important}'));
const code=fs.readFileSync(root+'/ui/title-calendar.js','utf8');
assert(!/window\.(?:alert|close)\(/.test(code));
assert(code.includes('backdrop.src=TITLE_CALENDAR_IMAGES[file]'));
assert.match(css,/#title-backdrop\{[^}]*object-fit:cover!important/);
assert.match(css,/#calendar-art img\{[^}]*object-fit:cover/);
assert.match(css,/:root body #title-background-switch \{\s*position:fixed!important/);
const create=require('./title-scene-harness.cjs');
for(const [width,height] of [[390,844],[1920,1080],[2560,1080],[1080,1920]]){
 const g=create();
 g.run('window.innerWidth='+width+';window.innerHeight='+height+';TitleCalendar.setYear(1487)');
 const {left,top,width:hitWidth,height:hitHeight}=g.hit.style;
 assert(parseFloat(left)>=0&&parseFloat(left)+parseFloat(hitWidth)<=width);
 assert(parseFloat(top)>=0&&parseFloat(top)+parseFloat(hitHeight)<=height);
}
console.log('PASS: original theater images, no popup or tab close, cover scaling and aligned calendar hit area');
