// CP08.51 — synthetic identifier-only encrypted selection; no results, originals or transmission.
import {encryptBackup,decryptBackup,parseStrictJson} from './src/backup-crypto.mjs';
import {integrate,initialState,transition,selectedRecords,CATEGORIES,STATUS} from './qa-hub/candidates/cp0837-history/history-core.mjs';
import {ANALYTES} from './qa-hub/candidates/cp0819-labs/fixture.mjs';
import {envelope,accepted,evidence,gate} from './qa-hub/candidates/cp0822-bplus-contract/data-source.mjs';
import {buildExportPreview} from './qa-hub/candidates/cp0823-export/export-plan.mjs';
const allowedLab=()=>gate?.ok===true&&evidence?.syntheticOnly===true&&evidence.readOnly===true&&evidence.realMacIdentityVerified===false&&evidence.originalPdfBytesVerified===false&&evidence.clinicalAuthority===false&&evidence.source==='CP0821_SYNTHETIC_ONLY';
const docId=id=>id==='qa-a'||id==='qa-b';
const eligibleHistory=r=>r.category!=='document'&&Object.hasOwn(CATEGORIES,r.category)&&Object.hasOwn(STATUS,r.status)&&r.status!=='ocr-unreviewed-example'&&/^demo-[a-z0-9-]+$/.test(r.id);
export function mountUnifiedExport({documents}){
 const $=id=>document.getElementById(id),load=$('exportLoad'),preview=$('exportPreview'),clear=$('exportClear'),template=$('exportTemplate'),choices=$('exportChoices'),results=$('exportResults'),status=$('exportStatus');
 if(typeof documents!=='function'||[load,preview,clear,template,choices,results,status].some(x=>!x))throw Error('EXPORT_UI_MISSING');
 let model,state,docs=[],labs=[],docPicked=new Set(),labPicked=new Set(),revision=0;
 const filePassword=$('selectionPassword'),fileRepeat=$('selectionPasswordRepeat'),fileConsent=$('selectionConsent'),filePrepare=$('selectionPrepare'),fileDownload=$('selectionDownload'),fileStatus=$('selectionFileStatus');
 if([filePassword,fileRepeat,fileConsent,filePrepare,fileDownload,fileStatus].some(x=>!x))throw Error('SELECTION_FILE_UI_MISSING');
 let verifiedSelection=null,preparedSelection=null,fileBusy=false;
 // CP08.53: explicit preview and confirmation; no medical database writes.
 const importFile=$('selectionImportFile'),importPassword=$('selectionImportPassword'),importPreview=$('selectionImportPreview'),importConsent=$('selectionImportConsent'),importApply=$('selectionImportApply'),importCancel=$('selectionImportCancel'),importResults=$('selectionImportResults'),importStatus=$('selectionImportStatus');
 if([importFile,importPassword,importPreview,importConsent,importApply,importCancel,importResults,importStatus].some(x=>!x))throw Error('SELECTION_IMPORT_UI_MISSING');
 let importEpoch=0,importBusy=false,pendingImport=null;
 const importControls=()=>{importPreview.disabled=importBusy;importApply.disabled=importBusy||!pendingImport||!importConsent.checked;};
 function invalidateImport({keepFile=false,keepPassword=false}={}){importEpoch++;pendingImport=null;importConsent.checked=false;if(!keepFile)importFile.value='';if(!keepPassword)importPassword.value='';importResults.replaceChildren();importStatus.textContent='Открытие только учебной подборки. Текущий выбор не изменён.';importControls();}

 const fileControls=()=>{filePrepare.disabled=fileBusy||!verifiedSelection;fileDownload.disabled=fileBusy||!preparedSelection;};
 const invalidateFile=()=>{invalidateImport();verifiedSelection=null;preparedSelection=null;filePassword.value=fileRepeat.value='';fileConsent.checked=false;fileStatus.textContent='Сначала покажите проверенную подборку.';fileControls();};

 // CP08.50: session-only synthetic selection. Never store records, PDF bytes, values or identity.
 const notice=$('exportSessionNotice');if(!notice)throw Error('EXPORT_SESSION_UI_MISSING');
 const sessionKey='pae06.synthetic.unified-selection.v1:'+new URL('./',location.href).pathname;
 const note=text=>{notice.textContent=text;};
 const unavailable=()=>note('Временное сохранение недоступно. Выбор действует только на этой странице.');
 const erase=()=>{try{sessionStorage.removeItem(sessionKey);return true;}catch{unavailable();return false;}};
 const readSession=()=>{try{return sessionStorage.getItem(sessionKey);}catch{unavailable();return null;}};
 const stringSet=(a,max)=>Array.isArray(a)&&a.length<=max&&a.every(x=>typeof x==='string'&&x.length<=100&&/^[a-z0-9_-]+$/.test(x))&&new Set(a).size===a.length;
 function persist(){
  const d=[...docPicked],l=[...labPicked],h=[...state.picked];
  if(!d.length&&!l.length&&!h.length){if(erase())note('Подборка пуста.');return;}
  if(!stringSet(d,2)||!stringSet(l,100)||!stringSet(h,200)||!['brief','full'].includes(template.value)||!d.every(id=>docs.some(r=>r.id===id))||!l.every(code=>labs.some(a=>a.code===code))||!h.every(id=>model.rows.some(r=>r.id===id&&eligibleHistory(r)))){erase();note('Выбор не сохранён: источник или идентификатор отклонён.');return;}
  try{sessionStorage.setItem(sessionKey,JSON.stringify([1,d,l,h,template.value]));note('Учебный выбор сохранён в текущей вкладке.');}catch{erase();unavailable();}
 }
 function restoreSelection(){
  const raw=readSession();if(raw===null)return;
  try{
   if(raw.length>32000)throw Error('SELECTION_SIZE');const v=JSON.parse(raw);
   if(!Array.isArray(v)||v.length!==5||v[0]!==1||!stringSet(v[1],2)||!stringSet(v[2],100)||!stringSet(v[3],200)||!['brief','full'].includes(v[4]))throw Error('SELECTION_FORMAT');
   if(!v[1].every(id=>docs.some(r=>r.id===id))||!v[2].every(code=>labs.some(a=>a.code===code))||!v[3].every(id=>model.rows.some(r=>r.id===id&&eligibleHistory(r))))throw Error('SELECTION_STALE');
   let restored=initialState(model);for(const id of v[3])restored=transition(model,restored,{type:'pick',id});
   if(restored.picked.length!==v[3].length||!v[3].every(id=>restored.picked.includes(id)))throw Error('SELECTION_REJECTED');
   docPicked=new Set(v[1]);labPicked=new Set(v[2]);state=restored;template.value=v[4];note('Учебный выбор восстановлен. Перед предпросмотром источники проверяются заново.');
  }catch{if(erase())note('Сохранённый выбор отклонён или устарел. Выберите материалы заново.');}
 }

 const el=(tag,text)=>{const n=document.createElement(tag);n.textContent=text;return n;};
 const resetPreview=()=>{revision++;invalidateFile();results.replaceChildren();status.textContent='Выберите материалы и нажмите «Показать подборку».';};
 const ready=on=>{preview.disabled=clear.disabled=template.disabled=!on;};
 const section=(host,title)=>{const s=document.createElement('section');s.append(el('h3',title));host.append(s);return s;};
 function choice(host,text,checked,change){const l=document.createElement('label'),c=document.createElement('input');c.type='checkbox';c.checked=checked;c.addEventListener('change',()=>{change(c.checked);persist();resetPreview();});l.append(c,el('span',text));host.append(l);}
 function draw(){choices.replaceChildren();let s=section(choices,'Документы · проверенный локальный каталог');if(!docs.length)s.append(el('p','Нет доступных учебных PDF.'));for(const r of docs)choice(s,r.title,docPicked.has(r.id),on=>on?docPicked.add(r.id):docPicked.delete(r.id));
 s=section(choices,'Анализы B+ · учебные показатели');if(!labs.length)s.append(el('p','Нет разрешённых показателей.'));for(const a of labs)choice(s,a.name,labPicked.has(a.code),on=>on?labPicked.add(a.code):labPicked.delete(a.code));
 s=section(choices,'Визиты, госпитализации и история');for(const r of model.rows)choice(s,r.title+' · '+STATUS[r.status],state.picked.includes(r.id),on=>{if(on!==state.picked.includes(r.id))state=transition(model,state,{type:'pick',id:r.id});});}
 const freshDocs=async()=>{const rows=await documents('');if(!Array.isArray(rows)||rows.some(r=>!docId(r.id)||typeof r.title!=='string')||new Set(rows.map(r=>r.id)).size!==rows.length)throw Error('CATALOG_REJECTED');return rows;};
 async function reload(){const seq=++revision;invalidateFile();ready(false);load.disabled=true;choices.replaceChildren();results.replaceChildren();docPicked.clear();labPicked.clear();status.textContent='Проверка учебных источников…';try{
  const m=integrate();if(m.syntheticOnly!==true||m.readOnly!==true||m.clinicalAuthority!==false||m.patientBinding!=='UNVERIFIED'||!allowedLab())throw Error('SOURCE_REJECTED');
  const rows=await freshDocs();if(seq!==revision)return;model={...m,rows:m.rows.filter(eligibleHistory)};state=initialState(model);docs=rows;const codes=new Set(accepted.map(r=>r.code));labs=ANALYTES.filter(a=>codes.has(a.code));restoreSelection();draw();ready(true);resetPreview();
 }catch{status.textContent='Предпросмотр недоступен: источник не прошёл проверку.';}finally{load.disabled=false;}}
 function validateLabPlan(plan,codes){const permitted=new Set(accepted.map(r=>r.id));if(plan&&(!plan.ok||plan.allowSave!==false||plan.allowSend!==false||plan.finalFileAvailable!==false||plan.evidence?.clinicalAuthority!==false||plan.evidence.syntheticOnly!==true||plan.evidence.realMacIdentityVerified!==false||plan.evidence.originalPdfBytesVerified!==false||plan.privacy.patientBindingVerified!==false||plan.privacy.personalFieldsIncluded!==false||plan.privacy.originalPdfsIncluded!==false||plan.rows.some(r=>!permitted.has(r.id)||!codes.includes(r.code))))throw Error('LAB_PLAN_REJECTED');}
 async function show(){const seq=++revision;invalidateFile();results.replaceChildren();status.textContent='Повторная проверка выбранных материалов…';try{
  if(!model||!state||!allowedLab()||!['brief','full'].includes(template.value))throw Error('SOURCE_REJECTED');
  const docIds=[...docPicked],codes=[...labPicked],ids=[...state.picked],format=template.value;
  if(!docIds.length&&!codes.length&&!ids.length){status.textContent='Выберите хотя бы один материал.';return;}
  const current=docIds.length?await freshDocs():[];if(seq!==revision)return;
  const selectedDocs=current.filter(r=>docIds.includes(r.id));if(selectedDocs.length!==docIds.length)throw Error('DOCUMENT_CHANGED');
  const history=selectedRecords(ids,model.rows);if(history.length!==ids.length||history.some(r=>!eligibleHistory(r)))throw Error('HISTORY_REJECTED');
  const plan=codes.length?buildExportPreview(envelope,{scope:'selection',selectedCodes:codes,template:format,includeGraphs:false,includePersonal:false,includeOriginals:false}):null;
  validateLabPlan(plan,codes);
  if(seq!==revision)return;
  if(!stringSet(docIds,2)||!stringSet(codes,100)||!stringSet(ids,200)||!docIds.every(docId)||!codes.every(code=>labs.some(a=>a.code===code)&&plan?.rows.some(r=>r.code===code)))throw Error('SELECTION_IDENTIFIERS_DENIED');
  const selectionText=JSON.stringify({format:'PAE06-SYNTHETIC-SELECTION-ONLY',version:1,syntheticOnly:true,clinicalAuthority:false,documentIds:docIds,labCodes:codes,historyIds:ids,template:format});
  const box=document.createElement('div');box.append(el('h3','Учебная подборка · без клинического подтверждения'));
  let s=section(box,'Документы · '+selectedDocs.length);for(const r of selectedDocs)s.append(el('p',r.title+' · SHA-256 повторно проверен; PDF не прикреплён'));
  s=section(box,'Анализы B+ · '+(plan?.rows.length??0));if(plan){for(const r of plan.rows)s.append(el('p',[r.name,r.collectedOn,String(r.value)+' '+r.unit,'Учебный результат; PDF не аттестован'].join(' · ')));for(const w of plan.warnings)s.append(el('p',w));s.append(el('p',plan.outputDisclaimer));}
  s=section(box,'История · '+history.length);for(const r of history)s.append(el('p',[CATEGORIES[r.category],r.title,r.eventDate||'Дата неизвестна',STATUS[r.status],r.followupState==='planned'?'Запланировано, не выполнено':'Учебная запись'].join(' · ')));
  box.append(el('p','Макет состава. Сохранение результатов, персональных данных, оригиналов PDF, отправка и медицинские заключения запрещены. Разрешён только отдельный файл учебных идентификаторов.'));results.append(box);status.textContent='Предпросмотр готов · только синтетика.';
  verifiedSelection={seq,text:selectionText};fileStatus.textContent='Можно подготовить защищённый файл только учебных идентификаторов.';fileControls();return verifiedSelection;
 }catch{if(seq===revision){results.replaceChildren();status.textContent='Предпросмотр отклонён: источник или выбор изменился. Загрузите материалы заново.';}}}
 async function prepareSelectionFile(){
  if(fileBusy||!verifiedSelection||!fileConsent.checked){fileStatus.textContent='Сначала проверьте подборку и подтвердите сохранение.';return;}
  const password=filePassword.value,repeat=fileRepeat.value,previous=verifiedSelection.text,where=location.href;
  filePassword.value=fileRepeat.value='';fileConsent.checked=false;preparedSelection=null;
  if(password!==repeat||[...password].length<16){fileStatus.textContent='Парольные фразы должны совпадать и содержать не менее 16 символов.';fileControls();return;}
  fileBusy=true;fileControls();
  try{
   const checked=await show();
   if(!checked||checked.text!==previous||checked.seq!==revision||location.href!==where)throw Error('SELECTION_CHANGED');
   fileStatus.textContent='Локальное шифрование учебных идентификаторов…';
   const ciphertext=await encryptBackup(checked.text,password,'PAE-06');
   if(checked.seq!==revision||verifiedSelection!==checked||location.href!==where)throw Error('SELECTION_CHANGED');
   preparedSelection={ciphertext,seq:checked.seq,where};fileStatus.textContent='Файл учебных идентификаторов подготовлен. Нажмите «Скачать».';
  }catch{preparedSelection=null;fileStatus.textContent='Файл не подготовлен: выбор изменился или шифрование недоступно.';}
  finally{fileBusy=false;fileControls();}
 }
 function downloadSelectionFile(){
  if(fileBusy||!preparedSelection||preparedSelection.seq!==revision||preparedSelection.where!==location.href||!verifiedSelection){preparedSelection=null;fileControls();return;}
  const ciphertext=preparedSelection.ciphertext;preparedSelection=null;fileControls();
  let url,a;try{url=URL.createObjectURL(new Blob([ciphertext],{type:'application/octet-stream'}));a=document.createElement('a');a.href=url;a.download='PAE06_SYNTHETIC_SELECTION.pae06selection';document.body.append(a);a.click();fileStatus.textContent='Скачивание запрошено. Проверьте сохранение файла.';}
  catch{fileStatus.textContent='Скачивание недоступно. Подготовьте файл заново.';}
  finally{a?.remove();if(url)setTimeout(()=>URL.revokeObjectURL(url),30000);}
 }
 // Strictly distinct inner format. File name is only a UX filter, not the trust boundary.
 function parseSelection(text){
  const v=parseStrictJson(text,32000),keys=['format','version','syntheticOnly','clinicalAuthority','documentIds','labCodes','historyIds','template'];
  if(!v||typeof v!=='object'||Array.isArray(v)||Object.getPrototypeOf(v)!==Object.prototype||Object.keys(v).length!==keys.length||!keys.every(k=>Object.hasOwn(v,k))||v.format!=='PAE06-SYNTHETIC-SELECTION-ONLY'||v.version!==1||v.syntheticOnly!==true||v.clinicalAuthority!==false||!stringSet(v.documentIds,2)||!stringSet(v.labCodes,100)||!stringSet(v.historyIds,200)||!['brief','full'].includes(v.template)||!v.documentIds.every(docId)||!v.documentIds.length&&!v.labCodes.length&&!v.historyIds.length)throw Error('SELECTION_IMPORT_FORMAT');
  return v;
 }
 async function checkImported(v){
  const m=integrate();if(!model||!state||preview.disabled||load.disabled||fileBusy||m.syntheticOnly!==true||m.readOnly!==true||m.clinicalAuthority!==false||m.patientBinding!=='UNVERIFIED'||!allowedLab())throw Error('SOURCE_REJECTED');
  const nextModel={...m,rows:m.rows.filter(eligibleHistory)},rows=await freshDocs(),codes=new Set(accepted.map(r=>r.code)),nextLabs=ANALYTES.filter(a=>codes.has(a.code));
  if(!v.documentIds.every(id=>rows.some(r=>r.id===id))||!v.labCodes.every(code=>nextLabs.some(a=>a.code===code)))throw Error('SELECTION_STALE');
  const history=selectedRecords(v.historyIds,nextModel.rows);if(history.length!==v.historyIds.length||history.some(r=>!eligibleHistory(r)))throw Error('HISTORY_REJECTED');
  const plan=v.labCodes.length?buildExportPreview(envelope,{scope:'selection',selectedCodes:v.labCodes,template:v.template,includeGraphs:false,includePersonal:false,includeOriginals:false}):null;
  validateLabPlan(plan,v.labCodes);if(!v.labCodes.every(code=>plan?.rows.some(r=>r.code===code)))throw Error('LAB_PLAN_REJECTED');
  let nextState=initialState(nextModel);for(const id of v.historyIds)nextState=transition(nextModel,nextState,{type:'pick',id});
  if(nextState.picked.length!==v.historyIds.length||!v.historyIds.every(id=>nextState.picked.includes(id)))throw Error('SELECTION_REJECTED');
  return {model:nextModel,docs:rows,labs:nextLabs,state:nextState};
 }
 function renderImport(v){
  const box=document.createElement('div');box.append(el('h3','Предпросмотр замены учебного выбора'));
  for(const [label,ids] of [['Документы',v.documentIds],['Коды анализов',v.labCodes],['История',v.historyIds]]){const group=section(box,label+' · '+ids.length);for(const id of ids)group.append(el('p',id));}
  box.append(el('p','Шаблон: '+(v.template==='brief'?'Краткий':'Полный')),el('p','Будет заменён только временный выбор; медицинские записи не изменяются.'));importResults.replaceChildren(box);
 }
 async function previewImported(){
  if(importBusy)return;
  const file=importFile.files?.[0],password=importPassword.value;invalidateImport({keepFile:true});
  if(!file||typeof file.name!=='string'||!file.name.endsWith('.pae06selection')||!Number.isSafeInteger(file.size)||file.size<1||file.size>65536||!model||!state||preview.disabled||load.disabled||fileBusy){importStatus.textContent='Загрузите учебные источники и выберите допустимый файл .pae06selection (до 64 КиБ).';return;}
  const epoch=importEpoch,seq=revision,where=location.href;
  const current=()=>epoch===importEpoch&&seq===revision&&where===location.href&&importFile.files?.[0]===file;
  importBusy=true;importControls();importStatus.textContent='Расшифровка и проверка учебных идентификаторов…';
  try{
   const bytes=await file.arrayBuffer();if(!current()||bytes.byteLength!==file.size||bytes.byteLength>65536)throw Error('IMPORT_CHANGED');
   const text=await decryptBackup(new TextDecoder('utf-8',{fatal:true}).decode(bytes),password,'PAE-06');if(!current())throw Error('IMPORT_CHANGED');
   const v=parseSelection(text);await checkImported(v);if(!current())throw Error('IMPORT_CHANGED');
   pendingImport={v,epoch,seq,where,file};renderImport(v);importStatus.textContent='Предпросмотр готов. Подтвердите замену временной подборки.';
  }catch{if(current()){invalidateImport({keepFile:true});importStatus.textContent='Подборка отклонена: неверная парольная фраза, формат или источник. Текущий выбор не изменён.';}}
  finally{importBusy=false;importControls();}
 }
 async function applyImported(){
  if(importBusy||!pendingImport||!importConsent.checked)return;
  const p=pendingImport;const current=()=>pendingImport===p&&p.epoch===importEpoch&&p.seq===revision&&p.where===location.href&&importFile.files?.[0]===p.file&&importConsent.checked;
  if(!current()){invalidateImport();return;}
  importBusy=true;importControls();
  try{
   const checked=await checkImported(p.v);if(!current())throw Error('IMPORT_CHANGED');
   // No await between final gate and replacement. Only the existing temporary selection is written.
   model=checked.model;docs=checked.docs;labs=checked.labs;state=checked.state;docPicked=new Set(p.v.documentIds);labPicked=new Set(p.v.labCodes);template.value=p.v.template;
   persist();draw();resetPreview();importStatus.textContent='Учебный выбор заменён. Медицинская база не изменена. Для экспорта выполните новый предпросмотр.';
  }catch{if(pendingImport===p){invalidateImport();importStatus.textContent='Замена отклонена: выбор или источник изменился. Повторите предпросмотр.';}}
  finally{importBusy=false;importControls();}
 }
 importFile.addEventListener('change',()=>invalidateImport({keepFile:true}));importPassword.addEventListener('input',()=>invalidateImport({keepFile:true,keepPassword:true}));
 importConsent.addEventListener('change',()=>{if(!importConsent.checked&&importBusy)invalidateImport({keepFile:true});else importControls();});
 importPreview.addEventListener('click',()=>void previewImported());importApply.addEventListener('click',()=>void applyImported());importCancel.addEventListener('click',()=>invalidateImport());importControls();
 filePrepare.addEventListener('click',()=>void prepareSelectionFile());fileDownload.addEventListener('click',downloadSelectionFile);
 globalThis.addEventListener?.('pagehide',()=>{revision++;invalidateFile();});
 globalThis.addEventListener?.('hashchange',()=>{revision++;invalidateFile();});
 load.addEventListener('click',()=>void reload());preview.addEventListener('click',()=>void show());clear.addEventListener('click',()=>{docPicked.clear();labPicked.clear();state=initialState(model);if(erase())note('Подборка очищена.');draw();resetPreview();});template.addEventListener('change',()=>{persist();resetPreview();});load.disabled=false;status.textContent='Загрузите доступные учебные материалы.';
 const resume=()=>{if(location.hash==='#unified-export'&&!model&&!load.disabled&&readSession()!==null)void reload();};
 globalThis.addEventListener?.('hashchange',resume);resume();
}
