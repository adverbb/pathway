const {test}=require("node:test");
const assert=require("node:assert/strict");
const fs=require("node:fs"),path=require("node:path"),vm=require("node:vm");
const root=path.resolve(__dirname,".."),src=f=>fs.readFileSync(path.join(root,f),"utf8");
const ctx=vm.createContext({URL,Date,TextDecoder});
for(const file of ["transcript.js","academic.js","intelligence.js"])vm.runInContext(src(file),ctx);
const T=ctx.PathwayTranscript,I=ctx.PathwayIntelligence,A=ctx.PathwayAcademic;
test("recognizes COC style transcript rows, attempted/earned units, grades and terms",()=>{
 const parsed=T.parseTranscript("College of the Canyons\nFall 2026\nMATH-211 CALCULUS I 4.00 4.00 A 16.00\nENGL 101 COMPOSITION B 3.00 3.00 9.00\nPSYC-101 GENERAL PSYCHOLOGY 3.00 0.00 W 0.00\nSpring 2027\nCS 101 PROGRAMMING 3.00 IP");
 assert.equal(parsed.institution,"College of the Canyons");assert.equal(parsed.rows.length,4);assert.equal(parsed.rows[0].code,"MATH 211");assert.equal(parsed.rows[0].title,"CALCULUS I");assert.equal(parsed.rows[0].grade,"A");assert.equal(parsed.rows[0].units,4);assert.equal(parsed.rows[1].term,"Fall 2026");assert.equal(parsed.rows[2].status,"Withdrawn");assert.equal(parsed.rows[3].status,"In progress");assert.equal(parsed.rows[3].transferUC,null);
});
test("flags renewal and uncertain units, does not infer transferability or exclusions",()=>{const row=T.parseTranscript("2025 Fall\nMATH 101 CALCULUS 3.00 0.00 F R").rows[0];assert.ok(row.review.some(x=>x.includes("renewal")));assert.equal(row.excludeGpa,false);assert.equal(row.transferCSU,null);assert.equal(T.parseTranscript("").rows.length,0)});
test("groups PDF text positions into ordered lines",()=>{const lines=T.textLines([{str:"B",transform:[0,0,0,0,50,100]},{str:"A",transform:[0,0,0,0,1,100]},{str:"C",transform:[0,0,0,0,1,80]}]);assert.equal(lines,"A B\nC")});
test("credits honor transcript earned units and grade exclusions",()=>{assert.equal(A.credits([{units:4,earnedUnits:3,status:"Completed",grade:"A"},{units:3,status:"Withdrawn",grade:"W"},{units:3,status:"Completed",grade:"P",excludeCredit:true}]),3)});
const base={sourceUrl:"https://example.test/fictional-catalog",verifiedOn:"2026-12-22"};
const course=(code,units=3,prerequisites=[],extra={})=>({code,title:"Synthetic course "+code,units,prerequisites,corequisites:[],prerequisitesVerified:true,transferUC:true,transferCSU:true,...base,...extra});
const requirement=(id,alternatives,extra={})=>({id,title:"Fictional requirement "+id,type:"major",academicYear:"2027-2028",verified:true,alternatives,minimumGrade:"C",...base,...extra});
const program=(id,requirements,extra={})=>({id,university:"Example campus "+id,major:"Fictional major",system:"UC",academicYear:"2027-2028",verified:true,completeData:true,minUnits:0,minGpa:2.4,requirements,...base,...extra});
const data={version:1,institution:"Fictional Community College",courses:[course("MATH 1",3),course("MATH 2",4,["MATH 1"]),course("CS 1",3,["MATH 1"]),course("ALT 1",5)],programs:[program("p1",[requirement("r1",[["MATH 2"],["ALT 1"]])]),program("p2",[requirement("r2",[["CS 1"]])])]};
test("reviewed datasets require sources, verified prerequisites and matching academic years",()=>{assert.equal(I.verifyDataset(data).programs.length,2);assert.throws(()=>I.verifyDataset({...data,courses:[{...data.courses[0],sourceUrl:"javascript:bad"}]}));const changed={...data,programs:[{...data.programs[0],requirements:[{...data.programs[0].requirements[0],academicYear:"2025-2026"}]}]};assert.throws(()=>I.verifyDataset(changed),/different academic year/)});
test("verified requirement matches exact codes, alternatives and minimum grade",()=>{const req=requirement("r",[["MATH 1","MATH 2"],["ALT 1"]]);assert.equal(I.requirementResult(req,[{code:"ALT 1",status:"Completed",grade:"B"}]).status,"Completed");assert.equal(I.requirementResult(req,[{code:"ALT 1",status:"Completed",grade:"D"}]).status,"Missing");assert.equal(I.requirementResult(req,[{code:"ALT 1",status:"Planned",grade:""}]).status,"Planned");assert.equal(I.requirementResult({...req,verified:false},[]).status,"Unverified")});
test("transfer GPA uses explicit classifications only",()=>{const s=I.transferSummary([{code:"MATH 1",status:"Completed",grade:"A",units:3,transferUC:true},{code:"X",status:"Completed",grade:"F",units:3,transfer:true}],"UC");assert.equal(s.gpa,4);assert.equal(s.unknown,1);assert.equal(s.earned,3)});
test("multi-target search shares prerequisites and schedules them before dependent courses",()=>{const r=I.optimize({dataset:data,programIds:["p1","p2"],history:[],startTerm:"Fall 2027",endTerm:"Spring 2028",maxUnits:9,summer:false,winter:false});assert.equal(r.status,"feasible");assert.equal(r.units,10);assert.equal(r.plan[0].term,"Fall 2027");assert.ok(r.plan[0].courses.some(c=>c.code==="MATH 1"));assert.ok(r.plan[1].courses.some(c=>c.code==="MATH 2"));assert.equal(r.programCount,2)});
test("impossible deadline, unverified data and hard coursework conflicts never yield a plan",()=>{const p={dataset:data,programIds:["p1","p2"],history:[],startTerm:"Fall 2027",endTerm:"Fall 2027",maxUnits:3,summer:false,winter:false};assert.equal(I.optimize(p).status,"infeasible");assert.equal(I.optimize({...p,dataset:{...data,programs:[{...data.programs[0],verified:false}]},programIds:["p1"]}).status,"unverified");assert.equal(I.optimize({...p,history:[{code:"MATH 1",status:"Planned",term:"Spring 2028",units:3,locked:true}]}).status,"infeasible")});
test("unit requirement shortage is explained instead of fabricating courses",()=>{const d={...data,programs:[{...data.programs[0],minUnits:60}]};const r=I.optimize({dataset:d,programIds:["p1"],history:[],startTerm:"Fall 2027",endTerm:"Spring 2028",maxUnits:15});assert.equal(r.status,"infeasible");assert.match(r.reason,/transferable units|schedule/)});

