'use strict';
const EditorWorkflow=(()=>{
 class Session{
  constructor(){this.revision=0;this.checked=-1;this.compiled=-1;this.errors=[];this.payload=null;}
  touch(){this.revision++;}
  validate(project,check){if(this.checked!==this.revision){try{this.errors=check(project);}catch(e){this.errors=['데이터 구조를 확인하세요: '+e.message];}this.checked=this.revision;}return this.errors;}
  compile(project){if(this.compiled!==this.revision){const json=JSON.stringify(project);this.payload={revision:this.revision,json:json+'\n',js:'"use strict";\nconst CONTENT_DATA = '+json+';\n'};this.compiled=this.revision;}return this.payload;}
 }
 async function write(handle,text){const stream=await handle.createWritable();try{await stream.write(text);await stream.close();}catch(e){try{await stream.abort?.();}catch{}throw e;}}
 class FolderWriter{
  constructor(parse){this.parse=parse;this.target=null;}
  async targetFor(dir){if(this.target?.dir===dir)return this.target;const index=await dir.getFileHandle('index.html');if(!(await(await index.getFile()).text()).includes('data/content.js'))throw Error('게임의 index.html이 있는 폴더를 선택하세요.');const data=await dir.getDirectoryHandle('data');return this.target={dir,js:await data.getFileHandle('content.js'),json:await data.getFileHandle('content.json',{create:true}),backup:await data.getFileHandle('content.backup.js',{create:true}),prior:null,stamp:null};}
  async apply(dir,payload,progress=()=>{}){const t=await this.targetFor(dir),file=await t.js.getFile(),stamp=file.lastModified+':'+file.size;let prior=t.prior;
   if(prior===null||t.stamp!==stamp){prior=await file.text();this.parse(prior);}
   if(prior===payload.js){t.prior=prior;t.stamp=stamp;return {unchanged:true};}
   progress("이전 내용 보관 중...");await write(t.backup,prior);
   progress("변경사항 적용 중...");const results=await Promise.allSettled([write(t.js,payload.js),write(t.json,payload.json)]);
   if(results.some(r=>r.status==='rejected')){const recovery=await Promise.allSettled([write(t.js,prior),write(t.json,JSON.stringify(this.parse(prior))+'\n')]);t.prior=null;t.stamp=null;if(recovery.some(r=>r.status==='rejected'))throw Error('일부 파일 저장과 복구에 실패했습니다. data/content.backup.js에 이전 내용이 있습니다.');throw Error('저장에 실패해 이전 내용으로 복구했습니다.');}
   const updated=await t.js.getFile();t.prior=payload.js;t.stamp=updated.lastModified+':'+updated.size;return {unchanged:false};
  }
 }
 class DraftStore{
  constructor(key){this.key=key;this.db=null;}
  open(){if(typeof indexedDB==='undefined')return Promise.resolve(null);if(!this.db)this.db=new Promise((resolve,reject)=>{const r=indexedDB.open('eldria-editor-drafts',1);r.onupgradeneeded=()=>r.result.createObjectStore('drafts');r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error);});return this.db;}
  async save(project){try{const db=await this.open();if(db){await new Promise((resolve,reject)=>{const tx=db.transaction('drafts','readwrite');tx.objectStore('drafts').put(project,this.key);tx.oncomplete=resolve;tx.onerror=()=>reject(tx.error);tx.onabort=()=>reject(tx.error);});return;}}catch{}localStorage.setItem(this.key,JSON.stringify(project));}
  async load(){try{const db=await this.open();if(db){const saved=await new Promise((resolve,reject)=>{const r=db.transaction('drafts').objectStore('drafts').get(this.key);r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error);});if(saved)return saved;}}catch{}return JSON.parse(localStorage.getItem(this.key)||'null');}
 }
 return {Session,FolderWriter,DraftStore};
})();
if(typeof module!=='undefined')module.exports=EditorWorkflow;
