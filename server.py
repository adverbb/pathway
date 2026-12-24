"""Pathway's optional same-origin account service (Python 3.11+, SQLite)."""
import hashlib, hmac, json, os, secrets, sqlite3, time
from http.cookies import SimpleCookie
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import parse_qs, urlsplit
from xml.sax.saxutils import escape
from threading import Lock
import logging, re
from contextlib import contextmanager
from managed_auth import AuthError, ManagedAuth, valid_email

ROOT = Path(__file__).resolve().parent
DB = Path(os.environ.get("PATHWAY_DB", ROOT / "data" / "pathway.sqlite3"))
ORIGIN = os.environ.get("PATHWAY_ORIGIN", "http://127.0.0.1:8025").rstrip("/")
SECURE = ORIGIN.startswith("https://")
COOKIE = "__Host-pathway" if SECURE else "pathway_session"
FLOW_COOKIE = "__Host-pathway-oauth" if SECURE else "pathway_oauth"
AUTH_URL = os.environ.get("PATHWAY_AUTH_URL","")
AUTH_KEY = os.environ.get("PATHWAY_AUTH_KEY","")
if bool(AUTH_URL)!=bool(AUTH_KEY):
    raise ValueError("Set both PATHWAY_AUTH_URL and PATHWAY_AUTH_KEY to enable managed accounts.")
if AUTH_URL and not SECURE and urlsplit(ORIGIN).hostname not in ("localhost","127.0.0.1","::1"):
    raise ValueError("Managed accounts require HTTPS outside local development.")
MANAGED_AUTH = ManagedAuth(AUTH_URL,AUTH_KEY) if AUTH_URL else None
MAX_BODY = 2 * 1024 * 1024
DAYS = 7 * 24 * 3600
ATTEMPTS = {}
LOCK = Lock()
ATTEMPT_LIMIT = 10
ATTEMPT_WINDOW = 300
MAX_ATTEMPT_KEYS = 4096
REQUEST_TIMEOUT = 10
API_ROUTES = frozenset(('/api/health', '/api/session', '/api/records', '/api/register', '/api/login', '/api/logout', '/api/delete-account', '/api/auth/google', '/api/auth/callback', '/api/auth/recovery', '/api/auth/recovery/verify'))
LOG = logging.getLogger('pathway.request')
FILES = {"": "index.html", "index.html": "index.html", "app.html": "app.html", "demo.html": "app.html",
         "account.js": "account.js", "formats.js":"formats.js", "planner.js":"planner.js", "planner-base.css":"planner-base.css", "assist.js":"assist.js", "catalog-data.js":"catalog-data.js", "academic-directory.js":"academic-directory.js", "reference-data.js":"reference-data.js", "intelligence.js":"intelligence.js", "transcript.js":"transcript.js", "intelligence-ui.js":"intelligence-ui.js", "vendor/pdfjs/pdf.min.mjs":"vendor/pdfjs/pdf.min.mjs", "vendor/pdfjs/pdf.worker.min.mjs":"vendor/pdfjs/pdf.worker.min.mjs", "vendor/pdfjs/LICENSE":"vendor/pdfjs/LICENSE",
"vendor/ocr/tesseract.min.js":"vendor/ocr/tesseract.min.js", "vendor/ocr/worker.min.js":"vendor/ocr/worker.min.js", "vendor/ocr/tesseract-core-lstm.wasm.js":"vendor/ocr/tesseract-core-lstm.wasm.js", "vendor/ocr/tesseract-core-simd-lstm.wasm.js":"vendor/ocr/tesseract-core-simd-lstm.wasm.js", "vendor/ocr/eng.traineddata.gz":"vendor/ocr/eng.traineddata.gz", "search.js": "search.js", "academic.js": "academic.js",
         "styles.css": "styles.css", "favicon.svg": "favicon.svg", "robots.txt": "robots.txt",
         "sitemap.xml": "sitemap.xml", "privacy.html": "privacy.html", "docs/dashboard.png": "docs/dashboard.png", "manifest.webmanifest": "manifest.webmanifest", "sw.js":"sw.js", "pwa.js":"pwa.js", "icons/icon-192.png":"icons/icon-192.png", "icons/icon-512.png":"icons/icon-512.png"}