test("bulk transcript edits preserve completed grades and leave missing grades for review",()=>{const patch=(row,field,value)=>JSON.parse(JSON.stringify(T.bulkPatch(row,field,value)));assert.deepEqual(patch({grade:"A",earned:"5"},"status","Completed"),{status:"Completed"});assert.deepEqual(patch({grade:"W",earned:"0"},"status","Completed"),{status:"Completed",grade:"",earned:""});assert.deepEqual(patch({grade:"",earned:""},"status","Completed"),{status:"Completed"});assert.deepEqual(patch({grade:"A",earned:"5"},"status","Planned"),{status:"Planned",grade:"",earned:""});assert.deepEqual(patch({grade:"A",earned:"5"},"status","Withdrawn"),{status:"Withdrawn",grade:"W",earned:"0"})});
test("bulk transfer edits do not alter grades or other system classifications",()=>{const patch=(field,value)=>JSON.parse(JSON.stringify(T.bulkPatch({grade:"B",earned:"3"},field,value)));assert.deepEqual(patch("uc","yes"),{uc:"yes"});assert.deepEqual(patch("csu","no"),{csu:"no"});assert.deepEqual(patch("uc","unknown"),{uc:"unknown"});assert.deepEqual(patch("term"," Fall 2026 "),{term:"Fall 2026"});assert.deepEqual(patch("grade","A"),{grade:"A",status:"Completed",earned:""});assert.deepEqual(patch("invalid","yes"),{})});

