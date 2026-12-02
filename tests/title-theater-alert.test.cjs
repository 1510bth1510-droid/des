const {fs,vm,assert}=require('./harness.cjs'),path=require('path'),crypto=require('crypto');
const root=path.resolve(__dirname,'..'),c={};vm.createContext(c);vm.runInContext(fs.readFileSync(root+'/assets/title-calendar-images.js','utf8')+';this.images=TITLE_CALENDAR_IMAGES;',c);
const hashes=require('../reference/title-theater-asset-hashes.json');
for(const [name,hash]of Object.entries(hashes)){const file=fs.readFileSync(root+'/assets/title-calendar/'+name),embedded=Buffer.from(c.images[name].split(',')[1],'base64');assert(file.equals(embedded));assert.equal(crypto.createHash('sha256').update(file).digest('hex'),hash);}
const css=fs.readFileSync(root+'/ui/title-calendar.css','utf8');
assert(!css.includes('#calendar-alert'));assert(!/blur\(/.test(css));assert(css.includes('body #world-backdrop > #title-backdrop{display:block!important'));assert(css.includes('#title-backdrop[hidden]{display:none!important}'));
const code=fs.readFileSync(root+'/ui/title-calendar.js','utf8');assert(code.includes("window.alert('씨발 너 뭐야?')"));assert(!code.includes("createElement('dialog')"));assert(code.includes('backdrop.src=TITLE_CALENDAR_IMAGES[file]'));
console.log('PASS: exact supplied theater images, dedicated IMG overrides legacy child hiding, native alert only and no simulated dialog CSS or blur');
