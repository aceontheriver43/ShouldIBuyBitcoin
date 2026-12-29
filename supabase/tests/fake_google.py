# Udawane Google do testów lokalnych: 8093 to proxy HTTPS, które na każde CONNECT odpowiada jako accounts.google.com,
# 8092/token?email=…&nonce=…&aud=… wydaje podpisany id_token.
import base64,datetime,http.server,json,socketserver,ssl,sys,threading,time,urllib.parse
from cryptography import x509
from cryptography.hazmat.primitives import hashes,serialization
from cryptography.hazmat.primitives.asymmetric import padding,rsa
D=sys.argv[1]; key=rsa.generate_private_key(65537,2048); b=lambda x:base64.urlsafe_b64encode(x).rstrip(b"=").decode()
n=x509.Name([x509.NameAttribute(x509.NameOID.COMMON_NAME,"accounts.google.com")]); now=datetime.datetime.now(datetime.timezone.utc)
crt=(x509.CertificateBuilder().subject_name(n).issuer_name(n).public_key(key.public_key()).serial_number(1).not_valid_before(now-datetime.timedelta(1)).not_valid_after(now+datetime.timedelta(9))
 .add_extension(x509.SubjectAlternativeName([x509.DNSName("accounts.google.com"),x509.DNSName("www.googleapis.com")]),False).add_extension(x509.BasicConstraints(True,None),True).sign(key,hashes.SHA256()))
open(D+"/ca.pem","wb").write(crt.public_bytes(serialization.Encoding.PEM)); open(D+"/key.pem","wb").write(key.private_bytes(serialization.Encoding.PEM,serialization.PrivateFormat.PKCS8,serialization.NoEncryption()))
ctx=ssl.SSLContext(ssl.PROTOCOL_TLS_SERVER); ctx.load_cert_chain(D+"/ca.pem",D+"/key.pem"); pub=key.public_key().public_numbers()
I="https://accounts.google.com"; CONF={"issuer":I,"authorization_endpoint":I+"/o/oauth2/v2/auth","token_endpoint":I+"/token","jwks_uri":"https://www.googleapis.com/oauth2/v3/certs","response_types_supported":["id_token"],"subject_types_supported":["public"],"id_token_signing_alg_values_supported":["RS256"]}
KEYS={"keys":[{"kty":"RSA","alg":"RS256","use":"sig","kid":"t","n":b(pub.n.to_bytes(256,"big")),"e":"AQAB"}]}
def token(q):
    p={"iss":I,"aud":q["aud"],"azp":q["aud"],"sub":"g-"+q["email"],"email":q["email"],"email_verified":True,"nonce":q["nonce"],"iat":int(time.time()),"exp":int(time.time())+3600}
    m=b(json.dumps({"alg":"RS256","kid":"t","typ":"JWT"}).encode())+"."+b(json.dumps(p).encode()); return m+"."+b(key.sign(m.encode(),padding.PKCS1v15(),hashes.SHA256()))
class H(http.server.BaseHTTPRequestHandler):
    def do_CONNECT(s):
        s.wfile.write(b"HTTP/1.1 200 OK\r\n\r\n"); s.wfile.flush(); c=ctx.wrap_socket(s.connection,server_side=True); r=b""
        while b"\r\n\r\n" not in r: r+=c.recv(4096)
        d=json.dumps(KEYS if b"certs" in r.split(b"\r\n")[0] else CONF).encode(); c.sendall(b"HTTP/1.1 200 OK\r\nContent-Type: application/json\r\nConnection: close\r\nContent-Length: %d\r\n\r\n"%len(d)+d); c.close(); s.close_connection=True
    def do_GET(s):
        d=token(dict(urllib.parse.parse_qsl(urllib.parse.urlsplit(s.path).query))).encode(); s.send_response(200); s.send_header("Content-Length",str(len(d))); s.end_headers(); s.wfile.write(d)
    def log_message(s,*a): pass
class T(socketserver.ThreadingTCPServer): allow_reuse_address=True; daemon_threads=True
threading.Thread(target=T(("127.0.0.1",8092),H).serve_forever).start(); T(("127.0.0.1",8093),H).serve_forever()
