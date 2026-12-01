// CP08.35: read-only projection of the existing synthetic timeline; no storage or network.
import {fixture} from '../cp0832-timeline/fixture.mjs';
import {validateFixture, KINDS, STATUS, viewerHref} from '../cp0832-timeline/timeline-core.mjs';
const freeze=o=>{if(o&&typeof o==='object'&&!Object.isFrozen(o)){Object.values(o).forEach(freeze);Object.freeze(o)}return o};
const VISIT_ID='demo-event-1';
const unknown=null;
const supplemental=freeze([
 {id:'demo-archive-1',category:'study',title:'Учебное УЗИ / ЭхоКГ',type:'ЭхоКГ',specialty:'Кардиология',doctor:'Учебный специалист C',place:'Учебная клиника C',eventDate:'2025-04-10',studyDate:'2025-04-10',documentDate:null,importDate:null,condition:null,status:'preliminary-example',ocr:'',note:'Учебная карточка обследования вне текущего эпизода. Оригинал не подключён.',links:[],related:false},
 {id:'demo-archive-2',category:'opinion',title:'Учебная выписка ревматолога',type:'Заключение специалиста',specialty:'Ревматология',doctor:'Учебный специалист D',place:'Учебная клиника D',eventDate:'2026-07-03',studyDate:null,documentDate:null,importDate:null,condition:null,status:'ocr-unreviewed-example',ocr:'учебный текст OCR: суставы, консультация',note:'Непроверенный учебный OCR, не медицинское заключение. Оригинал не подключён.',links:[],related:false}
]);
export const CATEGORIES=freeze({all:'Вся история',study:'Все обследования',opinion:'Заключения специалистов',document:'Все документы',visit:'Визиты',hospital:'Госпитализации'});
export function buildVisit(){
 if(!validateFixture(fixture))throw Error('SYNTHETIC_TIMELINE_REJECTED');
 const visit=fixture.events.find(e=>e.id===VISIT_ID&&e.kind==='visit');if(!visit)throw Error('VISIT_MISSING');
 const events=fixture.events.filter(e=>e.id!==VISIT_ID).map(e=>({id:e.id,category:e.kind,title:e.title,type:KINDS[e.kind],specialty:null,doctor:e.doctor,place:e.place,eventDate:e.eventDate,studyDate:e.studyDate,documentDate:null,importDate:e.importDate,condition:fixture.conditions.find(c=>c.id===e.conditionId)?.title||null,status:e.status,ocr:'',note:e.patientText,links:e.documentLinks.map(l=>({...l})),related:!!visit.episodeId&&visit.episodeId===e.episodeId}));
 const documents=fixture.documents.map(d=>({id:d.id,category:'document',title:d.title,type:'Учебный PDF',specialty:null,doctor:null,place:null,eventDate:null,studyDate:null,documentDate:d.documentDate,importDate:null,condition:null,status:'preliminary-example',ocr:'',note:'Навигационный учебный оригинал. Клиническая связь и даты не подтверждены.',links:[{documentId:d.id,page:visit.documentLinks.find(l=>l.documentId===d.id)?.page||1}],related:visit.documentLinks.some(l=>l.documentId===d.id)}));
 const archive=[...events,...documents,...supplemental];
 if(new Set(archive.map(r=>r.id)).size!==archive.length||archive.some(r=>!Object.hasOwn(STATUS,r.status)||r.links.some(l=>!viewerHref(l.documentId,l.page))))throw Error('ARCHIVE_INVALID');
 return freeze({syntheticOnly:true,readOnly:true,clinicalAuthority:false,patientBinding:'UNVERIFIED',visit,archive,patient:{discussion:visit.patientText,outcome:'Подтверждённого медицинского итога нет в учебной модели.',questions:'Вопросы пациента не внесены.'},doctor:{reason:'Неизвестна',complaints:'Неизвестны',exam:'Нет подтверждённых сведений',conclusion:visit.doctorText,prescribed:'Нет подтверждённых сведений о назначениях',taken:'Нет подтверждённых сведений о фактическом приёме',changes:'История изменений назначений не подключена'}});
}
const norm=s=>String(s??'').normalize('NFC').trim().toLocaleLowerCase('ru-RU');
const dateKey=r=>r.studyDate||r.eventDate||r.documentDate||''; // never use import date
export function searchArchive(archive,{category='all',query='',specialty='all',place='all',year='all',type='all',condition='all'}={}){
 const q=norm(query);
 return archive.filter(r=>(category==='all'||r.category===category)&&(specialty==='all'||(r.specialty||'unknown')===specialty)&&(place==='all'||(r.place||'unknown')===place)&&(type==='all'||r.type===type)&&(condition==='all'||(r.condition||'unknown')===condition)&&(year==='all'||(year==='unknown'?!dateKey(r):dateKey(r).slice(0,4)===year))&&(!q||norm([r.title,r.type,r.specialty,r.doctor,r.place,r.condition,r.ocr].filter(Boolean).join(' ')).includes(q))).sort((a,b)=>dateKey(b).localeCompare(dateKey(a))||a.id.localeCompare(b.id));
}
export function toggleSelection(ids,id,archive){if(!archive.some(r=>r.id===id))throw Error('UNKNOWN_ARCHIVE_ID');const next=new Set(ids);if(next.has(id))next.delete(id);else next.add(id);return [...next]}
export function selectedRecords(ids,archive){const wanted=new Set(ids);return archive.filter(r=>wanted.has(r.id))}
export function documentLinks(record){return record.links.map(l=>({id:l.documentId,page:l.page,href:viewerHref(l.documentId,l.page)})).filter(l=>l.href)}
export function presentation(model,mode){if(mode!=='h1'&&mode!=='h2')throw Error('INVALID_MODE');return {id:model.visit.id,date:model.visit.eventDate,fields:mode==='h1'?model.patient:model.doctor,archive:model.archive}}
export function filterOptions(archive,key){if(!['specialty','place','type','condition','year'].includes(key))throw Error('INVALID_FILTER');return [...new Set(archive.map(r=>key==='year'?(dateKey(r).slice(0,4)||'unknown'):(r[key]||'unknown')))].sort((a,b)=>a.localeCompare(b,'ru'))}
