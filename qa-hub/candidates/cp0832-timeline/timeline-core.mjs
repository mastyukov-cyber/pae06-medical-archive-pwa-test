// Pure view-model helpers; never trust a fixture as clinical evidence.
export const KINDS=Object.freeze({visit:'Визит',study:'Обследование',hospital:'Госпитализация'});
export const STATUS=Object.freeze({'reviewed-example':'Пример проверенной записи (учебный)','preliminary-example':'Предварительно (учебный)','patient-report-example':'Со слов пациента (учебный)','ocr-unreviewed-example':'OCR не проверен (учебный)'});
const PAGES=Object.freeze({'qa-a':1,'qa-b':2});
const own=(o,k)=>Object.hasOwn(o,k);
const date=v=>v===null||(typeof v==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(v)&&Number.isFinite(Date.parse(v+'T00:00:00Z'))&&new Date(v+'T00:00:00Z').toISOString().slice(0,10)===v);
const text=v=>typeof v==='string'&&v.length>0&&v.length<=500;
const id=(v,p)=>typeof v==='string'&&new RegExp('^demo-'+p+'-[0-9]+$').test(v);
const unique=rows=>new Set(rows.map(r=>r.id)).size===rows.length;
export function viewerHref(documentId,page){if(!own(PAGES,documentId)||!Number.isSafeInteger(page)||page<1||page>PAGES[documentId])return null;return '../cp0818b-idb-viewer/index.html?doc='+encodeURIComponent(documentId)+'&page='+page}
export function validateFixture(f){
 if(!f||f.schema!=='pae06.synthetic.timeline.v1'||f.channel!=='TEST'||f.syntheticOnly!==true||f.readOnly!==true||f.patientBinding!=='UNVERIFIED'||f.clinicalAuthority!==false)return false;
 if(![f.events,f.documents,f.conditions].every(a=>Array.isArray(a)&&a.length<=50&&a.every(r=>r&&typeof r==='object')&&unique(a)))return false;
 if(!f.documents.every(d=>own(PAGES,d.id)&&PAGES[d.id]===d.pageCount&&date(d.documentDate)&&text(d.title)))return false;
 const docs=new Set(f.documents.map(d=>d.id)),conditions=new Set(f.conditions.map(c=>c.id)),events=new Set(f.events.map(e=>e.id));
 if(!f.conditions.every(c=>id(c.id,'condition')&&text(c.title)&&text(c.status)&&events.has(c.sourceEventId)))return false;
 return f.events.every(e=>id(e.id,'event')&&own(KINDS,e.kind)&&own(STATUS,e.status)&&text(e.title)&&text(e.patientText)&&text(e.doctorText)&&[e.eventDate,e.studyDate,e.importDate].every(date)&&(e.conditionId===null||conditions.has(e.conditionId))&&(e.episodeId===null||id(e.episodeId,'episode'))&&[e.place,e.doctor].every(v=>v===null||text(v))&&Array.isArray(e.documentLinks)&&e.documentLinks.length<=5&&new Set(e.documentLinks.map(l=>l&&l.documentId)).size===e.documentLinks.length&&e.documentLinks.every(l=>l&&docs.has(l.documentId)&&viewerHref(l.documentId,l.page)!==null));
}
export function selectEvents(events,{year='all',kind='all',query=''}={}){const q=String(query).trim().normalize('NFC').toLocaleLowerCase('ru-RU');return events.filter(e=>(year==='all'||(year==='unknown'?e.eventDate===null:e.eventDate?.slice(0,4)===year))&&(kind==='all'||e.kind===kind)&&(!q||[e.title,KINDS[e.kind],e.place,e.doctor,STATUS[e.status]].filter(Boolean).join(' ').normalize('NFC').toLocaleLowerCase('ru-RU').includes(q))).sort((a,b)=>(b.eventDate||'').localeCompare(a.eventDate||'')||a.id.localeCompare(b.id))}
export function dateLabel(v){return v===null?'Неизвестна':v.split('-').reverse().join('.')}
