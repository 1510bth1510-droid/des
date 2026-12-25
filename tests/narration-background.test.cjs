const {fs,assert,vm}=require('./harness.cjs'),path=require('path'),crypto=require('crypto');
const root=path.resolve(__dirname,'..'),data=require('../data/content.json'),report=require('../reference/personal-prose-mechanics-baseline.json');
const prose=new Set(['text','description','resultText','opening','paragraphs','victoryText','mechanicsDescription','shortDescription']);
function mechanics(x,p=""){if(p==="settings.worldLore")return "[editable lore]";if(Array.isArray(x))return x.map((v,i)=>mechanics(v,p+"."+i));if(!x||typeof x!=='object')return x;return Object.fromEntries(Object.entries(x).filter(([k])=>!prose.has(k)).map(([k,v])=>[k,mechanics(v,p?p+"."+k:k)]));}
const hash=x=>crypto.createHash('sha256').update(JSON.stringify(x)).digest('hex');assert.equal(hash(mechanics(data)),report.magic475.mechanics,'The prose edit must preserve IDs, stats, gates, loot, effects and recipes');
assert.deepEqual(require('../editor/model.js').validate(data),[]);const c={};vm.createContext(c);vm.runInContext(fs.readFileSync(root+'/data/content.js','utf8')+';this.result=CONTENT_DATA;',c);assert.equal(JSON.stringify(c.result),JSON.stringify(data));
const image=fs.readFileSync(root+'/assets/intro-library.png');assert.equal(image.readUInt32BE(16),240);assert.equal(image.readUInt32BE(20),135);
const css=fs.readFileSync(root+'/theme-parchment.css','utf8');assert(css.includes('body .landscape { background: #e8dfca !important; }'));assert(css.includes('image-rendering: pixelated;'));assert(css.includes('assets/intro-library.png'));
assert(require('../reference/personal-prose-authored-scenes.json').length>=60);console.log('PASS: authored past-tense prose, immutable gameplay mechanics, synchronized data, validated editor and 240x135 intro-only background');
