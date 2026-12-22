/* Portable academic data formats. No third-party parsers or services. */
(function(root){
  "use strict";
  function parseCSV(text){
    const rows=[];let row=[],cell="",quoted=false,afterQuote=false;
    for(let i=0;i<text.length;i++){
      const c=text[i];
      if(quoted){if(c==='"'){if(text[i+1]==='"'){cell+='"';i++}else{quoted=false;afterQuote=true}}else cell+=c;continue}
      if(afterQuote&&c!==","&&c!=="\n"&&c!=="\r")throw Error("Unexpected text after quoted CSV field.");
      if(c==='"'){if(cell)throw Error("Unexpected quote inside CSV field.");quoted=true;continue}
      if(c===","){row.push(cell);cell="";afterQuote=false;continue}
      if(c==="\r"||c==="\n"){if(c==="\r"&&text[i+1]==="\n")i++;row.push(cell);if(row.some(x=>x.trim()))rows.push(row);row=[];cell="";afterQuote=false;continue}
      cell+=c;
    }
    if(quoted)throw Error("Unclosed quoted CSV field.");
    row.push(cell);if(row.some(x=>x.trim()))rows.push(row);
    if(!rows.length)return [];
    const header=rows.shift().map(x=>x.replace(/^\uFEFF/,"").trim().toLowerCase());
    if(new Set(header).size!==header.length)throw Error("CSV has duplicate column names.");
    if(!["code","title","units"].every(x=>header.includes(x)))throw Error("CSV requires code, title, and units columns.");
    return rows.map((record,i)=>{if(record.length!==header.length)throw Error("CSV row "+(i+2)+" has the wrong number of columns.");return Object.fromEntries(header.map((key,j)=>[key,record[j].trim()]))});
  }
  function csvCell(value){const raw=String(value??"");const safe=/^[=+\-@\t\r]/.test(raw)?"'"+raw:raw;return '"'+safe.replace(/"/g,'""')+'"'}
  function coursesCSV(courses){const columns=["code","title","units","term","status","grade","transfer","department","professor","notes","prerequisites"];return columns.join(",")+"\r\n"+courses.map(c=>columns.map(key=>csvCell(c[key])).join(",")).join("\r\n")+"\r\n"}
  function isoDay(value){if(!/^\d{4}-\d{2}-\d{2}$/.test(value||""))return null;const date=new Date(value+"T00:00:00Z");if(!Number.isFinite(date.getTime())||date.toISOString().slice(0,10)!==value)return null;return value.replace(/-/g,"")}
  const icalEscape=value=>String(value??"").replace(/\\/g,"\\\\").replace(/\r?\n/g,"\\n").replace(/;/g,"\\;").replace(/,/g,"\\,");
  function calendarICS(items,now=new Date()){
    const stamp=now.toISOString().replace(/[-:]/g,"").replace(/\.\d{3}Z$/,"Z"),lines=["BEGIN:VCALENDAR","VERSION:2.0","PRODID:-//Pathway//Academic deadlines//EN","CALSCALE:GREGORIAN"];
    for(const item of items){const day=isoDay(item.due);if(!day)continue;lines.push("BEGIN:VEVENT","UID:"+String(item.id).replace(/[^a-zA-Z0-9_-]/g,"")+"@pathway.local","DTSTAMP:"+stamp,"DTSTART;VALUE=DATE:"+day,"SUMMARY:"+icalEscape(item.title),"DESCRIPTION:"+icalEscape(item.description||"Pathway academic deadline"),"END:VEVENT")}
    return lines.join("\r\n")+"\r\nEND:VCALENDAR\r\n";
  }
  function prerequisiteStatus(code,courses){const key=String(code).toUpperCase().replace(/[^A-Z0-9]/g,""),matches=courses.filter(c=>String(c.code).toUpperCase().replace(/[^A-Z0-9]/g,"")===key);if(matches.some(c=>c.status==="Completed"&&(c.grade==="P"||["A+","A","A-","B+","B","B-","C+","C","C-"].includes(c.grade))))return "Completed";if(matches.some(c=>c.status==="In progress"))return "In progress";if(matches.some(c=>c.status==="Planned"))return "Planned";return "Missing"}
  root.PathwayFormats={parseCSV,coursesCSV,calendarICS,prerequisiteStatus};
})(globalThis);
