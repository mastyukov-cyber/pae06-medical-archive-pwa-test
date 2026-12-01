/* CP10.2 — reusable local password envelope, SOURCE ONLY. No storage or network. */
const FORMAT='PAE-ENCRYPTED-BACKUP',VERSION=1,ITERATIONS=600000;
const MAX_PLAIN=3000000,MAX_FILE=4100000,MAX_CIPHER=MAX_PLAIN+16;
const enc=new TextEncoder();
const fail=code=>{throw new Error(code)};
const exact=(o,keys)=>o!==null&&typeof o==='object'&&!Array.isArray(o)&&Object.getPrototypeOf(o)===Object.prototype&&Object.keys(o).length===keys.length&&keys.every(k=>Object.hasOwn(o,k));
// Decode keys before comparing, including escaped spellings. Bounded nesting and input.
export function parseStrictJson(text,maxBytes=MAX_PLAIN){
 if(typeof text!=='string'||text.length>maxBytes||enc.encode(text).length>maxBytes)fail('JSON_SIZE_INVALID');
 let i=0;const ws=()=>{while(i<text.length&&/[\x20\t\r\n]/.test(text[i]))i++};
 function str(){const start=i++;while(i<text.length){const c=text[i++];if(c==='\\'){if(i>=text.length)fail('JSON_INVALID');i++;}else if(c==='"'){try{return JSON.parse(text.slice(start,i))}catch{fail('JSON_INVALID')}}}fail('JSON_INVALID')}
 function value(depth){if(depth>12)fail('JSON_DEPTH_INVALID');ws();const c=text[i];
  if(c==='{'){i++;ws();const seen=new Set();if(text[i]==='}'){i++;return}for(;;){ws();if(text[i]!=='"')fail('JSON_INVALID');const k=str();if(seen.has(k))fail('JSON_DUPLICATE_KEY');seen.add(k);ws();if(text[i++]!==':')fail('JSON_INVALID');value(depth+1);ws();const d=text[i++];if(d==='}')return;if(d!==',')fail('JSON_INVALID')}}
  if(c==='['){i++;ws();if(text[i]===']'){i++;return}for(;;){value(depth+1);ws();const d=text[i++];if(d===']')return;if(d!==',')fail('JSON_INVALID')}}
  if(c==='"'){str();return}const token=/(?:true|false|null|-?(?:0|[1-9]\d*)(?:\.\d+)?(?:[eE][+-]?\d+)?)/y;token.lastIndex=i;const m=token.exec(text);if(!m)fail('JSON_INVALID');i=token.lastIndex;
 }
 value(0);ws();if(i!==text.length)fail('JSON_INVALID');return JSON.parse(text);
}
function api(){if(!globalThis.isSecureContext||!globalThis.crypto?.subtle||!globalThis.crypto?.getRandomValues)fail('WEBCRYPTO_UNAVAILABLE');return globalThis.crypto}
function scope(app){if(typeof app!=='string'||!/^PAE-[0-9]{2}$/.test(app))fail('APP_SCOPE_INVALID');return app}
function passwordBytes(password){if(typeof password!=='string'||password.length>1024||[...password].length<16)fail('PASSWORD_LENGTH');const bytes=enc.encode(password);if(bytes.length>1024){bytes.fill(0);fail('PASSWORD_LENGTH')}return bytes}
function b64(bytes){let s='';for(let i=0;i<bytes.length;i+=4096)s+=String.fromCharCode(...bytes.subarray(i,i+4096));return btoa(s)}
function unb64(s,min,max){if(typeof s!=='string'||s.length>4*Math.ceil(max/3)||s.length%4!==0||!/^[A-Za-z0-9+/]*={0,2}$/.test(s))fail('BASE64_INVALID');let raw;try{raw=atob(s)}catch{fail('BASE64_INVALID')}if(raw.length<min||raw.length>max||btoa(raw)!==s)fail('BASE64_INVALID');return Uint8Array.from(raw,c=>c.charCodeAt(0))}
function header(app,salt,iv){return {format:FORMAT,version:VERSION,app,kdf:'PBKDF2-HMAC-SHA256',iterations:ITERATIONS,cipher:'AES-256-GCM',salt,iv,tagBits:128}}
async function key(crypto,password,salt,usage){const bytes=passwordBytes(password);try{const material=await crypto.subtle.importKey('raw',bytes,'PBKDF2',false,['deriveKey']);return await crypto.subtle.deriveKey({name:'PBKDF2',hash:'SHA-256',salt,iterations:ITERATIONS},material,{name:'AES-GCM',length:256},false,[usage])}finally{bytes.fill(0)}}
export async function encryptBackup(text,password,app){scope(app);parseStrictJson(text);const crypto=api(),plain=enc.encode(text),salt=crypto.getRandomValues(new Uint8Array(32)),iv=crypto.getRandomValues(new Uint8Array(12)),h=header(app,b64(salt),b64(iv));try{const k=await key(crypto,password,salt,'encrypt');const cipher=new Uint8Array(await crypto.subtle.encrypt({name:'AES-GCM',iv,additionalData:enc.encode(JSON.stringify(h)),tagLength:128},k,plain));return JSON.stringify({...h,ciphertext:b64(cipher)})}finally{plain.fill(0)}}
export async function decryptBackup(text,password,app){scope(app);const o=parseStrictJson(text,MAX_FILE);if(!exact(o,['format','version','app','kdf','iterations','cipher','salt','iv','tagBits','ciphertext'])||o.format!==FORMAT||o.version!==VERSION||o.app!==app||o.kdf!=='PBKDF2-HMAC-SHA256'||o.iterations!==ITERATIONS||o.cipher!=='AES-256-GCM'||o.tagBits!==128)fail('ENVELOPE_DENIED');const salt=unb64(o.salt,32,32),iv=unb64(o.iv,12,12),cipher=unb64(o.ciphertext,17,MAX_CIPHER);const crypto=api(),h=header(app,o.salt,o.iv),k=await key(crypto,password,salt,'decrypt');let plain;try{plain=new Uint8Array(await crypto.subtle.decrypt({name:'AES-GCM',iv,additionalData:enc.encode(JSON.stringify(h)),tagLength:128},k,cipher));if(plain.length>MAX_PLAIN)fail('JSON_SIZE_INVALID');const result=new TextDecoder('utf-8',{fatal:true}).decode(plain);parseStrictJson(result);return result}catch{fail('DECRYPT_OR_CONTENT_DENIED')}finally{plain?.fill(0)}}
export const cryptoContract=Object.freeze({maxFileBytes:MAX_FILE,maxPlainBytes:MAX_PLAIN,iterations:ITERATIONS,extension:'.pae06backup'});