MIME = {".html":"text/html; charset=utf-8",".js":"text/javascript; charset=utf-8",".mjs":"text/javascript; charset=utf-8",
        ".css":"text/css; charset=utf-8",".svg":"image/svg+xml",".png":"image/png",".txt":"text/plain; charset=utf-8",".xml":"application/xml",".webmanifest":"application/manifest+json"}

@contextmanager
def connect():
    db = sqlite3.connect(DB, timeout=10)
    db.execute("PRAGMA foreign_keys = ON")
    try:
        with db: yield db
    finally:
        db.close()

def initialize():
    DB.parent.mkdir(parents=True, exist_ok=True)
    with connect() as db:
        version=db.execute("PRAGMA user_version").fetchone()[0]
        if version not in (0,1):
            raise RuntimeError("Unsupported Pathway database version.")
        db.executescript("""
        CREATE TABLE IF NOT EXISTS users (id INTEGER PRIMARY KEY, email TEXT UNIQUE NOT NULL, salt TEXT NOT NULL, password TEXT NOT NULL);
        CREATE TABLE IF NOT EXISTS sessions (token TEXT PRIMARY KEY, user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE, expires INTEGER NOT NULL);
        CREATE TABLE IF NOT EXISTS records (user_id INTEGER PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE, revision INTEGER NOT NULL, payload TEXT NOT NULL);
        CREATE INDEX IF NOT EXISTS sessions_user_expiry ON sessions(user_id,expires);
        CREATE TABLE IF NOT EXISTS managed_identities (
            issuer TEXT NOT NULL,
            subject TEXT NOT NULL,
            user_id INTEGER UNIQUE NOT NULL REFERENCES users(id) ON DELETE CASCADE,
            email TEXT NOT NULL,
            PRIMARY KEY (issuer,subject)
        );
        PRAGMA user_version = 1;
        """)

def password_hash(password, salt):
    return hashlib.scrypt(password.encode(), salt=bytes.fromhex(salt), n=2**14, r=8, p=1).hex()

def token_hash(token):
    return hashlib.sha256(token.encode()).hexdigest()

def allow_attempt(key):
    now = time.monotonic()
    with LOCK:
        if len(ATTEMPTS)>=MAX_ATTEMPT_KEYS:
            for expired in [k for k,(start,_) in ATTEMPTS.items() if now-start>=ATTEMPT_WINDOW]:
                del ATTEMPTS[expired]
            if key not in ATTEMPTS and len(ATTEMPTS)>=MAX_ATTEMPT_KEYS:
                return False
        start,count=ATTEMPTS.get(key,(now,0))
        if now-start>=ATTEMPT_WINDOW:
            start,count=now,0
        if count>=ATTEMPT_LIMIT:
            return False
        ATTEMPTS[key]=(start,count+1)
        return True

