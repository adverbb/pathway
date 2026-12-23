const {test}=require("node:test");
const assert=require("node:assert/strict");
const vm=require("node:vm"),fs=require("node:fs"),path=require("node:path");
const ctx=vm.createContext({setTimeout,clearTimeout});
for(const file of ["search.js","catalog-data.js","academic-directory.js","assist.js"])vm.runInContext(fs.readFileSync(path.resolve(__dirname,"..",file),"utf8"),ctx);
const S=ctx.PathwaySearch,D=ctx.PathwayDirectory,A=ctx.PathwayAssist;
test("official directory supports alternate names, acronyms and typos",()=>{
 const first=q=>S.rank(D.universities,q)[0].title;
 assert.equal(first("UCSD"),"University of California, San Diego");assert.equal(first("Standford"),"Stanford University");
 assert.ok(S.rank(D.universities,"Cal Poly").filter(x=>x.fields.some(f=>f.includes("Cal Poly"))).length>=3);
 assert.equal(S.rank(D.colleges,"COC")[0].title,D.coc);
});
test("catalog context includes current COC courses and excludes other colleges",()=>{
 const rows=D.courseContext("COC","2026-2027").map(c=>({...c,fields:c.aliases}));
 assert.ok(rows.length>1000);
 assert.equal(S.rank(rows,"MATH 212")[0].title,"Calculus II");
 assert.equal(S.rank(rows,"MATH 212")[0].units,5);
 assert.ok(["Calculus I","Calculus II","Calculus III"].every(t=>S.rank(rows,"calc").some(x=>x.title===t)));
 assert.equal(S.rank(rows,"MATH 140")[0].code,"STAT C1000");
 assert.equal(D.courseContext("Pasadena City College","2026-2027").length,0);
 assert.ok(D.courseContext(D.coc,"2027-2028")[0].yearMismatch);
});
test("context priority resolves otherwise tied names; search remains bounded",()=>{
 const exact={title:"Calculus",contextPriority:0},partial={title:"Calculus II",contextPriority:100};
 assert.equal(S.rank([partial,exact],"Calculus")[0],exact);
 const high={title:"Calculus",contextPriority:50};assert.equal(S.rank([exact,high],"Calculus")[0],high);
 assert.equal(S.rank(D.courses,"math").length,8);assert.equal(S.rank(D.courses,"").length,0);
});
test("approved ASSIST extracts filter COC, date and units; UC credit limits require review",()=>{
 const inst="123456~000000~999999~COC~College of the Canyons~S~C";
 const uc="123456~MATH~212~202610~202707~Calculus II~5~5~S~N~M\n123456~MATH~213~202610~202707~Calculus III~5~5~S~Y~M";
 const csu="123456~MATH~212~202610~202707~Calculus II~5~5~S\n999999~MATH~212~202610~202707~Other college~5~5~S";
 const rows=[...A.importExtract(inst,uc,"UC"),...A.importExtract(inst,csu,"CSU")];
 const courses=[{id:"1",code:"MATH 212",units:5,term:"Spring 2027"},{id:"2",code:"MATH 213",units:5,term:"Fall 2026"},{id:"3",code:"MATH 212",units:5,term:"Fall 2027"},{id:"4",code:"MATH 212",units:4,term:"Fall 2026"},{id:"5",code:"MATH 212",units:5,term:"Fall 2026",institution:"Other college"}];
 const result=A.reviewCourses(courses,rows,D.coc);
 assert.equal(result.changes.length,2);assert.ok(result.changes.every(x=>x.id==="1"));assert.equal(result.limited.length,1);
 assert.throws(()=>A.importExtract(inst,"123456~MATH~212","UC"));
});

test("canonical catalog, program and campus IDs are unique",()=>{for(const list of [D.courses,D.colleges,D.majors,D.programs,D.universities]){const ids=list.map(x=>x.catalogId||x.id);assert.equal(new Set(ids).size,ids.length)}});
