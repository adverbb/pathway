import importlib.util, json, tempfile, threading, unittest, urllib.request, urllib.error, http.cookiejar, sqlite3, subprocess, sys
from pathlib import Path
from contextlib import closing
spec=importlib.util.spec_from_file_location("pathway_server",Path(__file__).parents[1]/"server.py")
server=importlib.util.module_from_spec(spec)
spec.loader.exec_module(server)
class Accounts(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.tmp=tempfile.TemporaryDirectory()
        server.DB=Path(cls.tmp.name)/"test.sqlite3"
        server.initialize()
        cls.http=server.ThreadingHTTPServer(("127.0.0.1",0),server.Handler)
        server.ORIGIN=f"http://127.0.0.1:{cls.http.server_address[1]}"
        cls.origin=server.ORIGIN
        cls.thread=threading.Thread(target=cls.http.serve_forever,daemon=True);cls.thread.start()
    @classmethod
    def tearDownClass(cls):
        cls.http.shutdown();cls.http.server_close();cls.thread.join();cls.tmp.cleanup()
    def client(self):
        return urllib.request.build_opener(urllib.request.HTTPCookieProcessor(http.cookiejar.CookieJar()))
    def request(self,client,path,method="GET",data=None,origin=None):
        headers={}
        if data is not None:
            headers={"Content-Type":"application/json","X-Pathway-Request":"1","Origin":origin or self.origin}
        req=urllib.request.Request(self.origin+path,data=None if data is None else json.dumps(data).encode(),headers=headers,method=method)
        try:
            with client.open(req,timeout=5) as response:return response.status,json.loads(response.read())
        except urllib.error.HTTPError as error:
            with error:return error.code,json.loads(error.read())
    def test_auth_isolation_sync_and_conflict(self):
        a,b=self.client(),self.client()
        self.assertEqual(self.request(a,"/api/records")[0],401)
        self.assertEqual(self.request(a,"/api/register","POST",{"email":"alice@example.test","password":"test-password-alice"})[0],200)
        self.assertEqual(self.request(b,"/api/register","POST",{"email":"bob@example.test","password":"test-password-bob"})[0],200)
        self.assertEqual(self.request(a,"/api/session")[1]["user"],"alice@example.test")
        records={"version":1,"profile":{"system":"UC","name":"Alice","college":"Example College","university":"UCLA","major":"Psychology","units":60,"targetGpa":3.5},"courses":[],"assignments":[],"requirements":[]}
        self.assertEqual(self.request(a,"/api/records","PUT",{"revision":0,"data":records}),(200,{"revision":1}))
        self.assertEqual(self.request(b,"/api/records")[1]["data"],None)
        self.assertEqual(self.request(a,"/api/records")[1]["data"],records)
        self.assertEqual(self.request(a,"/api/records","PUT",{"revision":0,"data":records})[0],409)
        self.assertEqual(self.request(a,"/api/records","PUT",{"revision":1,"data":records},origin="https://example.test")[0],403)
        self.assertEqual(self.request(a,"/api/logout","POST",{})[0],200)
        self.assertEqual(self.request(a,"/api/records")[0],401)
        self.assertEqual(self.request(a,"/api/login","POST",{"email":"alice@example.test","password":"wrong-password-here"})[0],401)
        self.assertEqual(self.request(a,"/api/login","POST",{"email":"alice@example.test","password":"test-password-alice"})[0],200)
        self.assertEqual(self.request(a,"/api/records")[1]["revision"],1)
        self.assertEqual(self.request(a,"/api/delete-account","POST",{"confirm":"DELETE","password":"wrong-password-here"})[0],401)
        self.assertEqual(self.request(a,"/api/delete-account","POST",{"confirm":"DELETE","password":"test-password-alice"})[0],200)
        self.assertEqual(self.request(a,"/api/records")[0],401)
        self.assertEqual(self.request(b,"/api/session")[1]["user"],"bob@example.test")
    def test_static_private_files_denied(self):
        client=self.client()
        for path in ("/.git/config","/data/pathway.sqlite3","/server.py","/../server.py"):
            self.assertEqual(self.request(client,path)[0],404)
    def test_health_and_pwa_files(self):
        c=self.client()
        self.assertEqual(self.request(c,"/api/health")[1],{"status":"ok"})
        for path in ("/manifest.webmanifest","/sw.js","/icons/icon-192.png","/formats.js"):
            with c.open(self.origin+path,timeout=5) as response:self.assertEqual(response.status,200)
    def test_academic_flags_are_validated_and_backup_restores_records(self):
        client=self.client()
        user={"email":"restore@example.test","password":"test-restore-password"}
        self.assertEqual(self.request(client,"/api/register","POST",user)[0],200)
        records={"version":1,"profile":{"name":"","college":"Example College","system":"UC","university":"","major":"","units":60,"targetGpa":3},"courses":[{"id":"c1","code":"TEST 100","title":"Synthetic course","term":"Fall 2026","area":"","grade":"A","units":3,"earnedUnits":4,"transfer":True,"transferUC":True,"status":"Completed"}],"assignments":[],"requirements":[]}
        self.assertEqual(self.request(client,"/api/records","PUT",{"revision":0,"data":records})[0],400)
        records["courses"][0]["earnedUnits"]=3
        records["courses"][0]["transferUC"]="yes"
        self.assertEqual(self.request(client,"/api/records","PUT",{"revision":0,"data":records})[0],400)
        records["courses"][0]["transferUC"]=True
        self.assertEqual(self.request(client,"/api/records","PUT",{"revision":0,"data":records})[0],200)
        with tempfile.TemporaryDirectory() as directory:
            backup=Path(directory)/"restored.sqlite3"
            tool=Path(__file__).parents[1]/"scripts"/"backup.py"
            subprocess.run([sys.executable,str(tool),str(server.DB),str(backup)],check=True,capture_output=True)
            with closing(sqlite3.connect(backup)) as restored, restored:
                row=restored.execute("SELECT revision,payload FROM records JOIN users ON records.user_id=users.id WHERE users.email=?",(user["email"],)).fetchone()
                self.assertEqual(row,(1,json.dumps(records,allow_nan=False,separators=(",",":"))))
                self.assertEqual(restored.execute("PRAGMA integrity_check").fetchone(),("ok",))
                restored.execute("DELETE FROM records")
            self.assertEqual(self.request(client,"/api/records")[1]["data"],records)

    def test_logging_uses_fixed_route_categories(self):
        with self.assertLogs(server.LOG,level="INFO") as logged:
            self.assertEqual(self.request(self.client(),"/private@example.test?hidden=example")[0],404)
        self.assertIn("route=static-or-unknown",logged.output[0])
        self.assertNotIn("example",logged.output[0])

    def test_rate_limit_bounds_repeated_actions(self):
        key=("test","synthetic")
        self.assertTrue(all(server.allow_attempt(key) for _ in range(server.ATTEMPT_LIMIT)))
        self.assertFalse(server.allow_attempt(key))
        with server.LOCK:
            server.ATTEMPTS[key]=(server.time.monotonic()-server.ATTEMPT_WINDOW,server.ATTEMPT_LIMIT)
        self.assertTrue(server.allow_attempt(key))
    def test_invalid_credentials(self):
        self.assertEqual(self.request(self.client(),"/api/register","POST",{"email":"invalid","password":"short"})[0],400)
if __name__=="__main__":unittest.main()
