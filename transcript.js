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
  let ocrLibrary;
  function loadOcr(){
    if(root.Tesseract)return Promise.resolve(root.Tesseract);
    if(!ocrLibrary)ocrLibrary=new Promise((resolve,reject)=>{
      const script=document.createElement("script");script.src="./vendor/ocr/tesseract.min.js";
      script.onload=()=>resolve(root.Tesseract);script.onerror=()=>{ocrLibrary=null;script.remove();reject(Error("OCR engine could not load."))};document.head.append(script);
    });
    return ocrLibrary;
  }
  async function makeOcrWorker(progress){
    const engine=await loadOcr(),base=new URL("./vendor/ocr/",location.href);
    let timer;const pending=engine.createWorker("eng",1,{workerPath:new URL("worker.min.js",base).href,corePath:base.href,langPath:base.href,workerBlobURL:false,cacheMethod:"none",logger:message=>{if(message.status==="recognizing text")progress?.("Reading scanned page ("+Math.round(message.progress*100)+"%)…");else progress?.("Preparing local OCR: "+message.status+"…")}});
    try{return await Promise.race([pending,new Promise((_,reject)=>{timer=setTimeout(()=>reject(Error("OCR initialization timed out. Try again or enter courses manually.")),45000)})])}catch(err){pending.then(worker=>worker.terminate()).catch(()=>{});throw err}finally{clearTimeout(timer)}
  }
  async function extractPdf(file,progress){
    if(!file||file.size<=0||file.size>20_000_000||!file.name.toLowerCase().endsWith(".pdf"))throw Error("Choose a PDF file up to 20 MB.");
    const data=new Uint8Array(await file.arrayBuffer());
    if(new TextDecoder().decode(data.subarray(0,5))!=="%PDF-")throw Error("The selected file is not a valid PDF.");
    const pdfjs=await import("./vendor/pdfjs/pdf.min.mjs");
    pdfjs.GlobalWorkerOptions.workerSrc=new URL("./vendor/pdfjs/pdf.worker.min.mjs",location.href).href;
    const task=pdfjs.getDocument({data,isEvalSupported:false,disableFontFace:true,stopAtErrors:true,useWasm:false,disableAutoFetch:true});
    let worker;
    try{
      const pdf=await task.promise;
      if(pdf.numPages>80)throw Error("Transcript PDFs are limited to 80 pages.");
      const pages=[],warnings=[];let scans=0;
      for(let page=1;page<=pdf.numPages;page++){
        const documentPage=await pdf.getPage(page),content=await documentPage.getTextContent();
        let text=textLines(content.items);
        if(text.replace(/\s/g,"").length<30){
          if(++scans>10){warnings.push("Only the first 10 scanned pages were processed; enter additional rows manually.");documentPage.cleanup();continue}
          progress?.("Preparing local OCR for page "+page+"…");
          try{
            if(!worker)worker=await makeOcrWorker(progress);
            const natural=documentPage.getViewport({scale:1}),scale=Math.min(2.5,2200/Math.max(natural.width,natural.height));
            const viewport=documentPage.getViewport({scale}),canvas=document.createElement("canvas");canvas.width=Math.ceil(viewport.width);canvas.height=Math.ceil(viewport.height);
            await documentPage.render({canvasContext:canvas.getContext("2d"),viewport}).promise;
            const recognized=await worker.recognize(canvas);canvas.width=canvas.height=0;text=recognized.data.text||text;
          }catch(error){warnings.push("Scanned page "+page+" could not be read: "+error.message)}
        }
        pages.push(text);documentPage.cleanup();
      }
      const parsed=parseTranscript(pages.join("\n"));
      if(scans)parsed.warnings.unshift("OCR was used on scanned pages. Check every course code, title, unit value, term and grade against the original.");
      parsed.warnings.push(...warnings);return parsed;
    }finally{if(worker)await worker.terminate();await task.destroy()}
  }
  function bulkPatch(row,field,value){
    if(field==="completedUc")return {...bulkPatch(row,"status","Completed"),uc:"yes"};
    if(field==="status"){
      if(value==="Completed")return {status:value,...(row.grade==="W"?{grade:"",earned:""}:{})};
      if(value==="Withdrawn")return {status:value,grade:"W",earned:"0"};
      if(["In progress","Planned"].includes(value))return {status:value,grade:"",earned:""};
    }
    if(["uc","csu"].includes(field)&&["yes","no","unknown"].includes(value))return {[field]:value};
    if(field==="grade"&&value&&GRADES.has(value)&&!["W","EW","MW","I","IP","IN PROGRESS","CR","NC","FW"].includes(value))return {status:"Completed",grade:value,...(row.grade!==value?{earned:""}:{})};
    if(field==="term"&&String(value).trim())return {term:String(value).trim()};
    return {};
  }
  root.PathwayTranscript={parseTranscript,textLines,extractPdf,bulkPatch};
})(globalThis);
