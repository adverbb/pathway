/* Public institutional and catalog facts. No campus-major articulation is inferred here. */
(function(root){
  "use strict";
  const data=root.PathwayCatalogData;
  const search=root.PathwaySearch;
  const coc="College of the Canyons",ucla="University of California, Los Angeles";
  const sources={
    colleges:"https://www.cccco.edu/students/find-a-college/college-alphabetical-listing/",
    uc:"https://admission.universityofcalifornia.edu/campuses-majors/",
    csu:"https://www.calstate.edu/attend/campuses",
    catalog:"https://www.canyons.edu/_documents/administration/academicaffairs/collegecatalog/2026-27-Catalog-v3-508.pdf",
    addendum:"https://www.canyons.edu/_documents/administration/academicaffairs/collegecatalog/2026-27-Catalog-Addendum-508.pdf",
    errata:"https://www.canyons.edu/_documents/administration/academicaffairs/collegecatalog/2026-27-Catalog-Errata-v2-508.pdf",
    numbering:"https://www.canyons.edu/studentservices/counseling/Common-Course-Numbering.php",
    programs:"https://www.canyons.edu/studentservices/outreach/welcomecenter/Academic-Programs-26_27.pdf",
    ucla:"https://registrar.ucla.edu/faculty-staff/courses-and-programs/major-and-minor-codes/undergraduate-majors-and-premajors",
    assist:"https://assist.org/",access:"https://resource.assist.org/data",cocTransfer:"https://www.canyons.edu/studentservices/counseling/transfer/Articulation.php"
  };
  const slug=s=>search.normalize(s).replace(/ /g,"-");
  const item=(title,id,subtitle,fields=[],extra={})=>({title,id,subtitle,fields,aliases:fields,...extra});
  const ucCampuses=[
    ["Berkeley","UC Berkeley|UCB|Cal"],["Davis","UC Davis|UCD"],["Irvine","UC Irvine|UCI"],["Los Angeles","UCLA|UC Los Angeles"],
    ["Merced","UC Merced|UCM"],["Riverside","UC Riverside|UCR"],["San Diego","UCSD|UC San Diego"],["Santa Barbara","UCSB|UC Santa Barbara"],["Santa Cruz","UCSC|UC Santa Cruz"]
  ];
  const csuCampuses=[
    ["California State University, Bakersfield","CSUB|Cal State Bakersfield"],["California State University Channel Islands","CSUCI|Cal State Channel Islands"],
    ["California State University, Chico","Chico State|CSU Chico"],["California State University, Dominguez Hills","CSUDH|Cal State Dominguez Hills"],
    ["California State University, East Bay","CSUEB|Cal State East Bay"],["California State University, Fresno","Fresno State|CSU Fresno"],
    ["California State University, Fullerton","CSUF|Cal State Fullerton"],["California Polytechnic State University, Humboldt","Cal Poly Humboldt|Humboldt State"],
    ["California State University, Long Beach","CSULB|Long Beach State"],["California State University, Los Angeles","CSULA|Cal State LA"],
    ["California State University, Monterey Bay","CSUMB|Cal State Monterey Bay"],["California State University, Northridge","CSUN|Cal State Northridge"],
    ["California State Polytechnic University, Pomona","Cal Poly Pomona|CPP"],["California State University, Sacramento","Sacramento State|CSUS"],
    ["California State University, San Bernardino","CSUSB|Cal State San Bernardino"],["San Diego State University","SDSU|San Diego State"],
    ["San Francisco State University","SFSU|San Francisco State"],["San José State University","SJSU|San Jose State"],
    ["California Polytechnic State University, San Luis Obispo","Cal Poly San Luis Obispo|Cal Poly SLO|Cal Poly"],
    ["California State University San Marcos","CSUSM|Cal State San Marcos"],["Sonoma State University","SSU|Sonoma State"],
    ["California State University, Stanislaus","Stanislaus State|Cal State Stanislaus"]
  ];
  const colleges=data.colleges.map(name=>item(name,"ccc:"+slug(name),"California community college",name===coc?["COC","Canyons","Santa Clarita"]:[],{type:"college",source:sources.colleges}));
  // Current directory entries have stable source-scoped IDs.
  const universities=[
    ...ucCampuses.map(([city,aliases])=>item("University of California, "+city,"uc:"+slug(city),"UC · "+city,aliases.split("|"),{type:"university",system:"UC",source:sources.uc})),
    ...csuCampuses.map(([name,aliases])=>item(name,"csu:"+slug(name),"CSU",aliases.split("|"),{type:"university",system:"CSU",source:sources.csu})),
    item("Stanford University","independent:stanford","Independent university",["Stanford","Stanford University"],{type:"university",system:"Other",source:"https://www.stanford.edu/"})
  ];
  const oldCodes={"ENGL C1000":["ENGL 101","English Composition"],"ENGL C1000H":["ENGL 101H"],"ENGL C1001":["ENGL 103"],"ENGL C1001H":["ENGL 103H"],"ENGL C1002":["ENGL 110"],"ENGL C1003":["ENGL 112"],"STAT C1000":["MATH 140","Introductory Statistics"],"STAT C1000H":["MATH 140H"],"STAT C1000E":["MATH 140X"],"COMM C1000":["COMS 105"],"COMM C1000H":["COMS 105H"],"PSYC C1000":["PSYCH 101"],"PSYC C1000H":["PSYCH 101H"],"POLS C1000":["POLISC 150"],"POLS C1000H":["POLISC 150H"],"ECON C2002":["ECON 201"],"ECON C2001":["ECON 202"],"HIST C1001":["HIST 111"],"HIST C1002":["HIST 112"],"ARTH C1100":["ART 110"],"ARTH C1200":["ART 111"]};
  const departments={MATH:"Mathematics",STAT:"Mathematics / Statistics",CMPSCI:"Computer Science",ENGL:"English",COMM:"Communication Studies",PSYC:"Psychology",POLS:"Political Science",ECON:"Economics",HIST:"History",BIOSCI:"Biological Sciences",CHEM:"Chemistry",PHYSIC:"Physics",SOCI:"Sociology",ART:"Art",ARTH:"Art History",BUS:"Business",ENGR:"Engineering",CAWT:"Computer Applications and Web Technologies"};
  const courses=data.courses.map(([code,title,units,page,doc])=>{
    const prefix=code.split(" ")[0];
    return {catalogId:"coc:2026-2027:"+slug(code),institution:coc,academicYear:"2026-2027",code,title,units,department:departments[prefix]||prefix,aliases:oldCodes[code]||[],sourceUrl:[sources.catalog,sources.addendum,sources.errata][doc]+"#page="+page};
  });
  const programs=[...new Map(data.cocPrograms.map(row=>[row[0],row])).values()].map(([title,award])=>item(title,"coc:program:"+slug(title),award+" · "+coc+" · 2026–27",[award,title==="Computer Science"?"comp sci":""],{type:"program",institution:coc,academicYear:"2026-2027",source:sources.programs}));
  const majors=data.uclaMajors.map(([title,code,department])=>item(title,"ucla:major:"+code+":"+slug(title),"UCLA · "+department,[department,title.replace(/ (BA|BS|BM|BFA)$/, ""),/^Computer Science (BS|BA)$/.test(title)?"comp sci":""],{type:"major",institution:ucla,major:title.replace(/ (BA|BS|BM|BFA)$/, ""),source:sources.ucla}));
  function matchInstitution(a,b){
    if(!a||!b)return false;
    const norm=search.normalize;
    const resolve=v=>[...colleges,...universities].find(i=>[i.title,...i.fields].some(f=>norm(f)===norm(v)))?.id||norm(v);
    return resolve(a)===resolve(b);
  }
  function courseContext(college,year){
    if(college&&!matchInstitution(college,coc))return [];
    // Catalog facts remain searchable; a different selected year is explicitly identified.
    return courses.map(c=>({...c,contextPriority:matchInstitution(college,coc)?25:0,yearMismatch:!!year&&search.normalize(year)!==search.normalize(c.academicYear)}));
  }
  function majorContext(university,college){
    return [...majors.map(x=>({...x,contextPriority:matchInstitution(university,ucla)?35:0})),...programs.map(x=>({...x,contextPriority:matchInstitution(college,coc)?20:0}))];
  }
  root.PathwayDirectory={sources,coc,ucla,colleges,universities,courses,programs,majors,departments,courseContext,majorContext,matchInstitution};
})(globalThis);
