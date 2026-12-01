// CP08.46 — local, synthetic, read-only navigation search. No raw OCR, persistence or network.
import {integrate,search,CATEGORIES,STATUS} from './qa-hub/candidates/cp0837-history/history-core.mjs';
import {ANALYTES} from './qa-hub/candidates/cp0819-labs/fixture.mjs';
import {accepted as candidateRows,evidence,gate} from './qa-hub/candidates/cp0822-bplus-contract/data-source.mjs';
import {viewerHref} from './qa-hub/candidates/cp0832-timeline/timeline-core.mjs';
const BASE='./qa-hub/candidates/';
const normalize=x=>String(x??'').trim().normalize('NFC').toLocaleLowerCase('ru-RU');
const modes=new Set(['all','document','lab','visit','hospital','timeline']);
function historyResults(query,category){
 const model=integrate();
 if(model.syntheticOnly!==true||model.readOnly!==true||model.clinicalAuthority!==false||model.patientBinding!=='UNVERIFIED')throw Error('SOURCE_REJECTED');
 // Use the integrated index and existing search; strip OCR text before filtering, and omit unreviewed records.
 const rows=model.rows.filter(r=>r.category!=='document'&&Object.hasOwn(STATUS,r.status)&&r.status!=='ocr-unreviewed-example'&&Object.hasOwn(CATEGORIES,r.category)&&/^demo-[a-z0-9-]+$/.test(r.id)).map(r=>({...r,ocr:''}));
 return search({...model,rows},{query,category:category==='visit'||category==='hospital'?category:'all'}).map(r=>({title:r.title,kind:CATEGORIES[r.category],note:[STATUS[r.status],r.eventDate||'Дата события неизвестна'].join(' · '),href:BASE+'cp0837-history/index.html#record='+r.id,action:'Открыть учебную карточку'}));
}
function labResults(query){
 // Same fail-closed evidence conditions as CP08.29; never use raw fixture rows.
 if(gate?.ok!==true||evidence?.syntheticOnly!==true||evidence.readOnly!==true||evidence.realMacIdentityVerified!==false||evidence.originalPdfBytesVerified!==false||evidence.clinicalAuthority!==false||evidence.source!=='CP0821_SYNTHETIC_ONLY')throw Error('LAB_SOURCE_REJECTED');
 const q=normalize(query),codes=new Set(candidateRows.map(r=>r.code));
 return ANALYTES.filter(a=>codes.has(a.code)&&normalize([a.name,a.code,a.group].join(' ')).includes(q)).map(a=>({title:a.name,kind:'Анализы B+',note:a.group+' · Учебный показатель; Mac и PDF не аттестованы',href:BASE+'cp0823-r1-bplus/index.html#analyte='+encodeURIComponent(a.code),action:'Открыть показатель'}));
}
async function documentResults(documents,query){
 const rows=await documents(query);if(!Array.isArray(rows))throw Error('CATALOG_UNAVAILABLE');
 return rows.flatMap(r=>{const href=viewerHref(r.id,1);return href&&typeof r.title==='string'?[{title:r.title,kind:'Документы',note:'Учебный PDF · SHA-256 проверен при поиске',href:BASE+href.slice(3),action:'Открыть PDF'}]:[];});
}
export function mountUnifiedSearch({documents}){
 const $=id=>document.getElementById(id), input=$('unifiedQuery'), category=$('unifiedCategory'), go=$('unifiedGo'), status=$('unifiedStatus'), results=$('unifiedResults');
 if(typeof documents!=='function'||[input,category,go,status,results].some(x=>!x))throw Error('SEARCH_UI_MISSING');
 let revision=0;const el=(tag,text)=>{const n=document.createElement(tag);n.textContent=text;return n;};
 const clear=()=>{revision++;results.replaceChildren();status.textContent='Введите запрос и нажмите «Найти».';};
 async function run(){
  const seq=++revision,q=normalize(input.value),mode=category.value;results.replaceChildren();
  if(!q||q.length>120||!modes.has(mode)){status.textContent='Введите допустимый запрос (до 120 символов).';return;}
  status.textContent='Поиск в разрешённых учебных источниках…';
  const jobs=[];
  if(mode==='all'||mode==='document')jobs.push(['Документы',()=>documentResults(documents,q)]);
  if(mode==='all'||mode==='lab')jobs.push(['Анализы',()=>labResults(q)]);
  if(['all','visit','hospital','timeline'].includes(mode))jobs.push(['История',()=>historyResults(q,mode)]);
  const settled=await Promise.allSettled(jobs.map(([,fn])=>Promise.resolve().then(fn)));if(seq!==revision)return;
  const failed=[],matches=[];settled.forEach((v,i)=>{if(v.status==='fulfilled')matches.push(...v.value);else failed.push(jobs[i][0]);});
  for(const r of matches){const item=document.createElement('article'),a=el('a',r.action);a.href=r.href;item.append(el('small',r.kind),el('h3',r.title),el('p',r.note),a);results.append(item);}
  status.textContent='Найдено: '+matches.length+(failed.length?'. Недоступные источники: '+failed.join(', ')+'. Результат неполный.':' · только учебные записи.');
 }
 input.addEventListener('input',clear);category.addEventListener('change',clear);go.addEventListener('click',()=>void run());input.addEventListener('keydown',e=>{if(e.key==='Enter'){e.preventDefault();void run();}});input.disabled=category.disabled=go.disabled=false;clear();
}