def valid_record(payload):
    def finite(value, low, high):
        return type(value) in (float,int) and low <= value <= high
    def target(value):
        return isinstance(value,dict) and value.get("system") in ("UC","CSU","Other") and all(isinstance(value.get(k),str) for k in ("university","major")) and finite(value.get("units"),0.5,200) and finite(value.get("targetGpa"),0,4)
    if not isinstance(payload,dict) or type(payload.get("version")) is not int or payload["version"] != 1 or not target(payload.get("profile")):
        return False
    profile=payload["profile"]
    if not all(isinstance(profile.get(k),str) for k in ("name","college")):
        return False
    for field in ("courses","assignments","requirements","targets"):
        values=payload.get(field,[]) if field=="targets" else payload.get(field)
        if not isinstance(values,list) or len(values)>10000 or any(not isinstance(x,dict) or not isinstance(x.get("id"),str) or not x["id"] for x in values):
            return False
        if len({x["id"] for x in values}) != len(values):
            return False
    if not all(target(t) for t in payload.get("targets",[])):return False
    for c in payload["courses"]:
        if not all(isinstance(c.get(k),str) for k in ("code","title","term","area","grade")) or not c["code"].strip() or not c["title"].strip() or not finite(c.get("units"),0.5,30) or type(c.get("transfer")) is not bool or c.get("status") not in ("Completed","In progress","Planned","Withdrawn") or c["grade"] not in ("","A+","A","A-","B+","B","B-","C+","C","C-","D+","D","D-","F","P","NP","W"):return False
        if c["status"]=="Completed" and not c["grade"]:return False
        if c.get("earnedUnits") is not None and not finite(c["earnedUnits"],0,c["units"]):return False
        if any(c.get(field) is not None and type(c[field]) is not bool for field in ("transferUC","transferCSU","excludeGpa","excludeCredit","passEquivalent","locked")):return False
        if any(c.get(field) is not None and not isinstance(c[field],str) for field in ("institution","professor","department","weights")):return False
        if c.get("targetGrade") is not None and not finite(c["targetGrade"],0,100):return False
    course_ids={c["id"] for c in payload["courses"]}
    for a in payload["assignments"]:
        if not isinstance(a.get("course"),str) or a["course"] not in course_ids or not isinstance(a.get("title"),str) or not a["title"].strip() or not isinstance(a.get("due"),str) or type(a.get("done")) is not bool:return False
        if any(v is not None and not finite(v,0,100000) for v in (a.get("possible"),a.get("earned"))) or (a.get("earned") is not None and a.get("possible") is None):return False
    if not all(isinstance(r.get("title"),str) and r["title"].strip() and type(r.get("done")) is bool for r in payload["requirements"]):return False
    catalog=payload.get("catalog",[])
    return isinstance(catalog,list) and len(catalog)<=10000 and all(isinstance(c,dict) and isinstance(c.get("code"),str) and isinstance(c.get("title"),str) and finite(c.get("units"),0.5,30) for c in catalog)

