/* Calculations use student-entered records and institution-confirmed exclusions. */
(function(root){
  "use strict";
  const gradePoints={"A+":4,A:4,"A-":3.7,"B+":3.3,B:3,"B-":2.7,"C+":2.3,C:2,"C-":1.7,"D+":1.3,D:1,"D-":0.7,F:0};
  const validPoints=value=>typeof value==="number"&&Number.isFinite(value)&&value>=0;
  const units=courses=>courses.reduce((sum,c)=>sum+c.units,0);
  const gradeIncluded=c=>c.status==="Completed"&&!c.excludeGpa&&Object.hasOwn(gradePoints,c.grade);
  const earned=c=>c.status==="Completed"&&!c.excludeCredit&&(c.grade==="P"||(Object.hasOwn(gradePoints,c.grade)&&gradePoints[c.grade]>0));
  function credits(courses){return courses.filter(earned).reduce((sum,c)=>sum+(Number.isFinite(c.earnedUnits)&&c.earnedUnits>=0&&c.earnedUnits<=c.units?c.earnedUnits:c.units),0)}
  function gpa(courses){const eligible=courses.filter(gradeIncluded),count=units(eligible);return count?eligible.reduce((sum,c)=>sum+c.units*gradePoints[c.grade],0)/count:null}
  function transferCourses(courses,system){if(system==="Other")return [];return courses.filter(c=>typeof c["transfer"+system]==="boolean"?c["transfer"+system]:c.transfer)}
  function forecast(courses,assumed=3.5){const completed=courses.filter(gradeIncluded),future=courses.filter(c=>["In progress","Planned"].includes(c.status)&&!c.excludeGpa);const count=units(completed)+units(future);return count?(completed.reduce((sum,c)=>sum+c.units*gradePoints[c.grade],0)+units(future)*assumed)/count:null}
  function targetGpa(courses,target){const completed=courses.filter(gradeIncluded),future=courses.filter(c=>["In progress","Planned"].includes(c.status)&&!c.excludeGpa);const futureUnits=units(future);return futureUnits?(target*(units(completed)+futureUnits)-completed.reduce((sum,c)=>sum+c.units*gradePoints[c.grade],0))/futureUnits:null}
  function parseWeights(text){if(!String(text||"").trim())return {};const weights=Object.create(null);for(const entry of String(text).split(",")){const parts=entry.split(":");if(parts.length!==2)throw Error("Enter categories as Homework:40, Exams:60.");const name=parts[0].trim().toLowerCase(),weight=Number(parts[1].trim());if(!name||!Number.isFinite(weight)||weight<=0||name in weights)throw Error("Each category needs a unique name and positive weight.");weights[name]=weight}if(Math.abs(Object.values(weights).reduce((a,b)=>a+b,0)-100)>0.001)throw Error("Category weights must total 100%.");return weights}
  function summarize(assignments){return assignments.reduce((s,a)=>{if(!validPoints(a.possible))return s;if(validPoints(a.earned)){s.earned+=a.earned;s.graded+=a.possible}else{s.remaining+=a.possible}s.total+=a.possible;return s},{earned:0,graded:0,remaining:0,total:0})}
  function grade(course,assignments,target=90){const items=assignments.filter(a=>a.course===course.id&&!a.dropped);let weights;try{weights=parseWeights(course.weights)}catch{return{current:null,needed:null,remaining:0,error:"Invalid category weights"}}
    const weighted=Object.keys(weights).length>0,all=summarize(items);
    if(!weighted){const current=all.graded>0?all.earned/all.graded*100:null,needed=all.remaining>0?(target*all.total/100-all.earned)/all.remaining*100:null;return{current,needed,remaining:all.remaining,error:null}}
    let currentPoints=0,currentWeight=0,fixed=0,variable=0,missing=false;
    for(const [name,weight] of Object.entries(weights)){const group=summarize(items.filter(a=>String(a.category||"").trim().toLowerCase()===name));if(group.graded>0){currentPoints+=weight*group.earned/group.graded;currentWeight+=weight}if(group.total>0){fixed+=weight*group.earned/group.total;variable+=weight*group.remaining/group.total}else missing=true}
    if(items.some(a=>validPoints(a.possible)&&!Object.hasOwn(weights,String(a.category||"").trim().toLowerCase())))return{current:null,needed:null,remaining:all.remaining,error:"Some graded assignments have no matching category."};
    return{current:currentWeight?currentPoints/currentWeight*100:null,needed:!missing&&variable>0?(target-fixed)/variable*100:null,remaining:all.remaining,error:missing?"Add planned points for every category to estimate a final grade.":null};
  }
  root.PathwayAcademic={gradePoints,validPoints,units,gradeIncluded,earned,credits,gpa,transferCourses,forecast,targetGpa,parseWeights,grade};
})(globalThis);
