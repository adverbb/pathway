/* Transcript parsing is intentionally conservative; every extracted row requires review. */
(function(root){
  "use strict";
  const GRADES=new Set(["A+","A","A-","B+","B","B-","C+","C","C-","D+","D","D-","F","FW","P","NP","W","EW","MW","I","IP","IN PROGRESS","CR","NC"]);
  const NUMBER=/^\d{1,3}(?:\.\d+)?$/;
  const CODE=/^\s*([A-Z][A-Z.&]{1,9})\s*[- ]?\s*([A-Z]?\d{1,4}[A-Z]{0,3})\s+(.+)$/i;
  function termFrom(line){
    let match=line.match(/\b(Fall|Spring|Summer|Winter)\s+(20\d{2}|19\d{2})\b/i);
    if(match)return match[1][0].toUpperCase()+match[1].slice(1).toLowerCase()+" "+match[2];
    match=line.match(/\b(20\d{2}|19\d{2})\s*[- ]?\s*(FA|SP|SU|WI|Fall|Spring|Summer|Winter)\b/i);
    if(!match)return "";
    const token=match[2].toUpperCase(),season={FA:"Fall",SP:"Spring",SU:"Summer",WI:"Winter",FALL:"Fall",SPRING:"Spring",SUMMER:"Summer",WINTER:"Winter"}[token];
    return season+" "+match[1];
  }
  function parseTranscript(text){
    if(typeof text!=="string"||!text.trim())return{institution:"",rows:[],warnings:["No readable text was found. Use a text-based transcript or enter courses manually."]};
    const institution=/college\s+of\s+the\s+canyons/i.test(text)?"College of the Canyons":"";
    const warnings=[],rows=[];let term="";
    for(const original of text.split(/\r?\n/)){
      const line=original.trim().replace(/\s+/g," ");
      if(!line)continue;
      const foundTerm=termFrom(line);
      if(foundTerm&&!CODE.test(line)){term=foundTerm;continue}
      const match=line.match(CODE);
      if(!match)continue;
      if(/^(PAGE|TOTAL|TERM|GPA|UNITS|STUDENT|DATE|COURSE|DEGREE)$/i.test(match[1]))continue;
      const code=match[1].toUpperCase()+" "+match[2].toUpperCase(),rest=match[3];
      const tokens=rest.split(" "),marks=[];
      const gradeIndex=tokens.findLastIndex((token,i)=>i>0&&GRADES.has(token.toUpperCase())&&tokens.slice(Math.max(0,i-3),i+4).some(x=>NUMBER.test(x)));
      const gradeToken=gradeIndex<0?"":tokens[gradeIndex].toUpperCase();
      const numericIndices=tokens.map((token,i)=>NUMBER.test(token)?i:-1).filter(i=>i>=0);
      const nearGrade=gradeIndex>=0?numericIndices.filter(i=>i>=gradeIndex-4&&i<=gradeIndex+4):numericIndices.slice(-3);
      const firstNumeric=nearGrade.find(i=>i>0);
      const titleEnd=Math.min(gradeIndex<0?tokens.length:gradeIndex,firstNumeric??tokens.length);
      const title=tokens.slice(0,titleEnd).join(" ").trim();
      if(!title)marks.push("Course title is uncertain");
      if(!term)marks.push("Academic term is uncertain");
      const values=nearGrade.map(i=>Number(tokens[i]));
      let units=values[0]??null,earnedUnits=values.length>1?values[1]:null;
      if(units===null||units<=0||units>30){units=null;marks.push("Check attempted units")}
      if(earnedUnits!==null&&(units===null||earnedUnits<0||earnedUnits>units)){earnedUnits=null;marks.push("Check earned units")}
      if(values.length>2)marks.push("Confirm attempted and earned unit columns");
      if(!gradeToken)marks.push("Grade or status is uncertain");
      let grade=gradeToken,status="Completed";
      if(["W","EW","MW"].includes(grade)){status="Withdrawn";grade="W";if(gradeToken!=="W")marks.push("Original grade: "+gradeToken)}
      else if(["I","IP","IN PROGRESS",""].includes(grade)){status="In progress";grade="";if(gradeToken==="I")marks.push("Incomplete grade — review status")}
      else if(grade==="FW"){grade="F";marks.push("Original grade: FW")}
      else if(grade==="CR"){grade="P";marks.push("Original grade: CR")}
      else if(grade==="NC"){grade="NP";marks.push("Original grade: NC")}
      const notation=/academic renewal|\bAR\b|\bRPT\b|repeated|\brepeat\b|\bCE\b|\bR\b/i.test(rest);
      if(notation)marks.push("Repeat or academic renewal notation — confirm GPA/credit treatment");
      if(grade==="P"||grade==="NP"||status==="Withdrawn")marks.push("Confirm transcript grading notation");
      rows.push({code,title,term:foundTerm||term,units,earnedUnits,grade,status,transferUC:null,transferCSU:null,excludeGpa:false,excludeCredit:false,review:marks});
    }
    if(!rows.length)warnings.push("No recognizable course rows were found. Review the extracted text or enter courses manually.");
    if(!institution)warnings.push("Institution was not identified; enter it during review.");
    if(rows.length)warnings.push("Transferability and repeat/renewal exclusions require verification. No articulation or grade exclusion has been inferred.");
    return{institution,rows,warnings};
  }
  function textLines(items){
    const lines=[];
    for(const item of items){if(typeof item.str!=="string"||!item.str.trim())continue;const x=item.transform?.[4]||0,y=item.transform?.[5]||0;let line=lines.find(row=>Math.abs(row.y-y)<2.5);if(!line){line={y,items:[]};lines.push(line)}line.items.push({x,text:item.str})}
    return lines.sort((a,b)=>b.y-a.y).map(line=>line.items.sort((a,b)=>a.x-b.x).map(item=>item.text).join(" ")).join("\n");
  }
  async function extractPdf(file){
    if(!file||file.size<=0||file.size>20_000_000||!file.name.toLowerCase().endsWith(".pdf"))throw Error("Choose a PDF file up to 20 MB.");
    const data=new Uint8Array(await file.arrayBuffer());
    if(new TextDecoder().decode(data.subarray(0,5))!=="%PDF-")throw Error("The selected file is not a valid PDF.");
    const pdfjs=await import("./vendor/pdfjs/pdf.min.mjs");
    pdfjs.GlobalWorkerOptions.workerSrc=new URL("./vendor/pdfjs/pdf.worker.min.mjs",location.href).href;
    const task=pdfjs.getDocument({data,isEvalSupported:false,disableFontFace:true,stopAtErrors:true,useWasm:false,disableAutoFetch:true});
    try{
      const pdf=await task.promise;
      if(pdf.numPages>80)throw Error("Transcript PDFs are limited to 80 pages.");
      const pages=[];
      for(let page=1;page<=pdf.numPages;page++){const documentPage=await pdf.getPage(page),content=await documentPage.getTextContent();pages.push(textLines(content.items));documentPage.cleanup()}
      const text=pages.join("\n");
      return parseTranscript(text);
    }finally{await task.destroy()}
  }
  root.PathwayTranscript={parseTranscript,textLines,extractPdf};
})(globalThis);
