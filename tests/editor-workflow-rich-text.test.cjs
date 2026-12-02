const assert=require('assert'),R=require('../shared/rich-text.js'),W=require('../editor/workflow.js'),E=require('../editor/model.js');
assert.equal(R.sanitize('첫 줄\n둘째<br><strong>강조</strong>'),'첫 줄\n둘째<br><strong>강조</strong>');
assert.equal(R.plain('<b>이름</b><br>다음'),'이름\n다음');
for(const html of ['<script>alert(1)</script>','<img src=x onerror=evil()>','<svg><script>x</script></svg>','<iframe src="x"></iframe>'])assert(!/<(?:script|img|svg|iframe)/i.test(R.sanitize(html)));
assert(!R.sanitize('<a href="javascript:evil()" onclick="evil()">링크</a>').includes('href'));
assert(!R.sanitize('<a href="jav&#97;script:evil()">링크</a>').includes('href'));
assert(!R.sanitize('<span style="background-image:url(x);position:fixed;color:red" onclick="x">텍스트</span>').includes('url('));
assert(R.sanitize('<span style="color:red;font-size:20px">글자</span>').includes('--rich-color:red'));
assert(R.sanitize('<a href="https://example.com/?a=1&b=2">링크</a>').includes('https://example.com/?a=1&amp;b=2'));
let checks=0;const session=new W.Session(),project={format:'eldria-content-v1',value:'<b>문장</b>'};const validate=()=>{checks++;return [];};session.validate(project,validate);session.validate(project,validate);assert.equal(checks,1);const payload=session.compile(project);assert.strictEqual(session.compile(project),payload);assert.deepEqual(E.parse(payload.js),project);session.touch();project.value+='\n둘째';session.validate(project,validate);assert.equal(checks,2);assert.notStrictEqual(session.compile(project),payload);
class File{constructor(value){this.value=value;this.lastModified=1;this.reads=0;this.writes=0;this.failOnce=false;}async getFile(){return {lastModified:this.lastModified,size:Buffer.byteLength(this.value),text:async()=>{this.reads++;return this.value;}};}async createWritable(){const file=this;let next;return {async write(text){if(file.failOnce){file.failOnce=false;throw Error('disk failure');}next=text;},async close(){file.value=next;file.lastModified++;file.writes++;},async abort(){}};}}
(async()=>{
 const prior='const CONTENT_DATA = '+JSON.stringify({format:'eldria-content-v1',value:'old'})+';',js=new File(prior),json=new File('{}'),backup=new File(''),index=new File('<script src="data/content.js"></script>'),files={'content.js':js,'content.json':json,'content.backup.js':backup};let handles=0;
 const dir={async getFileHandle(){return index;},async getDirectoryHandle(){handles++;return {async getFileHandle(name){return files[name];}};}};
 const writer=new W.FolderWriter(E.parse),first=session.compile(project);await writer.apply(dir,first);assert.equal(backup.value,prior);assert.equal(json.value,first.json);assert.equal(js.value,first.js);assert.equal(js.reads,1);assert.equal(handles,1);
 await writer.apply(dir,first);assert.equal(js.writes,1);assert.equal(backup.writes,1);assert.equal(js.reads,1);assert.equal(handles,1);
 session.touch();project.value='new';const second=session.compile(project);await writer.apply(dir,second);assert.equal(backup.value,first.js);assert.equal(js.reads,1);
 js.value='const CONTENT_DATA = '+JSON.stringify({format:'eldria-content-v1',value:'external'})+';';js.lastModified++;await writer.apply(dir,second);assert(backup.value.includes('external'));assert.equal(js.reads,2);
 session.touch();project.value='failed';const third=session.compile(project);json.failOnce=true;await assert.rejects(writer.apply(dir,third),/복구/);assert.equal(js.value,second.js);assert.equal(json.value,second.json);
 const race=new W.Session(),snapshot=race.compile({x:1});race.touch();assert.notEqual(race.revision,snapshot.revision);
 console.log('PASS: HTML/newlines and unsafe markup removal; one validation/serialization per revision; folder handle reuse; unchanged apply skips writes; external edits backed up; partial writes roll back; in-flight revisions remain distinguishable');
})().catch(e=>{console.error(e);process.exitCode=1;});
