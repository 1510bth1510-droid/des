const {fs,assert,create}=require('./harness.cjs');
const root=require('path').resolve(__dirname,'..'),css=fs.readFileSync(root+'/theme-parchment.css','utf8');
// Parent background shorthands used to clear the paper image on immersive intro pages.
for(const [,selector,body] of css.matchAll(/([^{}]+)\{([^{}]*)\}/g)){
 if(!/\bbackground\s*:/.test(body))continue;
 assert(!/#creator-screen(?:\[[^\]]+\]|:not\([^)]*\)|:is\([^)]*\)|:has\([^}]*\))*\s*$/.test(selector), 'Obsolete creator background reset: '+selector);
}
assert(!css.includes('repeating-linear-gradient(90deg, transparent 0 var(--fall-line), #fff'));
const title=fs.readFileSync(root+'/ui/title-calendar.css','utf8');
assert(title.includes('width:min(512px,calc(100vw - 32px))'));
assert(title.includes('white-space:nowrap!important'));
assert(title.includes('letter-spacing:0!important'));
const html=fs.readFileSync(root+'/index.html','utf8');
const labels=[...html.matchAll(/<button id="(?:start|continue|previous-autosave|load)-button"[^>]*>([\s\S]*?)<\/button>/g)].map(m=>m[1].trim());
assert.equal(labels.length,4);
const g=create();
for(const viewport of [320,375,768,1280,1920]){
 const width=Math.min(512,viewport-32),m=g.run(`PixelPanels.choiceMetrics(64,${width})`),font=Math.max(14,Math.min(18,viewport*.011));
 const usable=width-2*(m.tile+8);
 for(const label of labels)assert(usable>=label.length*font, 'Menu label room: '+viewport+' / '+label);
}
console.log('PASS: obsolete intro background resets removed, no white fall overlay, title labels stay within button text space at 320-1920px');
