// The Worker injects a session-specific binding into the hosted title page.
const settings=document.getElementById("sharing");
const key="crawler.pending."+settings.dataset.binding;
const status=document.getElementById("sync");
const pending=new Map();
let sending=false;
let lastFinished;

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
      if(id===lastFinished && run.outcome!=="Interrupted") {
        for(const box of document.querySelectorAll(".feedback")) if(box.dataset.started===id) box.hidden=false;
      }
    }
  } catch { status.textContent="Offline · Sync pending"; }
  finally { sending=false; }
}

export function report(run) {
  if(settings.dataset.share!=="1") return;
  if(run.outcome!=="Interrupted") prepareNote(run);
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

// Only offer a note for the just-finished run after its opt-in upload succeeds.
// The draft stays in the form until the player explicitly submits it.

function prepareNote(run) {
  lastFinished=run.started;
  for(const box of document.querySelectorAll(".feedback")){
    box.hidden=true;
    box.open=false;
    delete box.dataset.started;
    const form=box.querySelector("form");
    form.reset();
    const button=form.querySelector("button");
    const status=form.querySelector("[role=status]");
    button.disabled=false;
    status.textContent="Optional · Sent with this journal only";
    if(box.closest("#title") && run.outcome!=="Abandoned") continue;
    box.dataset.started=run.started;
    form.onsubmit=async event=>{
      event.preventDefault();
      const note=form.querySelector("textarea").value.trim();
      if(!note || button.disabled) return;
      button.disabled=true;
      status.textContent="Sending…";
      try {
        const response=await fetch("/v2/feedback",{method:"POST",headers:{"Content-Type":"application/json"},
          body:JSON.stringify({binding:settings.dataset.binding,build:run.prototype,started:run.started,note})});
        if(lastFinished!==run.started) return;
        if(!response.ok) throw Error();
        form.reset();
        status.textContent="Note saved. Thank you!";
      } catch {
        if(lastFinished!==run.started) return;
        status.textContent="Could not save. Try again.";
        button.disabled=false;
      }
    };
  }
}
