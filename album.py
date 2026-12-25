"""Local viewer. Only import the designated Google Photos album export."""
from pathlib import Path
from datetime import datetime
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from PIL import Image, ImageOps, ImageDraw
import hashlib, io, json, sys, zipfile, webbrowser

ROOT = Path(__file__).resolve().parent
WEB = ROOT / 'web'
DATA = WEB / 'private'

def coordinate(gps, n):
    d,m,s = map(float, gps[n])
    return round((d+m/60+s/3600)*(-1 if gps[n-1] in ('S','W') else 1), 7)

def metadata(im):
    ex = im.getexif()
    sub = ex.get_ifd(34665)
    stamp = sub.get(36867)
    result = dict(date='', time='', gps=None, offset=str(sub.get(36881,'')))
    if stamp:
        try:
            dt = datetime.strptime(stamp,'%Y:%m:%d %H:%M:%S')
            result.update(date=str(dt.date()),time=str(dt.time()))
        except ValueError:
            pass
    try:
        gps = ex.get_ifd(34853)
        if gps[1] in ('N','S') and gps[3] in ('E','W'):
            a,b = coordinate(gps,2),coordinate(gps,4)
            if abs(a)<=90 and abs(b)<=180 and (a or b):
                result['gps'] = [a,b]
    except (KeyError,ValueError,TypeError,ZeroDivisionError):
        pass
    return result

def ingest(path):
    if path.name.lower() not in ('spain2026.zip','spain_2026-1-001.zip'):
        raise ValueError('spain2026.zip only')
    DATA.mkdir(exist_ok=True)
    index = DATA/'album.json'
    rows = json.loads(index.read_text('utf8')) if index.exists() else []
    seen = {r['id'] for r in rows}
    report = []
    with zipfile.ZipFile(path) as archive:
        for f in archive.infolist():
            if f.is_dir(): continue
            name = Path(f.filename)
            if name.suffix.lower()=='.mp4':
                report.append([f.filename,'video'])
                continue
            if str(name.parent).lower() not in ('.','spain2026','spain_2026') or f.file_size>120_000_000:
                report.append([f.filename,'skipped'])
                continue
            try:
                raw = archive.read(f)
                uid = hashlib.sha256(raw).hexdigest()
                if uid in seen:
                    report.append([f.filename,'duplicate'])
                    continue
                with Image.open(io.BytesIO(raw)) as im:
                    record = metadata(im)
                    pic = ImageOps.exif_transpose(im).convert('RGB')
                    pic.info.clear()
                    for size,suffix in [(2048,''),(280,'-sm')]:
                        pic.thumbnail((size,size))
                        pic.save(DATA/(uid+suffix+'.jpg'),quality=88)
                rows.append(dict(id=uid,name=name.name,**record))
                seen.add(uid)
            except Exception as exc:
                report.append([f.filename,type(exc).__name__])
    for file,obj in [(index,rows),(DATA/'report.json',report)]:
        temp=file.with_suffix('.tmp')
        temp.write_text(json.dumps(obj,ensure_ascii=False),'utf8')
        temp.replace(file)
    print('Photos:',len(rows),'Review:',len(report))

class Viewer(SimpleHTTPRequestHandler):
    def __init__(self,*args,**kwargs):
        super().__init__(*args,directory=str(WEB),**kwargs)
    def list_directory(self,path):
        self.send_error(403)
    def end_headers(self):
        self.send_header('Cache-Control','no-store')
        self.send_header('Cross-Origin-Resource-Policy','same-origin')
        self.send_header('X-Frame-Options','DENY')
        super().end_headers()
    def send_head(self):
        if self.headers.get('Host')!='127.0.0.1:8765':
            self.send_error(403)
            return
        return super().send_head()
    def log_message(self,*args): pass

if __name__=='__main__':
    if '--icons' in sys.argv:
        for n in [192,512]:
            img=Image.new('RGB',(512,512),'#142B44')
            pen=ImageDraw.Draw(img)
            pen.ellipse((128,88,384,344),fill='#ed805c')
            pen.polygon([(144,277),(368,277),(256,420)],fill='#ed805c')
            pen.ellipse((198,158,314,274),fill='#F8F5EE')
            img.resize((n,n),Image.Resampling.LANCZOS).save(WEB/f'icon{n}.png')
        sys.exit()
    if len(sys.argv)>1:
        ingest(Path(sys.argv[1]))
        sys.exit()
    server=ThreadingHTTPServer(('127.0.0.1',8765),Viewer)
    url='http://127.0.0.1:8765/'
    print(url,flush=True)
    if sys.stdout.isatty(): webbrowser.open(url)
    server.serve_forever()
