"use strict";
/* PAE-06 CP08.8 TEST: atomic stage; activation requires natural lifecycle or one-client consent. */
const CACHE="pae06-cp0853-selection-import-assets-v1";
const VERSION="v0.10.9-test.1",BUILD_ID="20261125-11";
const OLD_CACHES=new Set(["pae06-cp0827-versionfix-assets-v1","pae06-cp0851-protected-selection-assets-v1","pae06-cp0850-unified-selection-assets-v1","pae06-cp0849-lab-deeplink-assets-v1","pae06-cp1002-encrypted-backup-assets-v1","pae06-cp0848-mac-pwa-assets-v1","pae06-cp0847-unified-export-assets-v1","pae06-cp0846-unified-search-assets-v1","pae06-cp1001-backup-ui-assets-v1","pae06-cp0842-unified-assets-v1","pae06-cp0815-restore-assets-v1","pae06-cp0814-synth-assets-v1","pae06-cp0813-synth-assets-v1","pae06-cp0811-synth-assets-v1","pae06-cp0810-synth-assets-v1","pae06-cp089-synth-assets-v1","pae06-cp083-synth-assets-v1","pae06-cp087-synth-assets-v1","pae06-cp088-synth-assets-v1"]);
const BASE=new URL("./",self.registration.scope);
const FILES=["./src/backup-crypto.mjs","./unified-export.mjs","./unified-export.css","./unified-search.mjs","./unified-search.css","./restore-test.html","./restore-test.css","./restore-test.mjs","./src/restore.mjs","./src/test-idb-gate.mjs","./tests/fixtures/synthetic_export.json","./","./index.html","./style.css","./app.js","./catalog.js","./mac-derived-adapter.mjs","./mac-preview.mjs","./mac-bridge.mjs","./mac-bridge-view.mjs","./qa/qa_public_key.json","./qa/signed_transfer.json","./manifest.webmanifest","./icon-192.png","./icon-512.png","./fixtures/PAE06_QA_A_1_PAGE.pdf","./fixtures/PAE06_QA_B_2_PAGES.pdf","./assets/qa-a-page-1.webp","./assets/qa-b-page-1.webp","./assets/qa-b-page-2.webp","./cp0840-navigation.css","./qa-hub/candidates/cp0818b-idb-viewer/index.html","./qa-hub/candidates/cp0818b-idb-viewer/ui.css","./qa-hub/candidates/cp0818b-idb-viewer/entry.mjs","./qa-hub/candidates/cp0818b-idb-viewer/src/idb-readonly-bridge.mjs","./qa-hub/candidates/cp0818b-idb-viewer/src/render-verified-pdf.mjs","./qa-hub/candidates/cp0818-pagelink/src/pdf-page-link.mjs","./qa-hub/candidates/cp0818-pagelink/vendor/pdfjs/pdf.mjs","./qa-hub/candidates/cp0818-pagelink/vendor/pdfjs/pdf.worker.mjs","./qa-hub/candidates/cp0819-labs/index.html","./qa-hub/candidates/cp0819-labs/styles.css","./qa-hub/candidates/cp0819-labs/fixture.mjs","./qa-hub/candidates/cp0819-labs/lab-core.mjs","./qa-hub/candidates/cp0820-bplus/styles.css","./qa-hub/candidates/cp0822-bplus-contract/adapter.mjs","./qa-hub/candidates/cp0822-bplus-contract/app.mjs","./qa-hub/candidates/cp0822-bplus-contract/data-source.mjs","./qa-hub/candidates/cp0822-bplus-contract/fixture.mjs","./qa-hub/candidates/cp0823-r1-bplus/index.html","./qa-hub/candidates/cp0823-r1-bplus/export-launch.mjs","./qa-hub/candidates/cp0823-export/index.html","./qa-hub/candidates/cp0823-export/styles.css","./qa-hub/candidates/cp0823-export/export-plan.mjs","./qa-hub/candidates/cp0823-export/export-preview.mjs","./qa-hub/candidates/cp0823-export/synthetic-fixture.mjs","./qa-hub/candidates/cp0832-timeline/index.html","./qa-hub/candidates/cp0832-timeline/app.mjs","./qa-hub/candidates/cp0832-timeline/styles.css","./qa-hub/candidates/cp0832-timeline/fixture.mjs","./qa-hub/candidates/cp0832-timeline/timeline-core.mjs","./qa-hub/candidates/cp0835-visit/index.html","./qa-hub/candidates/cp0835-visit/app.mjs","./qa-hub/candidates/cp0835-visit/visit.css","./qa-hub/candidates/cp0835-visit/visit-core.mjs","./qa-hub/candidates/cp0836-hospital/index.html","./qa-hub/candidates/cp0836-hospital/app.mjs","./qa-hub/candidates/cp0836-hospital/hospital.css","./qa-hub/candidates/cp0836-hospital/hospital-core.mjs","./qa-hub/candidates/cp0837-history/index.html","./qa-hub/candidates/cp0837-history/app.mjs","./qa-hub/candidates/cp0837-history/history.css","./qa-hub/candidates/cp0837-history/history-core.mjs"];
const ALLOWED=new Set(FILES.map(x=>new URL(x,BASE).href));
const INDEX=new URL("./index.html",BASE);
// Only canonical synthetic viewer links; cache the HTML shell, never query-specific data.
const VIEWER=new URL("./qa-hub/candidates/cp0818b-idb-viewer/index.html",BASE);
const VIEWER_QUERIES=new Set(["?doc=qa-a&page=1","?doc=qa-b&page=1","?doc=qa-b&page=2"]);
self.addEventListener("install",e=>e.waitUntil((async()=>{
  const cache=await caches.open(CACHE);
  try{await cache.addAll(FILES)}
  catch(err){await caches.delete(CACHE);throw err}
  // Do not skipWaiting here: old clients keep a consistent bundle until release.
})()));
self.addEventListener("message",e=>{
  if(!e.data||e.data.type!=="PAE06_PWA_ACTIVATE_V1"||!e.ports||!e.ports[0])return;
  e.waitUntil((async()=>{
    const port=e.ports[0];
    try{
      if(e.data.expectedVersion!==VERSION||e.data.expectedBuildId!==BUILD_ID){
        port.postMessage({ok:false,reason:"WORKER_BUILD_MISMATCH"});return;
      }
      const windows=await self.clients.matchAll({type:"window",includeUncontrolled:true});
      if(windows.length!==1){port.postMessage({ok:false,reason:"MULTIPLE_OR_NO_CLIENTS"});return}
      await self.skipWaiting();
      port.postMessage({ok:true,reason:"USER_CONSENT_SINGLE_CLIENT"});
    }catch(err){port.postMessage({ok:false,reason:"ACTIVATION_UNAVAILABLE"})}
  })());
});
self.addEventListener("activate",e=>e.waitUntil((async()=>{
  // Only our exact known earlier TEST caches; never wipe unrelated caches or IndexedDB.
  const keys=await caches.keys();
  await Promise.all(keys.filter(k=>OLD_CACHES.has(k)).map(k=>caches.delete(k)));
  await self.clients.claim();
})()));
self.addEventListener("fetch",e=>{
  const u=new URL(e.request.url);
  if(e.request.method!=="GET"||u.origin!==BASE.origin)return;
  const navigation=e.request.mode==="navigate"&&(u.pathname===BASE.pathname||u.pathname===INDEX.pathname);
  const viewerNavigation=e.request.mode==="navigate"&&u.pathname===VIEWER.pathname&&VIEWER_QUERIES.has(u.search);
  if(!navigation&&!viewerNavigation&&!ALLOWED.has(u.href))return;
  e.respondWith((async()=>{
    const c=await caches.open(CACHE);
    const request=navigation?INDEX:viewerNavigation?VIEWER:e.request;
    const hit=await c.match(request);
    if(hit)return hit;
    try{return await fetch(e.request)}catch(err){
      if(navigation){const fallback=await c.match(INDEX);if(fallback)return fallback}
      throw err;
    }
  })());
});
