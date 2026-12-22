/* Install and update controls are feature-detected. */
(function(){
  "use strict";
  if(typeof navigator==="undefined"||!navigator.serviceWorker||location.protocol==="file:"||(new URLSearchParams(location.search).has("preview")||location.pathname.endsWith("/demo.html")))return;
  let promptEvent,registration;
  const installButton=()=>document.querySelector("#pwa-install");
  function showInstall(){const button=installButton();if(button)button.hidden=!promptEvent}
  addEventListener("beforeinstallprompt",event=>{event.preventDefault();promptEvent=event;showInstall()});
  addEventListener("appinstalled",()=>{promptEvent=null;showInstall()});
  document.addEventListener("click",async event=>{
    if(event.target.closest("#pwa-install")&&promptEvent){promptEvent.prompt();await promptEvent.userChoice;promptEvent=null;showInstall()}
    if(event.target.closest("#pwa-update")&&registration?.waiting&&confirm("Reload Pathway to apply the update? Export any unsynced account changes first.")){registration.waiting.postMessage("SKIP_WAITING")}
  });
  function updateReady(){let button=document.querySelector("#pwa-update");if(!button){button=document.createElement("button");button.id="pwa-update";button.className="small pwa-update";button.textContent="Update available";document.body.append(button)}}
  navigator.serviceWorker.addEventListener("controllerchange",()=>{if(document.querySelector("#pwa-update"))location.reload()});
  navigator.serviceWorker.register("sw.js").then(reg=>{registration=reg;if(reg.waiting)updateReady();reg.addEventListener("updatefound",()=>{const worker=reg.installing;worker?.addEventListener("statechange",()=>{if(worker.state==="installed"&&navigator.serviceWorker.controller)updateReady()})})}).catch(()=>{});
  window.PathwayPWA={showInstall};
})();
