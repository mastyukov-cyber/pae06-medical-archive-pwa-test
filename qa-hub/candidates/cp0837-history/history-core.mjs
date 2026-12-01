// CP08.37: one read-only synthetic view over existing modules. No persistence.
import {fixture} from '../cp0832-timeline/fixture.mjs';
import {validateFixture,STATUS,KINDS,viewerHref} from '../cp0832-timeline/timeline-core.mjs';
import {buildVisit,searchArchive,filterOptions,documentLinks,presentation as visitView,toggleSelection,selectedRecords} from '../cp0835-visit/visit-core.mjs';
import {buildHospital,validateHospital,presentation as hospitalView,operationCard,followupGroups,FOLLOWUP} from '../cp0836-hospital/hospital-core.mjs';
const freeze=o=>{if(o&&typeof o==='object'&&!Object.isFrozen(o)){Object.values(o).forEach(freeze);Object.freeze(o)}return o};
const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
const flags=m=>m?.syntheticOnly===true&&m?.readOnly===true&&m?.clinicalAuthority===false&&m?.patientBinding==='UNVERIFIED';
export const CATEGORIES=freeze({all:'Все материалы',visit:'Визиты',study:'Обследования',hospital:'Госпитализации',operation:'Операции',opinion:'Заключения',document:'Документы'});
export const STATES=freeze({all:'Все статусы',planned:'Запланировано',confirmed:'Состоялось (учебный пример)',other:'Другие сведения'});
const need=(v,code)=>{if(!v)throw Error(code);};
export function integrate(t=fixture,v=buildVisit(),h=buildHospital()){
 need(validateFixture(t)&&flags(v)&&flags(h)&&validateHospital(h),'SOURCE_REJECTED');
 const index=new Map();
 for(const row of h.archive){need(!index.has(row.id)&&Object.hasOwn(CATEGORIES,row.category)&&row.category!=='all','DUPLICATE_OR_CATEGORY');index.set(row.id,row);}
 for(const row of v.archive)need(same(index.get(row.id),row),'VISIT_ARCHIVE_CONFLICT:'+row.id);
 need(same(v.visit,t.events.find(e=>e.id===v.visit.id)),'VISIT_ID_CONFLICT');
 for(const e of t.events){const r=index.get(e.id);need(r&&r.category===e.kind&&r.title===e.title&&r.eventDate===e.eventDate&&r.studyDate===e.studyDate&&r.importDate===e.importDate&&r.status===e.status&&r.place===e.place&&r.doctor===e.doctor&&same(r.links,e.documentLinks),'TIMELINE_CONFLICT:'+e.id);}
 for(const d of t.documents){const r=index.get(d.id);need(r&&r.category==='document'&&r.title===d.title&&r.documentDate===d.documentDate,'DOCUMENT_CONFLICT:'+d.id);}
 const links=new Map();const edge=(a,b,kind)=>{need(index.has(a)&&index.has(b),'DANGLING_RELATION');if(a===b)return;const k=a+'|'+b+'|'+kind;links.set(k,{from:a,to:b,kind});};
 for(const r of index.values())for(const l of r.links){need(index.get(l.documentId)?.category==='document'&&viewerHref(l.documentId,l.page),'BAD_PDF_RELATION');edge(r.id,l.documentId,'document');}
 const follows=new Map(h.followups.filter(f=>f.eventId).map(f=>[f.eventId,f]));
 for(const f of h.followups){edge(f.hospitalId,f.sourceId,'source');if(f.eventId){edge(f.hospitalId,f.eventId,'followup');edge(f.eventId,f.sourceId,'source');}}
 for(const p of h.hospitals)for(const stage of Object.values(p.phases))if(stage.sourceId)edge(p.id,stage.sourceId,'source');
 for(const o of h.operations){edge(o.hospitalId,o.id,'operation');edge(o.id,o.sourceId,'source');}
 for(const a of t.events)for(const b of t.events)if(a.id<b.id&&a.episodeId&&a.episodeId===b.episodeId)edge(a.id,b.id,'episode');
 const rows=[...index.values()].map(r=>{const e=t.events.find(e=>e.id===r.id),f=follows.get(r.id);return {...r,condition:e?t.conditions.find(c=>c.id===e.conditionId)?.title||null:r.condition,conditionId:e?.conditionId??null,episodeId:e?.episodeId??h.hospitals.find(p=>p.id===r.id)?.episodeId??null,followupState:f?.kind??null,sourceId:f?.sourceId??null};});
 return freeze({syntheticOnly:true,readOnly:true,clinicalAuthority:false,patientBinding:'UNVERIFIED',rows,relations:[...links.values()],visit:v,hospital:h});
}
export function findRecord(m,id){const r=m.rows.find(r=>r.id===id);need(r,'UNKNOWN_ID');return r;}
export function search(m,filters={}){const {state='all',...rest}=filters;need(Object.hasOwn(STATES,state),'INVALID_STATE');return searchArchive(m.rows,rest).filter(r=>state==='all'||(state==='other'?!r.followupState:r.followupState===state));}
export function related(m,id){findRecord(m,id);const map=new Map();for(const e of m.relations){if(e.from!==id&&e.to!==id)continue;const other=e.from===id?e.to:e.from;const row=map.get(other)||{record:findRecord(m,other),kinds:[]};if(!row.kinds.includes(e.kind))row.kinds.push(e.kind);map.set(other,row);}return [...map.values()];}
export function card(m,id,mode='h1'){need(['h1','h2'].includes(mode),'INVALID_MODE');const record=findRecord(m,id);const result={record,mode,documents:documentLinks(record),related:related(m,id),kind:record.category};if(id===m.visit.visit.id)result.visit=visitView(m.visit,mode);if(record.category==='hospital'){result.hospital=hospitalView(m.hospital,id,mode);result.followups=followupGroups(m.hospital,id);}if(record.category==='operation')result.operation=operationCard(m.hospital,id);return result;}
export function summary(m){return {records:m.rows.length,reviewed:m.rows.filter(r=>r.status==='reviewed-example'&&r.followupState!=='planned'&&r.category!=='document'),planned:m.rows.filter(r=>r.followupState==='planned'),unknownAllergies:'Сведения неизвестны',clinicalAuthority:false};}
export const initialState=m=>({mode:'h1',id:search(m)[0]?.id??null,filters:{category:'all',query:'',specialty:'all',place:'all',year:'all',type:'all',condition:'all',state:'all'},back:[],picked:[],tab:'admission'});
export function transition(m,s,action){switch(action.type){case 'mode':need(['h1','h2'].includes(action.mode),'INVALID_MODE');return {...s,mode:action.mode};case 'open':findRecord(m,action.id);if(s.id===action.id)return s;return {...s,id:action.id,back:[...s.back,{id:s.id,filters:{...s.filters},tab:s.tab}],tab:'admission'};case 'back':if(!s.back.length)return s;return {...s,...s.back.at(-1),back:s.back.slice(0,-1)};case 'filter':need(Object.hasOwn(s.filters,action.key)&&typeof action.value==='string','INVALID_FILTER');return {...s,filters:{...s.filters,[action.key]:action.value}};case 'tab':need(['admission','exams','treatment','discharge','followup'].includes(action.tab),'INVALID_TAB');return {...s,tab:action.tab};case 'pick':return {...s,picked:toggleSelection(s.picked,action.id,m.rows)};default:throw Error('UNKNOWN_ACTION');}}
export {filterOptions,selectedRecords,FOLLOWUP,STATUS};

