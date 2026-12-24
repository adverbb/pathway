const {createHash}=require("node:crypto");
const {readFileSync}=require("node:fs");
const {resolve}=require("node:path");
const root=resolve(__dirname,"..");
const packages=JSON.parse(readFileSync(resolve(root,"vendor/manifest.json"),"utf8"));

async function check(){
  for(const {files} of packages){
    for(const [name,expected] of Object.entries(files)){
      const raw=readFileSync(resolve(root,name));
      const bytes=name.endsWith(".gz")?raw:raw.toString("utf8").replace(/\r\n/g,"\n");
      if(createHash("sha256").update(bytes).digest("hex")!==expected)throw Error("Vendored file differs from manifest: "+name);
    }
  }
  console.log("Verified integrity for "+packages.length+" vendored packages.");
  if(!process.argv.includes("--advisories"))return;
  const queries=packages.map(({name,version})=>({package:{name,ecosystem:"npm"},version}));
  const response=await fetch("https://api.osv.dev/v1/querybatch",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({queries}),signal:AbortSignal.timeout(15000)});
  if(!response.ok)throw Error("OSV returned HTTP "+response.status);
  const {results}=await response.json();
  if(!Array.isArray(results)||results.length!==packages.length)throw Error("Unexpected OSV response.");
  const matches=results.flatMap((result,index)=>(result.vulns||[]).map(v=>packages[index].name+" "+v.id));
  if(matches.length)throw Error("Known advisories require review: "+matches.join(", "));
  console.log("OSV returned no known advisories for the pinned npm package versions.");
}
check().catch(error=>{console.error(error.message);process.exitCode=1});
