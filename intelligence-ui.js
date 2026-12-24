/* Transcript review, discovery, multi-target planning, and simulations. */
(function(root){
"use strict";
let review=null,result=null,options=null,scenario=null,locks=new Map();
const I=PathwayIntelligence;
const action=(label,name,extra="",cls="secondary")=>'<button type="button" class="'+cls+'" data-intel="'+name+'" '+extra+'>'+label+'</button>';
const link=(label,url)=>'<a href="'+esc(url)+'" target="_blank" rel="noopener noreferrer">'+esc(label)+' ↗</a>';
const gradesList=["","A+","A","A-","B+","B","B-","C+","C","C-","D+","D","D-","F","P","NP","W"];
function dataset(){try{return state.academicDataset?I.verifyDataset(state.academicDataset):null}catch{return null}}
function matchingDataset(){const d=dataset();return d&&d.institution.trim().toLowerCase()===state.profile.college.trim().toLowerCase()?d:null}
function transcriptCard(){return '<section class="card intelligence-card"><h2>Import an unofficial transcript</h2><p class="footnote">Read a PDF on your device and review every extracted course before saving. The original file is not uploaded or retained.</p><label class="upload-control"><input data-intel-file="transcript" type="file" aria-label="Upload unofficial transcript PDF" accept=".pdf,application/pdf"> Choose transcript PDF</label><p id="transcript-status" class="footnote" role="status">Choose a PDF up to 20 MB. Scans use local OCR (up to 10 scanned pages). Review recognition carefully.</p><p class="footnote">'+link("College of the Canyons transcript codes",PathwayReference.sources[0].url)+'</p></section>'}
function gradeBreakdown(){return '<details class="analytics-disclosure"><summary>Verified transfer GPA breakdown</summary>'+["UC","CSU"].map(system=>{const s=I.transferSummary(state.courses,system);return '<section><h3>'+system+' · '+gfmt(s.gpa)+'</h3><p class="footnote">'+fmt(s.earned)+' confirmed transferable earned units · '+s.unknown+' completed courses still unconfirmed.</p>'+(s.graded.length?'<div class="tablewrap"><table><thead><tr><th>Course</th><th>Grade</th><th>Units</th><th>Points</th></tr></thead><tbody>'+s.graded.map(c=>'<tr><td>'+esc(c.code)+'</td><td>'+esc(c.grade)+'</td><td>'+fmt(c.units)+'</td><td>'+fmt(c.units*PathwayAcademic.gradePoints[c.grade])+'</td></tr>').join("")+'</tbody></table></div>':'<p class="footnote">Confirm UC or CSU transferability in course details to calculate a verified estimate.</p>')+'</section>'}).join("")+'</details>'}
function transcriptPage(){return header("Academics","My transcript","Review academic history and imported coursework.",btn("+ Add course","add-course"))+transcriptCard()+gradeBreakdown()+'<section class="card intelligence-card"><h2>Academic history</h2>'+courseSection(state.courses,true)+'</section>'}
function datasetCard(){const d=dataset();return '<section class="card intelligence-card"><div class="sectionhead"><h2>Reviewed academic data</h2>'+action("JSON template","template","","small")+'</div><p class="footnote">Import official college catalog and campus-major requirements with source links, academic years and verification dates. Pathway does not infer articulation from titles.</p><label class="upload-control"><input data-intel-file="dataset" type="file" accept=".json,application/json" aria-label="Import reviewed academic data"> Import requirements JSON</label><p class="footnote" role="status" id="dataset-status">'+(d?esc(d.institution)+' · '+d.courses.length+' courses · '+d.programs.length+' pathways'+(!matchingDataset()?' · Set the current college to match this dataset.':""):"No campus-major dataset imported.")+'</p><p>'+link("Find articulation agreements on ASSIST","https://assist.org/")+'</p></section>'}
function baselineCards(){return '<div class="columns intelligence-grid">'+PathwayReference.baselines.map(b=>{const s=I.transferSummary(state.courses,b.system);return '<section class="card"><h3>'+b.system+' system-wide starting point</h3><div class="mini-stats"><div><small>Confirmed transferable units</small><strong>'+fmt(s.earned)+' / '+b.units+'</strong></div><div><small>Confirmed transferable GPA</small><strong>'+gfmt(s.gpa)+'</strong></div></div><p>Published baseline GPA '+b.residentGpa.toFixed(2)+(b.nonresidentGpa?' (nonresident '+b.nonresidentGpa.toFixed(2)+')':"")+'</p><p class="footnote">'+esc(b.cycle)+'</p><span class="badge warn">Eligibility Cannot Yet Be Verified</span><p class="footnote">'+link("Official requirements",b.source)+'</p></section>'}).join("")+'</div>'}
function programCards(d,q="",system="All"){
 const rows=d.programs.filter(p=>(system==="All"||p.system===system)&&(!q||PathwaySearch.rank([{title:p.university,fields:[p.major,p.system,p.pathway||"",p.location||""]}],q).length)).map(p=>I.evaluateProgram(p,state.courses.filter(c=>!c.institution||String(c.institution).trim().toLowerCase()===d.institution.trim().toLowerCase()))).sort((a,b)=>b.completed-a.completed||a.missing-b.missing);
 return rows.map(r=>{const p=r.program;return '<section class="card program-card"><h3>'+esc(p.university)+' · '+esc(p.major)+'</h3><p class="sub">'+esc(p.system)+' · '+esc(p.academicYear)+' · '+esc(p.pathway||"General transfer")+'</p><span class="badge '+(r.status==="Requirements Currently Met"?"":"warn")+'">'+esc(r.status)+'</span>'+(r.summary.undated||r.summary.repeats?'<p class="footnote">Review '+[r.summary.undated?r.summary.undated+" completed courses with missing terms":"",r.summary.repeats?r.summary.repeats+" repeated course codes with unresolved credit or GPA rules":""].filter(Boolean).join(" and ")+'.</p>':"")+'<div class="mini-stats"><div><small>Requirements completed</small><strong>'+r.completed+' / '+r.results.length+'</strong></div><div><small>Missing coursework</small><strong>'+r.missing+'</strong></div><div><small>Confirmed GPA</small><strong>'+gfmt(r.summary.gpa)+'</strong></div><div><small>Minimum GPA</small><strong>'+(p.minGpa==null?"—":p.minGpa.toFixed(2))+'</strong></div></div><details class="form-details"><summary>Requirement breakdown</summary>'+r.results.map(x=>'<div class="item"><div><strong>'+esc(x.requirement.title)+'</strong><small>'+esc(x.remaining.join(", "))+' · '+esc(x.requirement.academicYear)+' · '+link("Source",x.requirement.sourceUrl)+'</small></div><span class="badge">'+esc(x.status)+'</span></div>').join("")+'</details><p class="footnote">Source reviewed '+esc(p.verifiedOn)+' · '+link("Official source",p.sourceUrl)+'. Imported coursework and GPA measures cannot determine competitive admission.</p>'+action("Include in course plan","include",'data-program="'+esc(p.id)+'"',"primary")+'</section>'}).join("")||'<div class="empty">No matching pathways.</div>';
}
function assistCard(){const d=PathwayDirectory;return '<section class="card intelligence-card"><h2>College of the Canyons transfer data</h2><p>Browse '+d.courses.length+' published course entries from the 2026–27 COC catalog directly in course search. Select College of the Canyons in Settings to use institution-specific suggestions.</p><p>'+link("COC transfer agreements",d.sources.cocTransfer)+' · '+link("Open official ASSIST",d.sources.assist)+' · '+link("COC catalog",d.sources.catalog)+'</p><p class="footnote">Live agreement syncing requires approved ASSIST data access. '+link("Data access status",d.sources.access)+'. Campus-major requirements remain unverified until an official agreement is reviewed.</p><details class="form-details"><summary>Import approved ASSIST files</summary><p class="footnote">If you have approved ASSIST standard extracts, compare COC courses by exact code, units and effective term. Files are processed on this device.</p><form id="assist-import"><label class="field">Institutions file <input type="file" name="institutions" accept=".txt" required></label><label class="field">UC transferable courses <input type="file" name="uc" accept=".txt"></label><label class="field">CSU transferable courses <input type="file" name="csu" accept=".txt"></label><button class="primary">Review matches</button><p id="assist-status" role="status" class="footnote"></p></form></details></section>'}
function explorePage(){const d=matchingDataset();return header("California transfer","Explore universities","Find opportunities using source-linked requirements.")+baselineCards()+assistCard()+'<section class="card intelligence-card"><h2>Transfer pathways</h2><p>'+link("UC Transfer Admission Guarantee (TAG)",PathwayReference.sources.find(s=>s.title==="UC TAG eligibility").url)+' · '+link("CSU Associate Degree for Transfer (ADT)",PathwayReference.sources.find(s=>s.title==="CSU Associate Degree for Transfer").url)+'</p><p class="footnote">Campus and major eligibility requires current official requirements.</p></section>'+datasetCard()+(d?'<section class="intelligence-card"><div class="row"><input id="program-search" aria-label="Search university or major" placeholder="University or major"><select id="program-system" aria-label="University system"><option>All</option><option>UC</option><option>CSU</option><option>ADT</option></select></div><div id="program-results">'+programCards(d)+'</div></section>':'<section class="card intelligence-card"><h2>Major-specific matching</h2><p>Import reviewed pathways for your community college to identify actual required courses and major eligibility.</p></section>')}
function planningPage(){const d=matchingDataset(),year=new Date().getFullYear(),o=options||{startTerm:"Spring "+(year+1),endTerm:"Spring "+(year+2),maxUnits:15,summer:true,winter:false,programIds:state.planProgramIds||[]};if(!d||!d.programs.length)return header("Academic planning","Best course plan","Build a semester plan from reviewed official requirements.")+'<section class="card"><h2>No reviewed pathways yet</h2><p>Import a college and university-major dataset first.</p>'+action("Explore universities","explore","","primary")+'</section>';return header("Academic planning","Best course plan","Combine multiple targets and respect prerequisites, deadlines and unit limits.")+'<form id="optimization-form" class="card"><h2>Choose your pathways</h2>'+d.programs.map(p=>'<label class="check"><input type="checkbox" name="programId" value="'+esc(p.id)+'" '+(o.programIds.includes(p.id)?"checked":"")+'>'+esc(p.university)+' · '+esc(p.major)+' · '+esc(p.academicYear)+'</label>').join("")+'<div class="grid2">'+field("First planned term","startTerm",o.startTerm,"text","required")+field("Last allowed term","endTerm",o.endTerm,"text","required")+field("Maximum units per term","maxUnits",o.maxUnits,"number","min=1 max=30 step=0.5 required")+'</div>'+checkbox("summer","Include summer terms",o.summer)+checkbox("winter","Include winter terms",o.winter)+'<div class="row"><button class="primary">Generate best course plan</button>'+action("Reset locks","reset")+'</div><p class="footnote">The search minimizes scheduled units, completion time, summer work and workload imbalance while respecting course order and deadlines.</p></form>'+(result?renderPlan(result):"")}
function renderPlan(r){if(r.status!=="feasible")return '<section class="card intelligence-card"><h2>Plan could not be verified</h2><p>'+esc(r.reason)+'</p></section>';const original=state.courses.filter(c=>c.status==="Planned").reduce((n,c)=>n+c.units,0),terms=I.eligibleTerms(options.startTerm,options.endTerm,options.summer,options.winter).map(I.termName);return '<section class="card intelligence-card"><h2>'+(r.optimal?"Best plan found":"Feasible plan · search limited")+'</h2><div class="mini-stats"><div><small>Pathways covered</small><strong>'+r.programCount+'</strong></div><div><small>Requirements covered</small><strong>'+r.requirements+'</strong></div><div><small>New units</small><strong>'+fmt(r.units)+'</strong></div><div><small>Planned terms</small><strong>'+r.semesters+'</strong></div></div><p class="footnote">Existing planned units: '+fmt(original)+'. A difference is not a savings claim unless both plans cover the same requirements.</p>'+(r.assumptions.length?'<p class="footnote">Availability assumptions: '+esc(r.assumptions.join("; "))+'</p>':"")+'<p class="footnote">Future grades, application conditions and non-course eligibility still require review.</p>'+r.plan.map(t=>'<section class="semester-plan"><h3>'+esc(t.term)+'</h3>'+t.courses.map(c=>'<div class="item"><div><strong>'+esc(c.code)+' · '+esc(c.title)+'</strong><small>'+fmt(c.units)+' units · '+c.support.length+' target pathway(s) · Prerequisites: '+esc((c.prerequisites||[]).join(", ")||"None listed")+'</small></div><label class="footnote">Move / lock<select data-intel-move="'+esc(c.key)+'" aria-label="Move '+esc(c.code)+'">'+terms.map(term=>'<option '+(term===t.term?"selected":"")+'>'+esc(term)+'</option>').join("")+'</select></label></div>').join("")+'</section>').join("")+'<label class="check"><input id="replace-planned" type="checkbox"> Replace other unlocked planned courses</label>'+action("Apply course plan","apply","","primary")+'</section>'}
function runPlanning(o){const d=matchingDataset();if(!d)return;options=o;const history=state.courses.map(c=>locks.has(I.code(c.code))&&c.status==="Planned"?{...c,locked:true,term:locks.get(I.code(c.code))}:c);for(const [key,term] of locks){if(!history.some(c=>I.code(c.code)===key&&c.status==="Planned")){const c=d.courses.find(c=>I.code(c.code)===key);if(c)history.push({...c,id:"draft-"+key,term,status:"Planned",grade:"",locked:true})}}result=I.optimize({dataset:d,history,...o});render()}
function applyPlan(){if(result?.status!=="feasible")return;const replace=$("#replace-planned")?.checked,scheduled=result.plan.flatMap(t=>t.courses.map(c=>({...c,term:t.term})));if(!confirm("Apply "+scheduled.length+" planned courses? Completed and current courses are preserved."))return;const keys=new Set(scheduled.map(c=>I.code(c.code))),previous=state.courses.filter(c=>c.status==="Planned");state.courses=state.courses.filter(c=>c.status!=="Planned"||c.locked||(!replace&&!keys.has(I.code(c.code))));for(const c of scheduled){const prior=previous.find(p=>I.code(p.code)===I.code(c.code));if(state.courses.some(p=>p.status==="Planned"&&p.locked&&I.code(p.code)===I.code(c.code)))continue;state.courses.push({...prior,id:prior?.id||uid(),code:c.code,title:c.title,units:c.units,term:c.term,status:"Planned",grade:"",transfer:!!(c.transferUC||c.transferCSU),transferUC:c.transferUC??null,transferCSU:c.transferCSU??null,area:prior?.area||"",prerequisites:(c.prerequisites||[]).join(", "),locked:locks.has(I.code(c.code))})}state.planProgramIds=options.programIds;update("Course plan applied")}
function simulatorPage(){const courses=state.courses.filter(c=>["In progress","Planned","Completed"].includes(c.status));return header("Academic planning","Explore different grades","Compare hypothetical grades without changing academic history.")+'<form id="simulation-form" class="card"><h2>Grade scenario</h2>'+(courses.length?selectField("Course","course",courses.map(c=>[c.id,c.code+" · "+c.title]),scenario?.course||courses[0].id)+selectField("Hypothetical grade","grade",gradesList.filter(Boolean),scenario?.grade||"A")+field("Scenario name (optional)","name",scenario?.name||"")+'<button class="primary">Compare grades</button>':'<p>Add a course first.</p>')+'</form>'+(scenario?renderSimulation(scenario):"")+'<section class="card intelligence-card"><h2>Saved scenarios</h2>'+((state.scenarios||[]).map(s=>'<div class="item"><strong>'+esc(s.name||s.grade+" scenario")+'</strong>'+action("Compare","load",'data-scenario="'+esc(s.id)+'"',"small")+action("Delete","delete",'data-scenario="'+esc(s.id)+'"',"small")+'</div>').join("")||'<p class="footnote">No saved scenarios.</p>')+'</section>'}
function renderSimulation(s){const c=state.courses.find(c=>c.id===s.course);if(!c)return '<p>Course unavailable.</p>';const changed=state.courses.map(c=>c.id===s.course?{...c,status:s.grade==="W"?"Withdrawn":"Completed",grade:s.grade,earnedUnits:undefined}:c);const values=[["Cumulative GPA",PathwayAcademic.gpa(state.courses),PathwayAcademic.gpa(changed)],...["UC","CSU"].map(sys=>[sys+" confirmed transferable GPA",I.transferSummary(state.courses,sys).gpa,I.transferSummary(changed,sys).gpa])];return '<section class="card intelligence-card"><h2>'+esc(c.code)+' · hypothetical '+esc(s.grade)+'</h2><div class="tablewrap"><table><thead><tr><th>Metric</th><th>Current</th><th>Scenario</th><th>Change</th></tr></thead><tbody>'+values.map(([label,before,after])=>'<tr><td>'+label+'</td><td>'+gfmt(before)+'</td><td>'+gfmt(after)+'</td><td class="'+(before!==null&&after!==null?after>before?"improved":after<before?"declined":"":"")+'">'+(before===null||after===null?"—":(after-before>=0?"+":"")+(after-before).toFixed(2))+'</td></tr>').join("")+'</tbody></table></div><p class="footnote">This is a hypothetical calculation. Your course record is unchanged.</p>'+action("Save scenario","save-scenario")+'</section>'}

function bulkReviewControls(){
  const values=(label,field,options)=>'<label class="field"><span>'+label+'</span><select data-review-field="'+field+'" aria-label="'+label+'"><option value="">Change…</option>'+options.map(([value,text])=>'<option value="'+esc(value)+'">'+esc(text)+'</option>').join("")+'</select></label>';
  return '<section class="transcript-bulk" aria-label="Bulk edit transcript courses"><div class="sectionhead"><h3>Bulk edit courses</h3><span id="review-selection-count" class="badge" role="status"></span></div><label class="check"><input type="checkbox" id="review-select-all" checked> Include all courses</label><div class="bulk-actions"><button type="button" class="primary bulk-combined" data-review-field="completedUc" data-review-value="yes">Completed + UC transferable</button><button type="button" class="secondary" data-review-field="status" data-review-value="Completed">Mark completed</button><button type="button" class="secondary" data-review-field="uc" data-review-value="yes">UC transferable</button><button type="button" class="secondary" data-review-field="csu" data-review-value="yes">CSU transferable</button></div><details class="bulk-more"><summary>More bulk edits</summary><div class="grid2">'+values("Course status","status",["Completed","In progress","Planned","Withdrawn"].map(x=>[x,x]))+values("UC transferability","uc",[["yes","Yes"],["no","No"],["unknown","Unverified"]])+values("CSU transferability","csu",[["yes","Yes"],["no","No"],["unknown","Unverified"]])+values("Final grade","grade",gradesList.filter(x=>x&&x!=="W").map(x=>[x,x]))+'</div><label class="field"><span>Term for included courses</span><input id="review-bulk-term" type="text" placeholder="Fall 2026" maxlength="40"></label><button type="button" class="small" data-review-field="term" data-review-value="">Apply term</button></details><div class="bulk-feedback"><p class="footnote" id="review-bulk-feedback" role="status">Changes apply to included courses. Verify transferability and fill missing final grades before importing.</p><button type="button" id="review-undo" class="small" hidden>Undo bulk edit</button></div></section>';
}
function bindBulkReview(form){
  const includes=Array.from(form.querySelectorAll('input[name^="include-"]'));
  const selectAll=form.querySelector("#review-select-all"),count=form.querySelector("#review-selection-count"),feedback=form.querySelector("#review-bulk-feedback"),undoButton=form.querySelector("#review-undo");
  let lastEdit=[];
  function updateCount(){
    const included=includes.filter(input=>input.checked).length;
    count.textContent=included+" of "+includes.length+" included";
    selectAll.checked=included===includes.length;
    selectAll.indeterminate=included>0&&included<includes.length;
    for(const control of form.querySelectorAll("[data-review-field]"))control.disabled=included===0;
  }
  function apply(field,value){
    if(!String(value).trim()){feedback.textContent="Enter a term before applying it.";return}
    const changes=[];let affected=0,missing=0;
    for(const checkbox of includes.filter(input=>input.checked)){
      const suffix=checkbox.name.slice("include".length),read=name=>form.elements.namedItem(name+suffix);
      const row={status:read("status").value,grade:read("grade").value,earned:read("earned").value};
      const patch=PathwayTranscript.bulkPatch(row,field,value);
      let changed=false;
      for(const [name,next] of Object.entries(patch)){
        const control=read(name);
        if(control.value===next)continue;
        changes.push({control,before:control.value,after:next});control.value=next;changed=true;
      }
      if(changed)affected++;
      if(read("status").value==="Completed"&&!read("grade").value)missing++;
    }
    if(changes.length){lastEdit=changes;undoButton.hidden=false}
    feedback.textContent=affected+" course"+(affected===1?"":"s")+" updated."+(missing?" "+missing+" completed course"+(missing===1?" needs":"s need")+" a final grade.":"");
    if(["uc","csu","completedUc"].includes(field))feedback.textContent+=" Confirm classifications using official transfer information.";
  }
  selectAll.addEventListener("change",()=>{for(const checkbox of includes)checkbox.checked=selectAll.checked;updateCount()});
  for(const checkbox of includes)checkbox.addEventListener("change",updateCount);
  for(const button of form.querySelectorAll("button[data-review-field]"))button.addEventListener("click",()=>apply(button.dataset.reviewField,button.dataset.reviewField==="term"?form.querySelector("#review-bulk-term").value:button.dataset.reviewValue));
  for(const select of form.querySelectorAll("select[data-review-field]"))select.addEventListener("change",()=>{apply(select.dataset.reviewField,select.value);select.value=""});
  undoButton.addEventListener("click",()=>{
    for(const change of lastEdit)if(change.control.value===change.after)change.control.value=change.before;
    lastEdit=[];undoButton.hidden=true;feedback.textContent="Last bulk edit undone.";
  });
  updateCount();
}
function reviewDialog(parsed){
 review=parsed;const d=$("#dialog");
 const rows=parsed.rows.map((c,i)=>{
   const suffix="-"+i;
   return '<fieldset class="transcript-row"><legend>'+esc(c.code||"Course "+(i+1))+'</legend><label class="check"><input type="checkbox" name="include'+suffix+'" checked> Include this course</label><div class="grid2">'+
   field("Code","code"+suffix,c.code||"")+field("Title","title"+suffix,c.title||"")+field("Term","term"+suffix,c.term||"")+
   field("Attempted units","units"+suffix,c.units??"","number","min=0.5 max=30 step=0.01")+field("Earned units","earned"+suffix,c.earnedUnits??"","number","min=0 max=30 step=0.01")+
   selectField("Status","status"+suffix,["Completed","In progress","Withdrawn","Planned"],c.status||"Completed")+selectField("Grade","grade"+suffix,gradesList,c.grade||"")+
   selectField("UC transferable","uc"+suffix,[["unknown","Unverified"],["yes","Yes"],["no","No"]],"unknown")+selectField("CSU transferable","csu"+suffix,[["unknown","Unverified"],["yes","Yes"],["no","No"]],"unknown")+'</div>'+
   checkbox("excludeGpa"+suffix,"Exclude from GPA only if transcript confirms",false)+checkbox("excludeCredit"+suffix,"Exclude duplicate or disallowed credit",false)+
   (c.review?.length?'<p class="message">'+esc(c.review.join(" · "))+'</p>':"")+'</fieldset>';
 }).join("");
 d.innerHTML='<h2>Review transcript courses</h2><p class="footnote">Verify every course. Transferability and grade exclusions are not inferred.</p><form id="transcript-review-form">'+field("Institution","institution",parsed.institution||state.profile.college||"")+parsed.warnings.map(w=>'<p class="footnote">'+esc(w)+'</p>').join("") +bulkReviewControls()+'<div id="transcript-rows">'+rows+'</div><p id="transcript-review-error" class="message" role="alert"></p><div class="row"><button class="primary">Import reviewed courses</button>'+action("Cancel","cancel-transcript")+'</div></form>';
 d.showModal();bindAcademicFields(d);bindBulkReview(d.querySelector("#transcript-review-form"));
}
function saveTranscript(form){
 for(const control of form.querySelectorAll('[aria-invalid="true"]')){control.removeAttribute("aria-invalid");control.removeAttribute("aria-describedby")}
 const alert=$("#transcript-review-error");alert.textContent="";form.querySelector(".row").before(alert);
 const data=new FormData(form),institution=String(data.get("institution")||"").trim(),fresh=[],seen=new Set(state.courses.map(c=>I.code(c.code)+"|"+c.term.toLowerCase()));let duplicates=0;
 for(let i=0;i<review.rows.length;i++){
   const s="-"+i;if(!data.has("include"+s))continue;
   const read=name=>String(data.get(name+s)||"").trim(),courseCode=read("code"),title=read("title"),term=read("term"),units=Number(read("units")),earnedRaw=read("earned"),earnedUnits=earnedRaw===""?null:Number(earnedRaw),status=read("status"),grade=read("grade");
   const problem=[
     [!courseCode,"code","Enter a course code."],
     [!title,"title","Enter a course title."],
     [!term,"term","Enter the transcript term."],
     [!Number.isFinite(units)||units<.5||units>30,"units","Enter attempted units between 0.5 and 30."],
     [earnedUnits!=null&&(!Number.isFinite(earnedUnits)||earnedUnits<0||earnedUnits>units),"earned","Earned units cannot exceed attempted units."],
     [status==="Completed"&&!grade,"grade","Select the final grade or revise the course status."],
     [["In progress","Planned"].includes(status)&&grade,"grade","Clear the final grade or revise the course status."]
   ].find(([invalid])=>invalid);
   if(problem){
     const [,field,message]=problem;
     const alert=$("#transcript-review-error"),control=form.elements.namedItem(field+s);
     control.closest(".field").append(alert);
     alert.textContent=(courseCode||"Course "+(i+1))+". "+message;
     control.setAttribute("aria-invalid","true");control.setAttribute("aria-describedby",alert.id);control.focus();
     return;
   }
   const key=I.code(courseCode)+"|"+term.toLowerCase();if(seen.has(key)){duplicates++;continue}seen.add(key);
   const uc=read("uc"),csu=read("csu");
   fresh.push({id:uid(),institution,code:courseCode,title,term,units,earnedUnits,status:grade==="W"?"Withdrawn":status,grade:status==="Withdrawn"?"W":grade,area:"",transfer:uc==="yes"||csu==="yes",transferUC:uc==="unknown"?null:uc==="yes",transferCSU:csu==="unknown"?null:csu==="yes",excludeGpa:data.has("excludeGpa"+s),excludeCredit:data.has("excludeCredit"+s)});
 }
 if(!fresh.length){$("#transcript-review-error").textContent="No new courses selected; "+duplicates+" duplicates.";return}
 state.courses.push(...fresh);if(!state.profile.college&&institution)state.profile.college=institution;review=null;$("#dialog").close();update("Imported "+fresh.length+" reviewed courses; "+duplicates+" duplicates skipped");
}
function renderView(page){return page==="transcript"?transcriptPage():page==="explore"?explorePage():page==="optimizer"?planningPage():page==="simulator"?simulatorPage():""}
function bindView(page){if(page==="explore"&&matchingDataset()){const input=$("#program-search"),select=$("#program-system");const refresh=()=>{$("#program-results").innerHTML=programCards(matchingDataset(),input.value,select.value)};const panel=document.createElement("div");panel.className="academic-autocomplete";panel.id="program-search-suggestions";const wrapper=document.createElement("div");wrapper.className="autocomplete-field";input.after(wrapper);wrapper.append(input,panel);search.bind(input,panel,{items:()=>matchingDataset().programs.map(p=>({id:p.id,title:p.university+" · "+p.major,subtitle:p.academicYear,fields:[p.university,p.major,p.pathway]})),render:resultMarkup,onQuery:refresh,choose:item=>{input.value=item.title.split(" · ")[1];refresh()}});select?.addEventListener("change",refresh)}}
document.addEventListener("change",async event=>{
 const input=event.target;
 if(input.dataset.intelFile==="transcript"){
   const status=$("#transcript-status");if(!input.files[0])return;status.textContent="Reading the transcript on your device…";
   try{const parsed=await PathwayTranscript.extractPdf(input.files[0],message=>{status.textContent=message});status.textContent=parsed.rows.length+" possible course rows found.";if(parsed.rows.length)reviewDialog(parsed);else status.textContent=parsed.warnings.join(" ")}catch(err){status.textContent="Could not read transcript: "+err.message}finally{input.value=""}
 }else if(input.dataset.intelFile==="dataset"){
   const status=$("#dataset-status");try{const file=input.files[0];if(!file)return;if(file.size>2_000_000)throw Error("Dataset exceeds 2 MB.");const d=I.verifyDataset(JSON.parse(await file.text()));if(confirm("Import reviewed data for "+d.institution+" ("+d.programs.length+" pathways)?")){state.academicDataset=d;result=null;update("Academic dataset imported")}}catch(err){status.textContent=err.message}finally{input.value=""}
 }else if(input.dataset.intelMove&&options){
   const key=input.dataset.intelMove,prior=locks.get(key);locks.set(key,input.value);const previous=result;runPlanning(options);if(result.status!=="feasible"){const reason=result.reason;if(prior)locks.set(key,prior);else locks.delete(key);result=previous;render();toast("Move not applied: "+reason)}
 }
});
document.addEventListener("submit",event=>{
 const form=event.target;
 if(form.id==="transcript-review-form"){event.preventDefault();saveTranscript(form)}
 if(form.id==="optimization-form"){event.preventDefault();const d=new FormData(form);runPlanning({programIds:d.getAll("programId"),startTerm:String(d.get("startTerm")),endTerm:String(d.get("endTerm")),maxUnits:Number(d.get("maxUnits")),summer:d.has("summer"),winter:d.has("winter")})}
 if(form.id==="simulation-form"){event.preventDefault();const d=new FormData(form);scenario={course:String(d.get("course")),grade:String(d.get("grade")),name:String(d.get("name")||"")};render()}
});
document.addEventListener("click",event=>{
 const b=event.target.closest("[data-intel]");if(!b)return;
 switch(b.dataset.intel){
   case "template":downloadFile("pathway-verified-data-template.json",JSON.stringify({version:1,institution:"College of the Canyons",courses:[],programs:[]},null,2),"application/json");break;
   case "explore":navigate("explore");break;
   case "include":state.planProgramIds=[...new Set([...(state.planProgramIds||[]),b.dataset.program])];save();options=null;navigate("optimizer");break;
   case "apply":applyPlan();break;
   case "reset":locks.clear();if(options)runPlanning(options);break;
   case "cancel-transcript":review=null;$("#dialog").close();break;
   case "save-scenario":if(scenario){state.scenarios=[...(state.scenarios||[]),{...scenario,id:uid()}];update("Scenario saved")}break;
   case "load":scenario=(state.scenarios||[]).find(s=>s.id===b.dataset.scenario);render();break;
   case "delete":state.scenarios=(state.scenarios||[]).filter(s=>s.id!==b.dataset.scenario);update("Scenario removed");break;
 }
});

document.addEventListener("submit",async event=>{
  if(event.target.id!=="assist-import")return;
  event.preventDefault();
  const form=event.target,status=form.querySelector("#assist-status"),data=new FormData(form),button=form.querySelector("button");
  button.disabled=true;status.textContent="Reading approved extracts…";
  try{
    const institutions=data.get("institutions"),uc=data.get("uc"),csu=data.get("csu");
    if(!uc?.size&&!csu?.size)throw Error("Select at least one UC or CSU file.");
    if([institutions,uc,csu].some(f=>f?.size>50_000_000))throw Error("Each extract must be under 50 MB.");
    const names=await institutions.text(),rows=[];
    if(uc?.size)rows.push(...PathwayAssist.importExtract(names,await uc.text(),"UC"));
    if(csu?.size)rows.push(...PathwayAssist.importExtract(names,await csu.text(),"CSU"));
    const review=PathwayAssist.reviewCourses(state.courses,rows,state.profile.college);
    if(!review.changes.length){status.textContent="No new matching records. "+review.limited.length+" credit-limited matches require manual review.";return}
    const details=review.changes.map(c=>c.code+" · "+c.term+" · "+c.system+(c.prior===false?" (overrides earlier non-transferable flag)":""));
    if(!confirm("Apply "+review.changes.length+" exact transferability matches?\n"+details.slice(0,12).join("\n")+(details.length>12?"\n…":"")+"\n"+review.limited.length+" credit-limited matches require manual review.")){status.textContent="No records changed.";return}
    for(const change of review.changes){const course=state.courses.find(c=>c.id===change.id);if(!course)continue;course["transfer"+change.system]=true;course.transfer=true;course.assistReviewedOn=new Date().toISOString().slice(0,10)}
    update("Applied "+review.changes.length+" ASSIST course matches. "+review.limited.length+" credit limitations require review.");
  }catch(err){status.textContent=err.message}finally{button.disabled=false}
});

root.PathwayIntelligenceUI={renderView,bindView,transcriptCard,gradeBreakdown};
})(globalThis);
