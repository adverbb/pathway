const fs=require("node:fs"),path=require("node:path");
const root=path.resolve(__dirname,".."),dist=path.join(root,"dist");
const files=["index.html","app.html","planner.js","planner-base.css","privacy.html","styles.css","search.js","academic.js","account.js","formats.js","favicon.svg","robots.txt","docs/dashboard.png","manifest.webmanifest","sw.js","pwa.js","icons/icon-192.png","icons/icon-512.png"];
fs.mkdirSync(dist,{recursive:true});
for(const file of files){const dest=path.join(dist,file);fs.mkdirSync(path.dirname(dest),{recursive:true});fs.copyFileSync(path.join(root,file),dest)}
const publicUrl=process.env.PATHWAY_PUBLIC_URL;
if(publicUrl){const url=new URL(publicUrl);if(url.protocol!=="https:")throw Error("PATHWAY_PUBLIC_URL must use HTTPS");const base=url.href.endsWith("/")?url.href:url.href+"/";const xml=s=>s.replace(/&/g,"&amp;").replace(/</g,"&lt;");
fs.writeFileSync(path.join(dist,"sitemap.xml"),'<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">'+["","privacy.html"].map(p=>"<url><loc>"+xml(new URL(p,base).href)+"</loc></url>").join("")+"</urlset>");
const html=fs.readFileSync(path.join(dist,"index.html"),"utf8").replace("</head>",'<link rel="canonical" href="'+xml(base)+'"><meta property="og:url" content="'+xml(base)+'"><meta property="og:image" content="'+xml(new URL("docs/dashboard.png",base).href)+'"></head>');
fs.writeFileSync(path.join(dist,"index.html"),html);fs.appendFileSync(path.join(dist,"robots.txt"),"\nSitemap: "+new URL("sitemap.xml",base).href+"\n")}
else console.log("Set PATHWAY_PUBLIC_URL to generate the production sitemap and canonical/social URLs.");
console.log("Built "+files.length+" static files ("+files.reduce((n,f)=>n+fs.statSync(path.join(dist,f)).size,0)+" bytes).");
