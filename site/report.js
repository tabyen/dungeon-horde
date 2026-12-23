// The Worker injects a session-specific binding into the hosted title page.
const settings=document.getElementById("sharing");
const key="crawler.pending."+settings.dataset.binding;
const status=document.getElementById("sync");
const pending=new Map();
let sending=false;

function persist() {
  try {
    if(pending.size) localStorage.setItem(key,JSON.stringify([...pending]));
    else localStorage.removeItem(key);
  } catch { status.textContent="Local queue unavailable"; }
}

async function flush() {
  if(sending || !pending.size) return;
  sending=true;
  try {
    for (const [id,run] of pending) {
      const body=JSON.stringify({binding:settings.dataset.binding,run});
      const response=await fetch("/v2/report",{method:"POST",headers:{"Content-Type":"application/json"},
        body,keepalive:new Blob([body]).size<60000});
      if(!response.ok) {
        status.textContent=response.status===401?"Session expired · Sign in again":"Sync pending";
        break;
      }
      if(pending.get(id)===run) pending.delete(id);
      persist();
      status.textContent="Journal synced";
    }
  } catch { status.textContent="Offline · Sync pending"; }
  finally { sending=false; }
}

export function report(run) {
  if(settings.dataset.share!=="1") return;
  pending.set(run.started,run);
  persist();
  void flush();
}
if(settings.dataset.share==="1"){
  try {
    for(const [id,run] of JSON.parse(localStorage.getItem(key)||"[]")) pending.set(id,run);
  } catch { /* damaged queue leaves the local journal intact */ }
  window.addEventListener("online",flush);
  window.addEventListener("pageshow",flush);
  setInterval(flush,60000);
  void flush();
}
settings.addEventListener("submit",()=>{pending.clear();persist();});