class Handler(BaseHTTPRequestHandler):
    server_version = "Pathway"
    timeout = REQUEST_TIMEOUT
    def log_message(self, fmt, *args):
        pass

    def log_request(self, code="-", size="-"):
        # Log a fixed route category, never any user-supplied path or headers.
        path=getattr(self,"path","").partition("?")[0]
        route=path if path in API_ROUTES else "static-or-unknown"
        method=self.command if self.command in ("GET","POST","PUT","HEAD","OPTIONS") else "other"
        LOG.info("http_request method=%s route=%s status=%s",method,route,code)

    def headers_for(self, status, mime, length, cookie=None):
        self.send_response(status)
        self.send_header("Content-Type",mime)
        self.send_header("Content-Length",str(length))
        self.send_header("X-Content-Type-Options","nosniff")
        self.send_header("Referrer-Policy","same-origin")
        self.send_header("X-Frame-Options","SAMEORIGIN")
        self.send_header("Content-Security-Policy","default-src 'self'; script-src 'self' 'wasm-unsafe-eval'; worker-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; connect-src 'self'; object-src 'none'; base-uri 'none'; frame-ancestors 'self'; form-action 'self'")
        if SECURE: self.send_header("Strict-Transport-Security","max-age=31536000")
        self.send_header("Cache-Control","public, max-age=300" if mime.startswith(("text/css","text/javascript","image/svg+xml","image/png")) else "no-store")
        if cookie:
            for value in (cookie if isinstance(cookie,tuple) else (cookie,)):
                self.send_header("Set-Cookie",value)
        self.end_headers()
    def reply(self,status,data,cookie=None):
        raw=json.dumps(data,allow_nan=False).encode()
        self.headers_for(status,"application/json",len(raw),cookie)
        self.wfile.write(raw)
    def body(self):
        if self.headers.get("X-Pathway-Request")!="1" or self.headers.get("Origin")!=ORIGIN:
            raise PermissionError("Cross-origin request rejected")
        if not self.headers.get("Content-Type","").startswith("application/json"):
            raise ValueError("JSON required")
        lengths=self.headers.get_all("Content-Length",[])
        if len(lengths)!=1 or self.headers.get("Transfer-Encoding") or not re.fullmatch(r"[0-9]{1,8}",lengths[0]):
            raise ValueError("Invalid request framing")
        length=int(lengths[0])
        if not 0<length<=MAX_BODY:
            raise ValueError("Invalid request size")
        def reject_constant(value): raise ValueError("Invalid JSON number")
        raw=self.rfile.read(length)
        if len(raw)!=length:
            raise ValueError("Incomplete request body")
        return json.loads(raw,parse_constant=reject_constant)
    def read_cookie(self,name):
        cookie=SimpleCookie()
        try:
            cookie.load(self.headers.get("Cookie",""))
        except (ValueError,TypeError):
            return None
        return cookie[name].value if name in cookie else None

    def user(self,db):
        token=self.read_cookie(COOKIE)
        if not token:return None
        return db.execute(
            "SELECT users.id, COALESCE(managed_identities.email, users.email), managed_identities.user_id IS NOT NULL, sessions.expires "
            "FROM sessions JOIN users ON users.id=sessions.user_id LEFT JOIN managed_identities ON users.id=managed_identities.user_id "
            "WHERE token=? AND expires>?",(token_hash(token),int(time.time()))
        ).fetchone()

    def session_cookie(self,token,maxage=DAYS,name=COOKIE):
        return f"{name}={token}; Path=/; HttpOnly; SameSite=Lax; Max-Age={maxage}"+("; Secure" if SECURE else "")

    def issue_session(self,db,user_id):
        token=secrets.token_urlsafe(32)
        now=int(time.time())
        old=self.read_cookie(COOKIE)
        if old:db.execute("DELETE FROM sessions WHERE token=?",(token_hash(old),))
        db.execute("DELETE FROM sessions WHERE expires<=?",(now,))
        db.execute("INSERT INTO sessions VALUES(?,?,?)",(token_hash(token),user_id,now+DAYS))
        db.commit()
        return self.session_cookie(token)

    def managed_session(self,identity,create):
        subject,email=identity
        issuer=MANAGED_AUTH.base
        with connect() as db:
            db.execute("BEGIN IMMEDIATE")
            row=db.execute("SELECT user_id FROM managed_identities WHERE issuer=? AND subject=?",(issuer,subject)).fetchone()
            if row:
                user_id=row[0]
                db.execute("UPDATE managed_identities SET email=? WHERE user_id=?",(email,user_id))
            elif create:
                # Preserve the pilot schema. Provider identity never links by email.
                placeholder=secrets.token_hex(24)+"@identity.invalid"
                user_id=db.execute("INSERT INTO users(email,salt,password) VALUES(?,?,?)",(placeholder,"","")).lastrowid
                db.execute("INSERT INTO managed_identities VALUES(?,?,?,?)",(issuer,subject,user_id,email))
            else:
                raise AuthError(403)
            return self.issue_session(db,user_id)

    def auth_callback(self):
        flow=self.read_cookie(FLOW_COOKIE)
        clear=self.session_cookie("",0,FLOW_COOKIE)
        destination="/app.html?account=auth-error"
        cookies=(clear,)
        try:
            params=parse_qs(urlsplit(self.path).query,max_num_fields=20)
            code=params.get("code",[""])[0]
            if MANAGED_AUTH and flow and re.fullmatch(r"[A-Za-z0-9_-]{43}",flow) and re.fullmatch(r"[A-Za-z0-9_-]{1,512}",code):
                identity=MANAGED_AUTH.finish_google(code,flow)
                cookies=(clear,self.managed_session(identity,create=True))
                destination="/app.html?account=connected"
        except (AuthError,ValueError,sqlite3.Error):
            pass
        self.send_response(303)
        self.send_header("Location",destination)
        self.send_header("Referrer-Policy","no-referrer")
        self.send_header("Cache-Control","no-store")
        self.send_header("Content-Length","0")
        for cookie in cookies:self.send_header("Set-Cookie",cookie)
        self.end_headers()

    def managed_action(self,route,payload):
        if MANAGED_AUTH is None:return self.reply(404,{"error":"Managed sign-in is unavailable on this host."})
        if not allow_attempt(("managed",self.client_address[0])):
            return self.reply(429,{"error":"Too many attempts. Try again in five minutes."})
        if route=="/api/auth/google":
            verifier=secrets.token_urlsafe(32)
            return self.reply(200,{"url":MANAGED_AUTH.google_url(ORIGIN+"/api/auth/callback",verifier)},self.session_cookie(verifier,600,FLOW_COOKIE))
        email=payload.get("email","")
        if not valid_email(email):return self.reply(400,{"error":"Enter a valid email address."})
        email=email.strip().lower()
        if route=="/api/auth/recovery":
            if not allow_attempt(("email",token_hash(email))):
                return self.reply(200,{"ok":True})
            MANAGED_AUTH.start_recovery(email)
            return self.reply(200,{"ok":True})
        code=payload.get("code","")
        if not isinstance(code,str) or not re.fullmatch(r"[0-9]{6,10}",code):
            return self.reply(400,{"error":"Enter the code from your recovery email."})
        try:
            identity=MANAGED_AUTH.finish_recovery(email,code)
            return self.reply(200,{"user":identity[1],"managed":True},self.managed_session(identity,create=False))
        except AuthError as error:
            if error.status<500:return self.reply(400,{"error":"This code is invalid or expired. Request a new code and try again."})
            raise

    def do_GET(self):
        route=urlsplit(self.path).path
        if route=="/api/auth/callback":
            return self.auth_callback()
        if route=="/api/health":
            try:
                with connect() as db:
                    version=db.execute("PRAGMA user_version").fetchone()[0]
                    db.execute("SELECT user_id, revision, payload FROM records LIMIT 0").fetchall()
                    if version!=1:return self.reply(503,{"status":"unavailable"})
                return self.reply(200,{"status":"ok"})
            except sqlite3.Error:return self.reply(503,{"status":"unavailable"})
        if route in ("/api/session","/api/records"):
            with connect() as db:
                user=self.user(db)
                if route=="/api/session": return self.reply(200,{"user":user[1] if user else None,"managed":bool(user and user[2]),"google":MANAGED_AUTH is not None})
                if not user:return self.reply(401,{"error":"Sign in required"})
                row=db.execute("SELECT revision,payload FROM records WHERE user_id=?",(user[0],)).fetchone()
                return self.reply(200,{"revision":row[0],"data":json.loads(row[1])} if row else {"revision":0,"data":None})
        if route=="/sitemap.xml":
            if not SECURE:return self.reply(404,{"error":"Configure HTTPS PATHWAY_ORIGIN to generate a sitemap."})
            raw=('<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">'+''.join("<url><loc>"+escape(ORIGIN+path)+"</loc></url>" for path in ("/","/privacy.html"))+"</urlset>").encode()
            self.headers_for(200,"application/xml",len(raw));self.wfile.write(raw);return
        if route=="/robots.txt" and SECURE:
            raw=("User-agent: *\nAllow: /\nDisallow: /app.html\nDisallow: /api/\nSitemap: "+ORIGIN+"/sitemap.xml\n").encode()
            self.headers_for(200,"text/plain; charset=utf-8",len(raw));self.wfile.write(raw);return
        name=FILES.get(route.lstrip("/"))
        if not name:return self.reply(404,{"error":"Not found"})
        file=ROOT/name
        if not file.is_file():return self.reply(404,{"error":"Not found"})
        raw=file.read_bytes()
        self.headers_for(200,MIME.get(file.suffix,"application/octet-stream"),len(raw))
        self.wfile.write(raw)
    def do_POST(self):self.mutate()
    def do_PUT(self):self.mutate()
    def mutate(self):
        try:
            payload=self.body()
            if not isinstance(payload,dict):raise ValueError("Object required")
            route=urlsplit(self.path).path
            if self.command=="POST" and route in ("/api/auth/google","/api/auth/recovery","/api/auth/recovery/verify"):
                return self.managed_action(route,payload)
            with connect() as db:
                if route in ("/api/register","/api/login") and self.command=="POST":
                    if MANAGED_AUTH and route=="/api/register":
                        return self.reply(403,{"error":"Use Google to create your Pathway account."})
                    if not allow_attempt(("auth",self.client_address[0])):
                        return self.reply(429,{"error":"Too many attempts. Try again in five minutes."})
                    email=payload.get("email","")
                    password=payload.get("password","")
                    if not isinstance(email,str) or not isinstance(password,str) or not 12<=len(password)<=128:
                        return self.reply(400,{"error":"Enter an email and a password of 12-128 characters."})
                    email=email.strip().lower()
                    if len(email)>254 or not re.fullmatch(r"[^@\s]+@[^@\s]+",email):
                        return self.reply(400,{"error":"Enter a valid email address."})
                    if route=="/api/register":
                        salt=secrets.token_hex(16)
                        try:
                            cur=db.execute("INSERT INTO users(email,salt,password) VALUES(?,?,?)",(email,salt,password_hash(password,salt)))
                            user_id=cur.lastrowid
                        except sqlite3.IntegrityError:return self.reply(409,{"error":"Unable to create account. Try signing in."})
                    else:
                        row=db.execute("SELECT id,salt,password FROM users WHERE email=? AND NOT EXISTS (SELECT 1 FROM managed_identities WHERE user_id=users.id)",(email,)).fetchone()
                        digest=password_hash(password,row[1] if row else "0"*32)
                        if not row or not hmac.compare_digest(digest,row[2]):return self.reply(401,{"error":"Invalid email or password"})
                        user_id=row[0]
                    return self.reply(200,{"user":email},self.issue_session(db,user_id))
                user=self.user(db)
                if not user:return self.reply(401,{"error":"Sign in required"})
                if route=="/api/logout" and self.command=="POST":
                    cookie=SimpleCookie(self.headers.get("Cookie",""))
                    db.execute("DELETE FROM sessions WHERE token=?",(token_hash(cookie[COOKIE].value),))
                    db.commit()
                    return self.reply(200,{"ok":True},self.session_cookie("",0))
                if route=="/api/delete-account" and self.command=="POST":
                    if payload.get("confirm")!="DELETE":return self.reply(400,{"error":"Type DELETE to confirm."})
                    if user[2]:
                        if user[3]-DAYS<int(time.time())-600:
                            return self.reply(403,{"error":"Sign out and sign in again before deleting your planner account."})
                    else:
                        password=payload.get("password","")
                        if not isinstance(password,str) or not 12<=len(password)<=128:return self.reply(400,{"error":"Enter your password."})
                        if not allow_attempt(("delete",user[0])):
                            return self.reply(429,{"error":"Too many attempts. Try again in five minutes."})
                        row=db.execute("SELECT salt,password FROM users WHERE id=?",(user[0],)).fetchone()
                        if not row or not hmac.compare_digest(password_hash(password,row[0]),row[1]):return self.reply(401,{"error":"Invalid password"})
                    db.execute("DELETE FROM users WHERE id=?",(user[0],))
                    db.commit()
                    return self.reply(200,{"ok":True},self.session_cookie("",0))
                if route=="/api/records" and self.command=="PUT":
                    revision=payload.get("revision");data=payload.get("data")
                    if type(revision) is not int or revision<0 or not valid_record(data):return self.reply(400,{"error":"Invalid academic record"})
                    data_json=json.dumps(data,allow_nan=False,separators=(",",":"))
                    db.execute("BEGIN IMMEDIATE")
                    row=db.execute("SELECT revision FROM records WHERE user_id=?",(user[0],)).fetchone()
                    current=row[0] if row else 0
                    if current!=revision:return self.reply(409,{"error":"Records changed on another device. Export a backup, then reload."})
                    db.execute("INSERT INTO records VALUES(?,?,?) ON CONFLICT(user_id) DO UPDATE SET revision=excluded.revision,payload=excluded.payload",(user[0],revision+1,data_json))
                    db.commit()
                    return self.reply(200,{"revision":revision+1})
                return self.reply(404,{"error":"Not found"})
        except AuthError:return self.reply(503,{"error":"Sign-in service temporarily unavailable. Try again later."})
        except PermissionError as exc:return self.reply(403,{"error":str(exc)})
        except TimeoutError:return self.reply(408,{"error":"Request timed out"})
        except (ValueError,TypeError,OverflowError,RecursionError):return self.reply(400,{"error":"Invalid request"})
        except sqlite3.Error:return self.reply(503,{"error":"Storage temporarily unavailable"})

if __name__=="__main__":
    initialize()
    bind=os.environ.get("PATHWAY_HOST","127.0.0.1")
    port=int(os.environ.get("PATHWAY_PORT","8025"))
    if not SECURE and bind not in ("127.0.0.1","localhost","::1"):
        raise SystemExit("Set an HTTPS PATHWAY_ORIGIN before serving on a non-loopback address.")
    logging.basicConfig(level=logging.INFO,format="%(levelname)s %(message)s")
    print(f"Pathway listening on {bind}:{port}")
    ThreadingHTTPServer((bind,port),Handler).serve_forever()
