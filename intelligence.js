/* Source-backed transfer evaluation and bounded search for joint course plans. */
(function(root){
  "use strict";
  const academic=root.PathwayAcademic,GP=academic.gradePoints;
  const code=value=>String(value||"").toUpperCase().replace(/[^A-Z0-9]/g,"");
  const seasons=["Winter","Spring","Summer","Fall"];
  function termNumber(value){const m=/^(Winter|Spring|Summer|Fall)\s+(\d{4})$/i.exec(String(value||"").trim());if(!m)return null;return Number(m[2])*4+seasons.findIndex(x=>x.toLowerCase()===m[1].toLowerCase())}
  const termName=n=>seasons[n%4]+" "+Math.floor(n/4);
  const validDate=value=>{if(typeof value!=="string"||!/^\d{4}-\d{2}-\d{2}$/.test(value))return false;const date=new Date(value);return !Number.isNaN(+date)&&date.toISOString().slice(0,10)===value};
  function source(value){try{const url=new URL(value);return url.protocol==="https:"&&!!url.hostname&&!url.username&&!url.password}catch{return false}}
  const array=value=>Array.isArray(value);
  function verifyDataset(raw){
    if(!raw||raw.version!==1||typeof raw.institution!=="string"||!raw.institution.trim()||!array(raw.courses)||!array(raw.programs)||raw.courses.length>5000||raw.programs.length>250)throw Error("Dataset must contain a college, courses and programs (version 1).");
    const courses=new Map(),programIds=new Set();
    for(const c of raw.courses){
      if(!c||!code(c.code)||typeof c.title!=="string"||!Number.isFinite(c.units)||c.units<=0||c.units>30||courses.has(code(c.code)))throw Error("Each catalog course needs a unique code, title and valid units.");
      if(!array(c.prerequisites)||!array(c.corequisites)||c.prerequisitesVerified!==true)throw Error("Confirm prerequisite and corequisite lists for "+c.code+" (use empty lists if none).");
      for(const field of ["prerequisites","corequisites","offeredTerms"]){if(c[field]!=null&&(!array(c[field])||c[field].some(v=>typeof v!=="string")))throw Error("Invalid course "+field+" for "+c.code);}
      if(c.offeredTerms?.some(t=>!seasons.includes(t)&&termNumber(t)===null))throw Error("Invalid availability for "+c.code);
      if(!source(c.sourceUrl)||!validDate(c.verifiedOn))throw Error("Course "+c.code+" needs an official source URL and verification date.");
      courses.set(code(c.code),{...c,key:code(c.code)});
    }
    for(const p of raw.programs){
      if(!p||typeof p.id!=="string"||!p.id||programIds.has(p.id)||!["UC","CSU","ADT"].includes(p.system)||!p.university||!p.major||!p.academicYear||!source(p.sourceUrl)||!validDate(p.verifiedOn)||!array(p.requirements))throw Error("Every program needs a unique ID, campus, major, cycle, source and requirements.");
      if(p.minGpa!=null&&(!Number.isFinite(p.minGpa)||p.minGpa<0||p.minGpa>4))throw Error("Invalid minimum GPA for "+p.id);
      if(p.minUnits!=null&&(!Number.isFinite(p.minUnits)||p.minUnits<0||p.minUnits>200))throw Error("Invalid minimum units for "+p.id);
      if(p.deadlineTerm!=null&&termNumber(p.deadlineTerm)===null)throw Error("Invalid program deadline term.");
      programIds.add(p.id);const requirementIds=new Set();
      for(const r of p.requirements){
        if(!r||typeof r.id!=="string"||!r.id||requirementIds.has(r.id)||!r.title||!r.type||!r.academicYear||!source(r.sourceUrl)||!validDate(r.verifiedOn)||!array(r.alternatives)||r.alternatives.some(group=>!array(group)||!group.length||group.some(c=>typeof c!=="string"||!code(c))))throw Error("Invalid requirement in "+p.id);
        requirementIds.add(r.id);if(r.academicYear!==p.academicYear)throw Error("Requirement "+r.id+" has a different academic year from its program.");
        if(r.minimumGrade!=null&&!Object.hasOwn(GP,r.minimumGrade))throw Error("Invalid grade threshold for "+r.id);
        if(r.deadlineTerm!=null&&termNumber(r.deadlineTerm)===null)throw Error("Invalid requirement deadline.");
        if(r.alternatives.some(group=>group.some(c=>!courses.has(code(c)))))throw Error("Requirement "+r.id+" refers to a course absent from the catalog.");
      }
    }
    return raw;
  }
  const earlierDeadline=(a,b)=>Math.min(a??Infinity,b??Infinity);
  function beforeDeadline(course,deadline){
    const term=termNumber(course.term);
    return !Number.isFinite(deadline)||(term!==null&&term<=deadline);
  }
  function verifiedPassed(c,minimum="C"){
    return c.status==="Completed"&&!c.excludeCredit&&(c.grade==="P"?c.passEquivalent===true&&GP[minimum]<=GP.C:Object.hasOwn(GP,c.grade)&&GP[c.grade]>=GP[minimum]);
  }
  function requirementResult(requirement,history,programDeadline=null){
    if(requirement.verified!==true||!requirement.alternatives.length)return{status:"Unverified",remaining:[]};
    const deadline=earlierDeadline(programDeadline,termNumber(requirement.deadlineTerm));
    const threshold=requirement.minimumGrade||"C";
    const completed=key=>history.some(c=>code(c.code)===key&&verifiedPassed(c,threshold)&&beforeDeadline(c,deadline));
    const planned=key=>history.some(c=>code(c.code)===key&&["In progress","Planned"].includes(c.status)&&beforeDeadline(c,deadline));
    const missing=requirement.alternatives.map(group=>group.map(code).filter(key=>!completed(key))).sort((a,b)=>a.length-b.length);
    if(!missing[0].length)return{status:"Completed",remaining:[]};
    const plannedGroup=missing.find(group=>group.every(planned));
    return plannedGroup?{status:"Planned",remaining:plannedGroup}:{status:"Missing",remaining:missing[0]};
  }
  function transferSummary(history,system,deadline=Infinity){
    const completed=history.filter(c=>c.status==="Completed");
    const known=completed.filter(c=>c["transfer"+system]===true&&beforeDeadline(c,deadline));
    const graded=known.filter(academic.gradeIncluded);
    const unknown=completed.filter(c=>beforeDeadline(c,deadline)&&typeof c["transfer"+system]!=="boolean").length;
    const undated=Number.isFinite(deadline)?completed.filter(c=>c["transfer"+system]!==false&&termNumber(c.term)===null).length:0;
    const attempts=new Map();
    for(const c of known){
      const key=code(c.code)+"|"+String(c.institution||"").trim().toLowerCase();
      const counts=attempts.get(key)||{grade:0,credit:0};
      counts.grade+=Number(academic.gradeIncluded(c));counts.credit+=Number(academic.earned(c));attempts.set(key,counts);
    }
    const repeats=[...attempts.values()].filter(x=>x.grade>1||x.credit>1).length;
    return {gpa:academic.gpa(known),earned:academic.credits(known),unknown,undated,repeats,graded};
  }
  function evaluateProgram(program,history){
    const deadline=termNumber(program.deadlineTerm);
    const system=program.system==="ADT"?"CSU":program.system;
    const summary=transferSummary(history,system,deadline);
    const results=program.requirements.map(r=>({requirement:r,...requirementResult(r,history,deadline)}));
    const completed=results.filter(r=>r.status==="Completed").length,missing=results.filter(r=>r.status==="Missing").length,unverified=results.filter(r=>r.status==="Unverified").length;
    const gpaOK=program.minGpa==null||summary.gpa===null?null:summary.gpa>=program.minGpa;
    const unitsOK=program.minUnits==null?null:summary.earned>=program.minUnits;
    let status="Eligibility Cannot Yet Be Verified";
    if(program.verified===true&&program.completeData===true&&!unverified&&summary.unknown===0&&summary.undated===0&&summary.repeats===0&&gpaOK!==null&&unitsOK!==null){
      if(!gpaOK)status="GPA Requirement Not Met";
      else if(completed===results.length&&unitsOK)status="Requirements Currently Met";
      else if(!missing&&results.length){const future=history.filter(c=>["Planned","In progress"].includes(c.status)&&c["transfer"+system]===true&&(deadline===null||(termNumber(c.term)!==null&&termNumber(c.term)<=deadline)));const earnedKeys=new Set(history.filter(c=>c.status==="Completed"&&academic.earned(c)).map(c=>code(c.code)));const unique=new Map(future.filter(c=>!earnedKeys.has(code(c.code))).map(c=>[code(c.code),c]));status=summary.earned+[...unique.values()].reduce((n,c)=>n+c.units,0)>=program.minUnits?"On Track With Planned Coursework":"Additional Coursework Required";}
      else status="Additional Coursework Required";
    }
    return{program,summary,results,completed,missing,unverified,status,gpaOK,unitsOK};
  }
  function eligibleTerms(start,end,summer=true,winter=false){const a=termNumber(start),b=termNumber(end);if(a===null||b===null||b<a||b-a>40)return[];return Array.from({length:b-a+1},(_,i)=>i+a).filter(n=>(summer||n%4!==2)&&(winter||n%4!==0))}
  function optimize({dataset,programIds,history,startTerm,endTerm,maxUnits=15,summer=true,winter=false}){
    const terms=eligibleTerms(startTerm,endTerm,summer,winter);
    if(!terms.length||!Number.isFinite(maxUnits)||maxUnits<=0)return{status:"infeasible",reason:"Choose a valid start and transfer deadline, and a positive unit limit."};
    const programs=dataset.programs.filter(p=>programIds.includes(p.id));
    if(!programs.length)return{status:"unverified",reason:"Select at least one imported university or major pathway."};
    if(programs.some(p=>p.verified!==true||p.completeData!==true||p.requirements.some(r=>r.verified!==true||!r.alternatives.length)))return{status:"unverified",reason:"The selected pathways contain unverified or incomplete requirements."};
    history=history.filter(c=>!c.institution||String(c.institution).trim().toLowerCase()===dataset.institution.trim().toLowerCase());
    const catalog=new Map(dataset.courses.map(c=>[code(c.code),c]));
    const completedBefore=(key,term)=>history.some(c=>code(c.code)===key&&verifiedPassed(c,"C")&&termNumber(c.term)!==null&&termNumber(c.term)<term);
    const completed=key=>completedBefore(key,terms.at(-1));
    const currentTerm=new Map();
    for(const c of history.filter(c=>c.status==="In progress"&&termNumber(c.term)!==null))currentTerm.set(code(c.code),termNumber(c.term));
    const locked=new Map(history.filter(c=>c.status==="Planned"&&c.locked).map(c=>[code(c.code),termNumber(c.term)]));
    const requirements=programs.flatMap(p=>p.requirements.map(r=>({r,p})));
    const choices=requirements.map(({r,p})=>{
      const deadline=Math.min(termNumber(p.deadlineTerm)??terms.at(-1),termNumber(r.deadlineTerm)??terms.at(-1));
      const opts=r.alternatives.map(group=>group.map(code).filter(key=>!history.some(c=>code(c.code)===key&&verifiedPassed(c,r.minimumGrade||"C")&&beforeDeadline(c,deadline))));
      return{opts,deadline};
    });
    const maxSteps=60000;let steps=0,limited=false,best=null,firstReason="";
    function fail(reason){if(!firstReason)firstReason=reason;return null}
    function evaluate(selection,deadlines){
      const required=new Set([...selection,...locked.keys()]),visiting=new Set();
      function closure(key){
        if((!selection.has(key)&&completed(key))||currentTerm.has(key))return true;
        if(visiting.has(key))return false;
        const course=catalog.get(key);if(!course)return false;
        visiting.add(key);required.add(key);
        for(const prereq of [...(course.prerequisites||[]),...(course.corequisites||[])].map(code))if(!required.has(prereq)&&!closure(prereq))return false;
        visiting.delete(key);return true;
      }
      for(const key of [...required])if(!closure(key))return fail("A prerequisite is missing from the catalog or has a circular dependency.");
      for(const key of [...required])if((!selection.has(key)&&completed(key))||currentTerm.has(key))required.delete(key);
      for(const [key,term] of currentTerm){if(deadlines.has(key)&&term>deadlines.get(key))return fail("A current course ends after a required completion deadline.")}
      const all=[...required];
      const units=all.reduce((n,key)=>n+(catalog.get(key)?.units||0),0);
      if(best&&units>best.units)return null;
      const assignment=new Map(),loads=new Map(terms.map(term=>[term,0]));
      for(const c of history.filter(c=>c.status==="In progress"&&termNumber(c.term)!==null)){const t=termNumber(c.term);if(loads.has(t))loads.set(t,loads.get(t)+c.units)}
      if([...loads.values()].some(n=>n>maxUnits))return fail("Current courses already exceed the selected term unit limit.");
      function possible(key,t){
        const c=catalog.get(key);if(!c||t>(deadlines.get(key)??terms.at(-1))||loads.get(t)+c.units>maxUnits)return false;
        if(locked.has(key)&&locked.get(key)!==t)return false;
        if(c.offeredTerms?.length&&!c.offeredTerms.includes(seasons[t%4])&&!c.offeredTerms.includes(termName(t)))return false;
        for(const k of (c.prerequisites||[]).map(code)){if(completedBefore(k,t))continue;const at=assignment.get(k)??currentTerm.get(k);if(at==null||at>=t)return false}
        for(const k of (c.corequisites||[]).map(code)){if(completedBefore(k,t+1))continue;const at=assignment.get(k)??currentTerm.get(k);if(at!=null&&at>t)return false}
        for(const [other,at] of assignment){const o=catalog.get(other);if((o.prerequisites||[]).map(code).includes(key)&&t>=at)return false;if((o.corequisites||[]).map(code).includes(key)&&t>at)return false}
        return true;
      }
      function schedule(){
        if(++steps>maxSteps){limited=true;return}
        if(assignment.size===all.length){
          for(const key of all){const c=catalog.get(key),at=assignment.get(key);if((c.corequisites||[]).map(code).some(k=>!completedBefore(k,at+1)&&((assignment.get(k)??currentTerm.get(k))==null||(assignment.get(k)??currentTerm.get(k))>at)))return}
          for(const program of programs){
            if(program.minUnits==null&&program.minGpa==null)continue;
            const system=program.system==="ADT"?"CSU":program.system;
            const deadline=Math.min(termNumber(program.deadlineTerm)??terms.at(-1),terms.at(-1));
            const summary=transferSummary(history,system,deadline);
            const earned=summary.earned;
            const counted=new Set(history.filter(c=>c["transfer"+system]===true&&academic.earned(c)&&beforeDeadline(c,deadline)).map(c=>code(c.code)));
            const addsCredit=(key,units)=>{if(counted.has(key))return 0;counted.add(key);return units};
            const current=history.filter(c=>c.status==="In progress"&&c["transfer"+system]===true&&beforeDeadline(c,deadline)).reduce((n,c)=>n+addsCredit(code(c.code),c.units),0);
            const scheduled=all.filter(key=>catalog.get(key)["transfer"+system]===true&&assignment.get(key)<=deadline).reduce((n,key)=>n+addsCredit(key,catalog.get(key).units),0);
            const oldUnits=summary.graded.reduce((n,c)=>n+c.units,0),oldPoints=summary.graded.reduce((n,c)=>n+c.units*GP[c.grade],0);if(program.minGpa!=null&&(oldUnits+current+scheduled)>0&&(oldPoints+4*(current+scheduled))/(oldUnits+current+scheduled)<program.minGpa){fail("Even an all-A scenario cannot meet the imported minimum GPA before the deadline.");return}
            if(program.minUnits!=null&&earned+current+scheduled<program.minUnits){fail("The selected requirements do not supply enough verified transferable units. Add verified elective or GE requirements before optimizing.");return}
          }
          const end=Math.max(terms[0],...assignment.values()),summerCount=[...assignment.values()].filter(t=>t%4===2).length;
          const balance=[...loads.values()].reduce((n,v)=>n+v*v,0);
          const score=[units,end,summerCount,balance];
          if(!best||score.some((x,i)=>x<best.score[i]&&score.slice(0,i).every((v,j)=>v===best.score[j])))best={score,units,assignment:new Map(assignment),deadlines:new Map(deadlines)};
          return;
        }
        const available=all.filter(key=>!assignment.has(key)&&(catalog.get(key).prerequisites||[]).map(code).every(k=>completed(k)||assignment.has(k)||currentTerm.has(k)));
        if(!available.length){fail("Prerequisite sequencing cannot be resolved.");return}
        available.sort((a,b)=>Number(locked.has(b))-Number(locked.has(a))||(deadlines.get(a)??terms.at(-1))-(deadlines.get(b)??terms.at(-1)));
        const key=available[0],c=catalog.get(key);
        for(const term of terms){if(limited)break;if(!possible(key,term))continue;assignment.set(key,term);loads.set(term,loads.get(term)+c.units);schedule();loads.set(term,loads.get(term)-c.units);assignment.delete(key)}
      }
      schedule();
      if(!best)fail("No schedule satisfies the prerequisites, course availability, unit limit and transfer deadlines.");
    }
    function choose(index,selection,deadlines){
      if(++steps>maxSteps){limited=true;return}
      if(index===choices.length){evaluate(selection,deadlines);return}
      const item=choices[index];
      for(const group of item.opts){const next=new Set(selection),dates=new Map(deadlines);for(const key of group){next.add(key);dates.set(key,Math.min(dates.get(key)??item.deadline,item.deadline))}choose(index+1,next,dates);if(limited)break}
    }
    choose(0,new Set(),new Map());
    if(!best)return{status:limited?"search-limited":"infeasible",reason:limited?"Search limit reached before finding a feasible plan. Reduce the number of alternatives or extend the planning window.":firstReason||"No feasible schedule was found."};
    const plan=terms.map(t=>({term:termName(t),courses:[...best.assignment.entries()].filter(([,at])=>at===t).map(([key])=>({...catalog.get(key),key,support:programs.filter(p=>p.requirements.some(r=>r.alternatives.some(g=>g.map(code).includes(key)))).map(p=>p.id)}))})).filter(t=>t.courses.length);
    return{status:"feasible",optimal:!limited,plan,units:best.units,programCount:programs.length,requirements:requirements.length,semesters:plan.length,assumptions:plan.flatMap(t=>t.courses.filter(c=>!c.offeredTerms?.length).map(c=>c.code+" availability not verified"))};
  }
  root.PathwayIntelligence={verifyDataset,termNumber,termName,code,transferSummary,requirementResult,evaluateProgram,optimize,eligibleTerms,verifiedPassed};
})(globalThis);
