/* PAE-06 CP08.15 DELIVER-FIRST — R10.1 core on real synthetic IndexedDB. */
import {parseBackup,previewRestore,commitSyntheticRestore,prepareRestoreCheckpoint,contract} from './src/restore.mjs';
import {assertTestScope,openTestDb} from './src/test-idb-gate.mjs';
import {encryptBackup,decryptBackup,cryptoContract} from './src/backup-crypto.mjs';
const el=id=>document.getElementById(id);
let selectedText=null,selectedDocs=[],db=null,plan=null,busy=false,locked=false,phase='idle';
let pendingFile=null,checkpointText=null,checkpointToken=null,checkpointRequested=false;
const TITLES={'qa-a':'QA-A · Учебный документ','qa-b':'QA-B · Двухстраничный документ'};
const ERROR_LABELS={
 JSON_DUPLICATE_KEY:'Повторяющийся JSON-ключ. Копия отклонена.',
 JSON_INVALID:'Неверный формат JSON.',BACKUP_SIZE_INVALID:'Файл слишком большой.',
 BACKUP_SCHEMA_INVALID:'Структура копии недопустима.',
 BACKUP_AUTHORITY_INVALID:'Поддерживаются только учебные копии этой версии.',
 DOCUMENT_ID_SHA_NOT_ALLOWLISTED:'Документ не входит в список QA-A/QA-B.',
 DOCUMENT_SHA_MISMATCH:'SHA-256 документа не совпал.',
 DOCUMENT_SCHEMA_INVALID:'Неверная структура документа.',
 EXISTING_ROW_QUARANTINED:'В базе есть запись, которую нельзя безопасно восстановить.',
 EXISTING_ROW_SHA_MISMATCH:'Проверка существующего документа не прошла.',
 PREVIEW_STALE:'Данные изменились после предпросмотра. Запись запрещена.',
 CONCURRENT_CHANGE_ABORTED:'База изменилась в другой вкладке. Запись отменена.',
 POST_COMMIT_UNVERIFIED:'Документы могли сохраниться, но проверка после записи не удалась. Не повторяйте восстановление вслепую.'
};
function closeDb(){if(db){try{db.close()}catch{}db=null}}
function message(text,error=false){el('message').textContent=text;el('message').dataset.kind=error?'error':'info'}
function readyToWrite(){return !busy&&!locked&&plan&&plan.wouldAdd.length>0&&checkpointToken===plan.previewToken&&checkpointRequested&&el('checkpointConsent').checked&&el('storageConsent').checked}
function syncControls(){const blocked=busy||locked;for(const id of ['backupFile','sample','storageConsent','cancel'])el(id).disabled=blocked;el('checkFile').disabled=blocked||!pendingFile;el('decryptPassword').disabled=blocked||!pendingFile||!/\.pae06backup$/i.test(pendingFile.name);el('previewButton').disabled=blocked||!selectedText||!el('storageConsent').checked;el('prepareCheckpoint').disabled=blocked||!plan||!plan.wouldAdd.length;el('checkpointPassword').disabled=el('checkpointRepeat').disabled=el('prepareCheckpoint').disabled;el('downloadCheckpoint').disabled=blocked||!checkpointText||!plan||checkpointToken!==plan.previewToken;el('checkpointConsent').disabled=blocked||!checkpointRequested||!plan||checkpointToken!==plan.previewToken;el('writeConsent').disabled=!readyToWrite();el('commitButton').disabled=!readyToWrite()||!el('writeConsent').checked}
function clearCheckpoint(){checkpointText=null;checkpointToken=null;checkpointRequested=false;el('checkpointConsent').checked=false;el('writeConsent').checked=false;el('checkpointPassword').value=el('checkpointRepeat').value='';}
function setBusy(next){busy=next;syncControls();}
function showDocs(docs,added=[]){
 const list=el('documents');list.replaceChildren();
 if(!docs.length){const li=document.createElement('li');li.textContent='Копия пустая — добавлять нечего.';list.append(li);return}
 for(const doc of docs){const li=document.createElement('li'),strong=document.createElement('strong'),span=document.createElement('span');
 strong.textContent=TITLES[doc.id];span.textContent=added.includes(doc.id)?'Будет добавлен':'Уже сохранён / ещё не проверен';
 li.append(strong,span);list.append(li)}
}
function resetView({keepSelected=false}={}){
 closeDb();plan=null;clearCheckpoint();el('writeConsent').checked=false;el('previewCard').hidden=true;el('doneCard').hidden=true;
 if(!keepSelected){pendingFile=null;el('decryptPassword').value='';selectedText=null;selectedDocs=[];el('backupFile').value='';el('fileName').textContent='Копия ещё не выбрана';el('sourceCard').hidden=true;el('storageConsent').checked=false;}
 el('previewButton').disabled=!selectedText||!el('storageConsent').checked;
 syncControls();
}
async function selectText(text,name){
 if(busy||locked)return;
 resetView();setBusy(true);
 try{
  if(typeof text!=='string'||new TextEncoder().encode(text).byteLength>contract.maxJsonBytes)throw Error('BACKUP_SIZE_INVALID');
  const docs=await parseBackup(text);
  selectedText=text;selectedDocs=docs;el('fileName').textContent=String(name).slice(0,100);
  el('sourceCard').hidden=false;showDocs(docs);
  message('Файл проверен по формату и SHA-256. Пока никаких обращений к IndexedDB не было.');phase='file';
 }catch(e){phase='error';message(ERROR_LABELS[e.code||e.message]||'Копия отклонена без обращения к базе.',true)}
 finally{setBusy(false);el('previewButton').disabled=!selectedText||!el('storageConsent').checked}
}
function unlockPlan(){el('previewButton').disabled=busy||locked||!selectedText||!el('storageConsent').checked}
async function preview(){
 if(busy||locked||!selectedText||!el('storageConsent').checked)return;
 clearCheckpoint();setBusy(true);plan=null;el('previewCard').hidden=true;
 try{
  db=await openTestDb({loc:location,topLevel:window.top===window.self,idb:indexedDB,manualConsent:true});
  const result=await previewRestore(selectedText,db);
  if(result.acceptedDocs!==selectedDocs.length||result.wouldDelete!==0||result.wouldOverwrite!==0||
     !Array.isArray(result.wouldAdd)||!/^[a-f0-9]{64}$/.test(result.previewToken))throw Error('PREVIEW_INTEGRITY_DENIED');
  plan=result;phase='preview';el('previewCard').hidden=false;
  el('countAll').textContent=String(result.acceptedDocs);
  el('countNew').textContent=String(result.wouldAdd.length);
  el('countAlready').textContent=String(result.alreadyPresent);
  showDocs(selectedDocs,result.wouldAdd);
  el('writeConsent').checked=false;
  message(result.wouldAdd.length?'Предварительный просмотр готов. Для записи нужна отдельная галочка.':'Все документы уже есть. Перезапись не требуется.');
 }catch(e){closeDb();phase='error';message(ERROR_LABELS[e.code||e.message]||'Предварительная проверка отклонена; запись не выполнялась.',true)}
 finally{setBusy(false);unlockPlan();el('commitButton').disabled=true}
}
async function commit(){
 if(!readyToWrite()||!db||!selectedText||!el('writeConsent').checked)return;
 const token=plan.previewToken;plan=null;clearCheckpoint();phase='committing';setBusy(true);
 message('Выполняется атомарная запись двух разрешённых учебных документов. Не закрывайте страницу.');
 try{
  const result=await commitSyntheticRestore(selectedText,db,{sandboxPermission:true,confirmation:'RESTORE_ONLY_PINNED_QA_FIXTURES',previewToken:token});
  if(!result.atomic||result.verifiedReadback!==true)throw Error('POST_COMMIT_UNVERIFIED');
  phase='done';el('previewCard').hidden=true;el('doneCard').hidden=false;
  el('doneText').textContent=`Добавлено: ${result.inserted}. Уже было: ${result.alreadyPresent}. Удалений и перезаписей: 0.`;
  message('Проверено: документы сохранены в локальной синтетической IndexedDB.');
 }catch(e){
  phase='uncertain';locked=true;el('previewCard').hidden=true;
  message(ERROR_LABELS[e.code||e.message]||'Результат сохранения не подтверждён. Не повторяйте запись вслепую.',true);
 }finally{closeDb();setBusy(false);if(locked){for(const id of ['backupFile','sample','previewButton','storageConsent','commitButton','writeConsent'])el(id).disabled=true}}
}
try{assertTestScope(location,window.top===window.self);message('TEST-кандидат готов. Выберите учебную JSON-копию или встроенный пример.');}
catch{locked=true;message('Этот экран допускается только на разрешённом локальном адресе или в отдельной TEST PWA.',true);}
el('backupFile').addEventListener('change',()=>{
 const file=el('backupFile').files?.[0];if(busy||locked)return;resetView();
 if(!file||!/\.(json|pae06backup)$/i.test(file.name)||file.size<=0||file.size>(/\.json$/i.test(file.name)?contract.maxJsonBytes:cryptoContract.maxFileBytes)){message('Недопустимый формат или размер учебной копии.',true);return}
 pendingFile=file;el('fileName').textContent=String(file.name).slice(0,100);syncControls();message('Файл выбран. Проверьте его; для защищённой копии введите парольную фразу.');
});
el('checkFile').addEventListener('click',async()=>{
 if(busy||locked||!pendingFile)return;const file=pendingFile,password=el('decryptPassword').value;el('decryptPassword').value='';setBusy(true);
 try{let text=new TextDecoder('utf-8',{fatal:true}).decode(await file.arrayBuffer());if(/\.pae06backup$/i.test(file.name))text=await decryptBackup(text,password,'PAE-06');setBusy(false);await selectText(text,file.name)}catch{resetView();message('Файл отклонён: формат, пароль или целостность не подтверждены. База не открывалась.',true)}finally{setBusy(false)}
});
el('prepareCheckpoint').addEventListener('click',async()=>{
 if(busy||locked||!plan||!plan.wouldAdd.length||!db||!selectedText||!el('storageConsent').checked)return;
 const password=el('checkpointPassword').value,repeat=el('checkpointRepeat').value;clearCheckpoint();syncControls();if(password!==repeat||[...password].length<16){message('Парольные фразы должны совпадать и содержать не менее 16 символов.',true);return}
 const token=plan.previewToken;setBusy(true);try{const text=await prepareRestoreCheckpoint(selectedText,db,token);checkpointText=await encryptBackup(text,password,'PAE-06');checkpointToken=token;message('Защитная копия подготовлена. Скачайте её и проверьте сохранение.')}catch{resetView({keepSelected:true});message('Защитная копия не подготовлена. Повторите предпросмотр; запись запрещена.',true)}finally{setBusy(false)}
});
el('downloadCheckpoint').addEventListener('click',()=>{
 if(busy||locked||!checkpointText||!plan||checkpointToken!==plan.previewToken)return;
 const url=URL.createObjectURL(new Blob([checkpointText],{type:'application/octet-stream'})),a=document.createElement('a');a.href=url;a.download='PAE06_BEFORE_RESTORE.pae06backup';document.body.append(a);try{a.click();checkpointRequested=true;el('checkpointConsent').checked=false;el('writeConsent').checked=false;message('Скачивание запрошено. Подтвердите только после проверки сохранённого файла.')}finally{a.remove();setTimeout(()=>URL.revokeObjectURL(url),30000);syncControls()}
});
el('checkpointConsent').addEventListener('change',()=>{el('writeConsent').checked=false;syncControls()});
el('sample').addEventListener('click',async()=>{
 if(locked||busy)return;
 resetView();setBusy(true);try{const r=await fetch('./tests/fixtures/synthetic_export.json',{cache:'no-store'});if(!r.ok)throw Error('SAMPLE_UNAVAILABLE');
 const text=await r.text();setBusy(false);await selectText(text,'QA-A + QA-B · учебный пример');}
 catch{message('Не удалось загрузить учебный пример. Данные не изменены.',true)}finally{setBusy(false)}
});
el('storageConsent').addEventListener('change',()=>{
 if(!el('storageConsent').checked&&plan){
  resetView({keepSelected:true});
  phase='file';
  message('Согласие на проверку базы снято. Предпросмотр аннулирован; повторите проверку перед записью.');
 }
 unlockPlan();
});
el('previewButton').addEventListener('click',preview);
el('writeConsent').addEventListener('change',syncControls);
el('commitButton').addEventListener('click',commit);
el('cancel').addEventListener('click',()=>{if(busy||locked)return;resetView();phase='idle';message('Отменено. Документы не добавлялись; пустая схема IndexedDB, если была создана, не удалялась.')});
window.addEventListener('pagehide',()=>{resetView();el('decryptPassword').value='';syncControls()});
if(locked){for(const id of ['backupFile','sample','previewButton','storageConsent','commitButton','writeConsent'])el(id).disabled=true}
syncControls();