test("one-click completion and UC transfer preset preserves existing letter grades",()=>{const patch=JSON.parse(JSON.stringify(T.bulkPatch({grade:"B",earned:"3"},"completedUc","yes")));assert.deepEqual(patch,{status:"Completed",uc:"yes"});assert.deepEqual(JSON.parse(JSON.stringify(T.bulkPatch({grade:"W",earned:"0"},"completedUc","yes"))),{status:"Completed",grade:"",earned:"",uc:"yes"})});

test("program deadlines apply to completed credits and requirement alternatives",()=>{
 const p=program("deadline",[requirement("r",[["MATH 1"]],{deadlineTerm:"Fall 2028"})],{deadlineTerm:"Spring 2028",minUnits:3});
 const course={code:"MATH 1",status:"Completed",grade:"A",units:3,transferUC:true,term:"Fall 2028"};
 const late=I.evaluateProgram(p,[course]);assert.equal(late.results[0].status,"Missing");assert.equal(late.summary.earned,0);
 const noTerm=I.evaluateProgram(p,[{...course,term:""}]);assert.equal(noTerm.summary.undated,1);assert.equal(noTerm.status,"Eligibility Cannot Yet Be Verified");
 const timely=I.evaluateProgram(p,[{...course,term:"Spring 2028"}]);assert.equal(timely.status,"Requirements Currently Met");
});
test("pass equivalence is capped at a C and planned alternatives display the actual course",()=>{
 const req=requirement("r",[["MATH 1"],["ALT 1"]]);
 const history=[{code:"MATH 1",status:"Completed",grade:"P",passEquivalent:true},{code:"ALT 1",status:"Planned"}];
 assert.equal(I.requirementResult(req,history).status,"Completed");
 const higher=I.requirementResult({...req,minimumGrade:"B"},history);
 assert.equal(higher.status,"Planned");assert.deepEqual(Array.from(higher.remaining),["ALT1"]);
});
test("unresolved repeated coursework blocks a positive eligibility status",()=>{
 const p=program("repeat",[requirement("r",[["MATH 1"]])],{minUnits:6});
 const c={code:"MATH 1",status:"Completed",grade:"A",units:3,transferUC:true};
 const result=I.evaluateProgram(p,[c,{...c,term:"Fall 2027"}]);
 assert.equal(result.summary.repeats,1);assert.equal(result.status,"Eligibility Cannot Yet Be Verified");
});
test("optimizer respects prerequisite dates and cannot re-use previously earned credit",()=>{
 const history=[{code:"MATH 1",status:"Completed",grade:"A",units:3,term:"Fall 2027",transferUC:true}];
 const p=program("repeat",[requirement("r",[["MATH 1","CS 1"]],{minimumGrade:"A+"})],{minUnits:7});
 const result=I.optimize({dataset:{...data,programs:[p]},programIds:["repeat"],history,startTerm:"Fall 2027",endTerm:"Spring 2028",maxUnits:12,summer:false,winter:false});
 assert.equal(result.status,"infeasible");
 const q=I.optimize({dataset:data,programIds:["p2"],history,startTerm:"Fall 2027",endTerm:"Spring 2028",maxUnits:12,summer:false,winter:false});
 assert.equal(q.status,"feasible");assert.equal(q.plan[0].term,"Spring 2028");
});
