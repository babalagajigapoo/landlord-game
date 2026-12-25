# SlumLord Special 2.0, as its own website: the game's files, and a place for the tester's notes. Saves stay in the browser.
import gzip, hashlib, json, os, threading
from functools import lru_cache
from flask import Flask, Response, abort, jsonify, request, send_from_directory

HERE = os.path.dirname(os.path.abspath(__file__))
GAME = os.path.join(HERE, 'game')
NOTES = os.path.join(HERE, 'notes.json')
KEY = '60dda2b0a0cba261b98f6715ee96c8be7bead3dd5305c8a0c7b45fc5fe8e9848'          # the tester key's fingerprint, not the key
SQUEEZE = {'.js': 'text/javascript', '.css': 'text/css', '.html': 'text/html', '.json': 'application/json'}
lock = threading.Lock()
app = Flask(__name__, static_folder=None)
app.config['MAX_CONTENT_LENGTH'] = 1024 * 1024


def known(key):
    return hashlib.sha256(str(key or '').encode()).hexdigest() == KEY


@lru_cache(maxsize=256)
def squeezed(path, when):
    with open(path, 'rb') as f:
        raw = f.read()
    return gzip.compress(raw, 6), hashlib.md5(raw).hexdigest()


@app.get('/')
@app.get('/<path:name>')
def game(name='index.html'):
    path = os.path.normpath(os.path.join(GAME, name))
    if not path.startswith(GAME + os.sep) or not os.path.isfile(path):
        abort(404)
    kind = SQUEEZE.get(os.path.splitext(path)[1])
    if kind and os.path.getsize(path) < 1500000 and 'gzip' in request.headers.get('Accept-Encoding', ''):
        body, tag = squeezed(path, os.path.getmtime(path))
        r = Response(body, mimetype=kind)
        r.headers['Content-Encoding'] = 'gzip'
        r.headers['Vary'] = 'Accept-Encoding'
        r.set_etag(tag)
        r.make_conditional(request)
    else:
        r = send_from_directory(GAME, name, conditional=True)
    r.headers['Cache-Control'] = 'no-cache'      # always asks first, so an update shows up at once; unchanged files aren't sent again
    return r


def read_notes():
    try:
        with open(NOTES, encoding='utf8') as f:
            return json.load(f)
    except (OSError, ValueError):
        return []


@app.post('/note')
def note():
    d = request.get_json(silent=True) or {}
    if not isinstance(d, dict) or not known(d.get('key')) or not isinstance(d.get('notes'), list):
        abort(403)
    with lock:
        have = read_notes()
        seen = {n.get('savedAt') for n in have}
        new = [n for n in d['notes'] if isinstance(n, dict) and n.get('savedAt') not in seen]
        if new:
            with open(NOTES + '.tmp', 'w', encoding='utf8') as f:
                json.dump((have + new)[-2000:], f, ensure_ascii=False)
            os.replace(NOTES + '.tmp', NOTES)
    return jsonify(ok=True, new=len(new))


@app.get('/note')
def notes():
    if not known(request.headers.get('X-Key')):
        abort(404)
    return jsonify(read_notes())


if __name__ == '__main__':
    app.run(port=int(os.environ.get('PORT', 5000)), threaded=True)
