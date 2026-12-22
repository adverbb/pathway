/* Optional same-origin account layer. No account data is persisted in browser storage. */
(function(root){
  "use strict";
  let config,user=null,available=false,revision=0,pending=null,inFlight=null,blocked=false,dialog,button,status;
  const active=()=>Boolean(user);
  async function api(path,method="GET",data){
    const response=await fetch("/api/"+path,{method,credentials:"same-origin",headers:{"Content-Type":"application/json","X-Pathway-Request":"1"},...(data?{body:JSON.stringify(data)}:{})});
    if(!response.headers.get("content-type")?.includes("application/json"))throw new Error("Account service unavailable. Run server.py or use local planning.");
    const result=await response.json();
    if(!response.ok){const error=new Error(result.error||"Account request failed");error.status=response.status;throw error}return result
  }
  function message(text){if(status)status.textContent=text}
  function refresh(){button.textContent=user?"● Account":"Sign in";button.setAttribute("aria-label",user?"Manage account":"Sign in to Pathway")}
  async function enter(email,offerImport){
    const remote=await api("records");let data=remote.data;
    if(data&&!config.validate(data))throw Error("Saved records could not be loaded safely. Export from your previous device.");
    if(!data){data=offerImport&&confirm("Copy the current local planner into your account?")?config.getState():config.empty()}
    user=email;revision=remote.revision;pending=null;blocked=false;config.replace(data);refresh();message("Account synced");
    if(!remote.data)queue(data)
  }
  function queue(data){
    if(!user)return false;
    pending=JSON.parse(JSON.stringify(data));message("Syncing…");if(!blocked)flush();return true
  }
  async function flush(){
    if(inFlight)return inFlight;
    if(!user||blocked||!pending)return;
    inFlight=(async()=>{while(pending&&user&&!blocked){const data=pending;pending=null;try{const result=await api("records","PUT",{revision,data});revision=result.revision;message("Saved to account")}catch(err){pending=pending||data;blocked=err.status===409||err.status===401;message(err.status===401?"Session expired · export backup":blocked?"Sync conflict · export backup":"Sync paused · retry");config.notify(err.message);break}}})().finally(()=>{inFlight=null});
    return inFlight
  }
  function open(mode="login"){
    if(!available&&!user){dialog.innerHTML='<h2>Account sync unavailable</h2><p>This host supports local planning. Start the account service to sync across devices.</p><button class="primary" id="account-close">Continue locally</button>';dialog.querySelector('#account-close').onclick=()=>dialog.close();dialog.showModal();return}
    if(user){dialog.innerHTML='<h2>Account</h2><p class="account-email"></p><p>Academic records sync to your private account when the account service is reachable.</p><div class="row"><button class="primary" id="account-retry">Retry sync</button><button class="secondary" id="account-logout">Sign out</button><button class="secondary" id="account-close">Close</button></div><p><button class="small danger" id="account-delete">Delete account</button></p>';dialog.querySelector(".account-email").textContent=user;dialog.querySelector("#account-retry").onclick=()=>{if(blocked){config.notify("Export a backup and reload to resolve the conflict.");return}flush()};dialog.querySelector("#account-logout").onclick=async()=>{await flush();if(pending&&!confirm("Some account changes have not synced. Sign out anyway? Export a backup first if needed."))return;try{await api("logout","POST",{})}catch(err){if(err.status!==401){config.notify(err.message);return}}user=null;pending=null;blocked=false;config.restoreLocal();refresh();message("Local planner");dialog.close()};dialog.querySelector("#account-close").onclick=()=>dialog.close();dialog.querySelector("#account-delete").onclick=()=>{dialog.close();deleteAccount()};dialog.showModal();return}
    dialog.innerHTML='<h2>'+(mode==="register"?"Create an account":"Sign in")+'</h2><p class="footnote">Use your account to sync records between devices. Local planning works without an account.</p><form id="account-form"><div class="field"><label for="account-email">Email</label><input type="email" id="account-email" name="email" required autocomplete="email" maxlength="254"></div><div class="field"><label for="account-password">Password</label><input id="account-password" type="password" name="password" required minlength="12" maxlength="128" autocomplete="'+(mode==="register"?"new-password":"current-password")+'"></div><p id="account-error" role="alert" class="message"></p><div class="row"><button class="primary">'+(mode==="register"?"Create account":"Sign in")+'</button><button type="button" class="secondary" id="account-close">Cancel</button></div></form><button type="button" class="small" id="account-switch">'+(mode==="register"?"Already have an account? Sign in":"Create an account")+'</button>';
    dialog.querySelector("#account-close").onclick=()=>dialog.close();dialog.querySelector("#account-switch").onclick=()=>{dialog.close();open(mode==="register"?"login":"register")};dialog.querySelector("form").onsubmit=async event=>{event.preventDefault();const form=event.currentTarget;const submit=form.querySelector("button"),error=form.querySelector("#account-error");submit.disabled=true;error.textContent="";try{const result=await api(mode,"POST",Object.fromEntries(new FormData(form)));await enter(result.user,true);dialog.close()}catch(err){error.textContent=err.message}finally{submit.disabled=false}};dialog.showModal()
  }
  function deleteAccount(){
    dialog.innerHTML='<h2>Delete account</h2><p>This permanently deletes the account, saved planner records, and sessions. Export a backup from Settings first if you want to keep your data.</p><form><div class="field"><label for="delete-password">Current password</label><input id="delete-password" name="password" type="password" required minlength="12" maxlength="128" autocomplete="current-password"></div><div class="field"><label for="delete-confirm">Type DELETE to confirm</label><input id="delete-confirm" name="confirm" required pattern="DELETE"></div><p class="message" role="alert"></p><div class="row"><button class="primary danger">Delete account permanently</button><button type="button" class="secondary" id="delete-cancel">Cancel</button></div></form>';
    dialog.querySelector("#delete-cancel").onclick=()=>{dialog.close();open()};
    dialog.querySelector("form").onsubmit=async event=>{event.preventDefault();const form=event.currentTarget,submit=form.querySelector("button");submit.disabled=true;try{await flush();await api("delete-account","POST",Object.fromEntries(new FormData(form)));user=null;pending=null;blocked=false;config.restoreLocal();refresh();message("Local planner");dialog.close();config.notify("Account deleted")}catch(err){form.querySelector(".message").textContent=err.message}finally{submit.disabled=false}};dialog.showModal()
  }
  async function configure(options){
    config=options;button=document.querySelector("#account-button");status=document.querySelector("#sync-status");dialog=document.createElement("dialog");dialog.id="account-dialog";document.body.append(dialog);button.addEventListener("click",()=>open());refresh();message("Local planner");window.addEventListener("online",()=>{if(!blocked)flush()});window.addEventListener("beforeunload",event=>{if(user&&(pending||inFlight)){event.preventDefault();event.returnValue=""}});
    try{const result=await api("session");if(!Object.hasOwn(result,"user"))throw Error("Account service unavailable");available=true;if(result.user)await enter(result.user,false)}catch{message("Local planner · offline")}
    const mode=new URLSearchParams(location.search).get("account");if(!user&&["login","register"].includes(mode))open(mode);
  }
  root.PathwayAccount={configure,active,queue,open};
})(globalThis);
