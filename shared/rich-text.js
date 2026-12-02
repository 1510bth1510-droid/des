'use strict';
const RichText=(()=>{
 const allowed=new Set('b strong i em u s br p div ul ol li blockquote code pre span a hr sub sup h1 h2 h3 h4 h5 h6'.split(' ')),voids=new Set(['br','hr']);
 const escape=s=>String(s).replace(/&(?!(?:#\d+|#x[\da-f]+|[a-z][\da-z]+);)/gi,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;');
 const attr=s=>String(s).replace(/&/g,'&amp;').replace(/"/g,'&quot;').replace(/</g,'&lt;').replace(/>/g,'&gt;');
 function decode(value){return String(value).replace(/&#x([\da-f]+);/gi,(_,n)=>String.fromCodePoint(Math.min(0x10ffff,parseInt(n,16)))).replace(/&#(\d+);/g,(_,n)=>String.fromCodePoint(Math.min(0x10ffff,Number(n)))).replace(/&quot;/g,'"').replace(/&apos;/g,"'").replace(/&lt;/g,'<').replace(/&gt;/g,'>').replace(/&nbsp;/g,' ').replace(/&amp;/g,'&');}
 function safeURL(url){return !/[\u0000-\u0020<>"'`]/.test(url)&&!url.startsWith('//')&&(/^(https?:\/\/|mailto:|#)/i.test(url)||!/[&:]/.test(url));}
 function safeStyle(style){const out=[];for(const part of style.split(';')){const i=part.indexOf(':');if(i<0)continue;const k=part.slice(0,i).trim().toLowerCase(),v=part.slice(i+1).trim();if(['color','background-color'].includes(k)&&/^(#[\da-f]{3,8}|[a-z]{3,20}|rgba?\([\d.,%\s]+\))$/i.test(v)||k==='font-size'&&/^\d+(?:\.\d+)?(?:px|em|rem|%)$/.test(v)||k==='font-weight'&&/^(normal|bold|[1-9]00)$/.test(v)||k==='text-align'&&/^(left|right|center|justify)$/.test(v))out.push(k+':'+v+(k==='color'?';--rich-color:'+v:k==='background-color'?';--rich-background:'+v:''));}return out.join(';');}
 function sanitize(source){source=String(source??'').replace(/<(script|style|iframe|object|svg|math|template)\b[^>]*>[\s\S]*?(?:<\/\1\s*>|$)/gi,'').replace(/<!--[\s\S]*?-->/g,'');let out='',last=0;const token=/<\/?[a-z][^>]*>/gi;let m;
  while((m=token.exec(source))){out+=escape(source.slice(last,m.index));last=token.lastIndex;const name=m[0].match(/^<\/?([a-z][\da-z]*)/i)?.[1]?.toLowerCase();if(!allowed.has(name))continue;if(m[0].startsWith('</')){if(!voids.has(name))out+='</'+name+'>';continue;}let attrs='';const pairs=/([a-z][\w-]*)\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'=<>`]+))/gi;let a;while((a=pairs.exec(m[0]))){const key=a[1].toLowerCase(),value=decode(a[2]??a[3]??a[4]??'');if(key==='href'&&name==='a'&&safeURL(value))attrs+=' href="'+attr(value)+'" rel="noopener noreferrer"'+(value.startsWith('#')?'':' target="_blank"');else if(key==='title')attrs+=' title="'+attr(value)+'"';else if(key==='style'){const style=safeStyle(value);if(style)attrs+=' style="'+attr(style)+'"';}}out+='<'+name+attrs+'>';}
  return out+escape(source.slice(last));
 }
 function plain(source){return sanitize(source).replace(/<(?:br|hr)\b[^>]*>/gi,'\n').replace(/<\/(?:p|div|li|blockquote|pre|h[1-6])>/gi,'\n').replace(/<[^>]*>/g,'').replace(/&lt;/g,'<').replace(/&gt;/g,'>').replace(/&quot;/g,'"').replace(/&apos;|&#39;/g,"'").replace(/&nbsp;/g,' ').replace(/&#(\d+);/g,(_,n)=>String.fromCodePoint(Math.min(0x10ffff,Number(n)))).replace(/&amp;/g,'&');}
 function set(target,source){const html=sanitize(source);if('innerHTML' in target)target.innerHTML=html;else target.textContent=plain(source);target.classList?.add('rich-text');}
 function hasMarkup(source){return /<\/?[a-z][^>]*>/i.test(String(source));}
 return {sanitize,plain,set,hasMarkup,safeURL};
})();
if(typeof module!=='undefined')module.exports=RichText;
