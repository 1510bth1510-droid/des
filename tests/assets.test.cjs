const {fs,assert}=require('./harness.cjs'),path=require('path');
// HTML이 CSS 파일에 덮어써지는 패키징 오류와 잘못된 외부 스타일 경로를 검사합니다.
const root=path.resolve(__dirname,'..');let checked=0;
for(const relative of ['index.html','editor/index.html','cooking-editor/index.html']){
 const file=path.join(root,relative),html=fs.readFileSync(file,'utf8');
 for(const [,href]of html.matchAll(/<link\b[^>]*\brel="stylesheet"[^>]*\bhref="([^"]+)"/g)){
  const cssFile=path.resolve(path.dirname(file),href.split(/[?#]/)[0]);assert(fs.existsSync(cssFile),'Missing stylesheet: '+href);
  const css=fs.readFileSync(cssFile,'utf8');assert(css.trim().length>0,'Empty stylesheet');assert(!/<\s*(?:!doctype|html|head|body|script|link)\b/i.test(css),'HTML was written into CSS: '+cssFile);
  let depth=0,rules=0;for(const token of css.match(/\/\*[\s\S]*?\*\/|"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'|[{}]/g)||[]){if(token==='{'){depth++;rules++;}if(token==='}')assert(--depth>=0,'Unbalanced CSS block');}
  assert.equal(depth,0,'Unclosed CSS block');assert(rules>0,'Stylesheet contains no rules');checked++;
 }
}
assert.equal(checked,14);console.log('PASS: packaged game/editor stylesheet paths, CSS contents and block structure');
