/* Parse licensed ASSIST standard extracts locally (V3 sections 2.1, files #1 and #2). */
(function(root){
  "use strict";
  const key=v=>String(v||"").toUpperCase().replace(/[^A-Z0-9]/g,"");
  function records(text){return String(text).replace(/^\uFEFF/,"").split(/\r?\n/).filter(s=>s.trim()).map(s=>s.split("~").map(v=>v.trim()))}
  function term(value){const m=/^(Winter|Spring|Summer|Fall)\s+(\d{4})$/i.exec(String(value||"").trim());return m?m[2]+({winter:"01",spring:"04",summer:"07",fall:"10"}[m[1].toLowerCase()]):null}
  const validTerm=v=>/^(?:000000|999999|\d{4}(?:01|04|07|10))$/.test(v);
  function institutionIds(text){return new Set(records(text).filter(r=>r.length===7&&/^\d{6}$/.test(r[0])&&r[6]==="C"&&key(r[4])==="COLLEGEOFTHECANYONS").map(r=>r[0]))}
  function importExtract(institutions,extract,system){
    if(!["UC","CSU"].includes(system))throw Error("Choose UC or CSU extract.");
    const ids=institutionIds(institutions);if(!ids.size)throw Error("College of the Canyons was not found in the ASSIST institution file.");
    const expected=system==="UC"?11:9,rows=[];
    for(const r of records(extract)){
      if(!ids.has(r[0]))continue;
      if(r.length!==expected||!validTerm(r[3])||!validTerm(r[4])||r[3]>r[4]||!r[1]||!r[2]||!r[5]||!r[6]||!r[7]||!Number.isFinite(Number(r[6]))||!Number.isFinite(Number(r[7]))||Number(r[6])<0||Number(r[7])<Number(r[6])||r[8]!=="S"||(system==="UC"&&!["Y","N"].includes(r[9])))throw Error("Invalid COC record in "+system+" extract. Use the original standard file.");
      rows.push({code:r[1]+" "+r[2],start:r[3],end:r[4],title:r[5],min:Number(r[6]),max:Number(r[7]),limited:system==="UC"&&r[9]==="Y",eligibility:system==="UC"?r[10]:"",system});
    }
    if(!rows.length)throw Error("No COC records found in the selected "+system+" extract.");
    return rows;
  }
  function match(course,rows){
    const date=term(course.term);
    if(!date||!Number.isFinite(course.units))return [];
    return rows.filter(r=>key(r.code)===key(course.code)&&r.start<=date&&date<=r.end&&r.min<=course.units&&course.units<=r.max);
  }
  function reviewCourses(courses,rows,profileCollege){
    const changes=[],limited=[];
    for(const c of courses){
      const college=c.institution||profileCollege;
      if(!["COLLEGEOFTHECANYONS","COC"].includes(key(college)))continue;
      for(const system of ["UC","CSU"]){
        const matches=match(c,rows.filter(r=>r.system===system));
        if(!matches.length)continue;
        if(matches.some(r=>r.limited)){limited.push({course:c.code,system});continue}
        if(c["transfer"+system]!==true)changes.push({id:c.id,code:c.code,system,term:c.term,prior:c["transfer"+system]});
      }
    }
    return{changes,limited};
  }
  root.PathwayAssist={importExtract,reviewCourses,match,term};
})(globalThis);
