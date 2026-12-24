const fs = require("node:fs");
const path = require("node:path");
const root = path.resolve(__dirname, "..");
const dist = path.join(root, "dist");
const publicSite = process.env.PATHWAY_PUBLIC_SITE === "1";
const files = [
  "index.html", "app.html", "planner.js", "planner-base.css", "privacy.html",
  "styles.css", "search.js", "academic.js", "account.js", "formats.js",
  "favicon.svg", "robots.txt", "docs/dashboard.png", "manifest.webmanifest",
  "sw.js", "pwa.js", "icons/icon-192.png", "icons/icon-512.png", "assist.js", "catalog-data.js", "academic-directory.js", "reference-data.js", "intelligence.js", "transcript.js", "intelligence-ui.js", "vendor/pdfjs/pdf.min.mjs", "vendor/pdfjs/pdf.worker.min.mjs", "vendor/pdfjs/LICENSE", ...fs.readdirSync(path.join(root,"vendor/ocr")).map(name=>"vendor/ocr/"+name)
];

fs.mkdirSync(dist, {recursive: true});
for (const file of files) {
  const destination = path.join(dist, file);
  fs.mkdirSync(path.dirname(destination), {recursive: true});
  fs.copyFileSync(path.join(root, file), destination);
}
const read = file => fs.readFileSync(path.join(dist, file), "utf8");
const write = (file, content) => fs.writeFileSync(path.join(dist, file), content);

if (publicSite) {
  const landing = read("index.html")
    .replaceAll('<a href="app.html?account=login">Sign in</a>', "")
    .replace('<a class="site-button secondary-site" href="app.html?account=register">Create account</a>', '<a class="site-button secondary-site" href="demo.html">Explore UCLA demo</a>')
    .replace('Start with local planning. Accounts are optional when enabled by your host.', 'Free to use. Your academic records stay in your browser.')
    .replace('When account hosting is enabled, you can sign in to sync records.', 'Export a backup to move your plan between devices.')
    .replace("Optional accounts use private, user-specific database records under your host's control.", "The public version does not collect your academic records on a server.")
    .replaceAll('href="app.html"', 'href="planner.html"');
  write("index.html", landing);
  const app = read("app.html").replace('<html lang="en">', '<html lang="en" data-local-only="true">')
    .replace('<script src="account.js?v=5"></script>', "")
    .replace('<button class="secondary" id="account-button">Sign in</button>', '<button class="secondary" id="account-button" hidden>Sign in</button>')
    .replace("Local or account storage.", "Your records stay on this device.");
  write("app.html", app.replace('<script src="planner.js?v=10"></script>','<script src="planner-public-v5.js"></script>'));
  write("planner.html", read("app.html"));
  write("planner-public-v5.js",read("planner.js"));
  write("privacy.html", read("privacy.html")
    .replace(/<h2>Optional accounts<\/h2><p>.*?<\/p>/s, '<h2>Public version</h2><p>This public version stores academic records in your browser. It has no account server.</p>')
    .replace(/For the optional account service, open Account, choose Delete account, and confirm with your password\..*?retention policies\. /s, "")
    .replaceAll('href="app.html"', 'href="planner.html"'));
  const manifest = JSON.parse(read("manifest.webmanifest"));
  manifest.start_url = "planner.html";
  write("manifest.webmanifest", JSON.stringify(manifest, null, 2));
  fs.rmSync(path.join(dist, "account.js"), {force: true});
  // Public hosting uses ordinary browser navigation. Retire the old hosted
  // service worker so it cannot intercept or fail to forward page requests.
  write("sw.js", 'self.addEventListener("install",event=>event.waitUntil(self.skipWaiting()));\nself.addEventListener("activate",event=>event.waitUntil((async()=>{for(const key of await caches.keys())if(key.startsWith("pathway-public-shell-"))await caches.delete(key);await self.registration.unregister();await self.clients.claim()})()));\n');
  write("pwa.js", 'if("serviceWorker" in navigator){navigator.serviceWorker.getRegistrations().then(registrations=>Promise.all(registrations.filter(reg=>reg.scope===new URL("./",location.href).href).map(reg=>reg.unregister()))).catch(()=>{});if("caches" in window)caches.keys().then(keys=>Promise.all(keys.filter(key=>key.startsWith("pathway-public-shell-")).map(key=>caches.delete(key)))).catch(()=>{})}\n');
}
write("demo.html", read("app.html").replace("<title>Planner | Pathway</title>", "<title>UCLA Demo | Pathway</title>").replace("<html ", '<html data-demo="true" '));
if(!publicSite){fs.rmSync(path.join(dist,"planner.html"),{force:true});for(const version of [2,3,4,5])fs.rmSync(path.join(dist,"planner-public-v"+version+".js"),{force:true})}
const publicUrl = process.env.PATHWAY_PUBLIC_URL;
if (publicUrl) {
  const url = new URL(publicUrl);
  if (url.protocol !== "https:") throw Error("PATHWAY_PUBLIC_URL must use HTTPS");
  const base = url.href.endsWith("/") ? url.href : url.href + "/";
  const xml = value => value.replace(/&/g, "&amp;").replace(/</g, "&lt;");
  write("sitemap.xml", '<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">' + ["", "privacy.html"].map(p => "<url><loc>" + xml(new URL(p, base).href) + "</loc></url>").join("") + "</urlset>");
  write("index.html", read("index.html").replace("</head>", '<link rel="canonical" href="' + xml(base) + '"><meta property="og:url" content="' + xml(base) + '"><meta property="og:image" content="' + xml(new URL("docs/dashboard.png", base).href) + '"></head>'));
  fs.appendFileSync(path.join(dist, "robots.txt"), "\nSitemap: " + new URL("sitemap.xml", base).href + "\n");
} else {
  fs.rmSync(path.join(dist, "sitemap.xml"), {force: true});
  console.log("Set PATHWAY_PUBLIC_URL to generate the production sitemap and canonical/social URLs.");
}
const outputFiles = fs.readdirSync(dist, {recursive: true}).filter(name => fs.statSync(path.join(dist, name)).isFile());
console.log("Built " + outputFiles.length + " static files (" + outputFiles.reduce((size, name) => size + fs.statSync(path.join(dist, name)).size, 0) + " bytes).");
