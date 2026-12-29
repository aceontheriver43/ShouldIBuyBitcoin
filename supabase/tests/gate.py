# brama /auth/v1, /rest/v1 i /functions/v1 z CORS jak w Supabase + prosty SMTP zapisujący listy
import hmac,hashlib,base64,json,http.server,socketserver,urllib.request,urllib.error,threading,socket,time
b64=lambda b:base64.urlsafe_b64encode(b).rstrip(b"=")
_m=b64(b'{"alg":"HS256","typ":"JWT"}')+b"."+b64(json.dumps({"role":"service_role","exp":4102444800}).encode())
SERVICE=(_m+b"."+b64(hmac.new(b"super-secret-jwt-token-with-at-least-32-characters",_m,hashlib.sha256).digest())).decode()
class H(http.server.BaseHTTPRequestHandler):
    protocol_version="HTTP/1.1"
    def cors(s):
        s.send_header("Access-Control-Allow-Origin","*"); s.send_header("Access-Control-Allow-Headers",s.headers.get("Access-Control-Request-Headers","*")); s.send_header("Access-Control-Allow-Methods","GET,POST,PUT,PATCH,DELETE"); s.send_header("Access-Control-Expose-Headers","*")
    def do_OPTIONS(s): s.send_response(204); s.cors(); s.send_header("Content-Length","0"); s.end_headers()
    def go(s):
        b=s.rfile.read(int(s.headers.get("Content-Length") or 0)); p=s.path
        u=("http://127.0.0.1:9999"+p[8:]) if p.startswith("/auth/v1") else ("http://127.0.0.1:8094"+p) if p.startswith("/functions/v1") else "http://127.0.0.1:3001"+p[8:]
        h={k:v for k,v in s.headers.items() if k.lower() not in("host","content-length","connection","accept-encoding")}
        if not p.startswith("/auth") and "Authorization" not in s.headers: h.pop("Authorization",None)
        if s.headers.get("apikey")=="test-secret": h["Authorization"]="Bearer "+SERVICE
        try: r=urllib.request.build_opener(urllib.request.ProxyHandler({})).open(urllib.request.Request(u,b or None,h,method=s.command))
        except urllib.error.HTTPError as e: r=e
        d=r.read(); s.send_response(r.status if hasattr(r,"status") else r.code)
        for k in("Content-Type","X-Supabase-Api-Version"):
            if r.headers.get(k): s.send_header(k,r.headers[k])
        s.cors(); s.send_header("Content-Length",str(len(d))); s.end_headers(); s.wfile.write(d)
    do_GET=do_POST=do_PUT=do_DELETE=do_PATCH=go
    def log_message(s,*a): pass
class M(socketserver.StreamRequestHandler):
    def handle(s):
        w=lambda t:s.wfile.write((t+"\r\n").encode()); w("220 x")
        while (l:=s.rfile.readline()):
            c=l[:4].upper()
            if c==b"DATA":
                w("354 go"); d=b""
                while (l:=s.rfile.readline())!=b".\r\n": d+=l
                open(f"mail/{time.time():.6f}.eml","wb").write(d); w("250 ok")
            elif c==b"QUIT": w("221 bye"); return
            else: w("250 ok")
class T(socketserver.ThreadingTCPServer): allow_reuse_address=True; daemon_threads=True
threading.Thread(target=T(("127.0.0.1",2525),M).serve_forever,daemon=True).start()
http.server.ThreadingHTTPServer(("127.0.0.1",8091),H).serve_forever()
