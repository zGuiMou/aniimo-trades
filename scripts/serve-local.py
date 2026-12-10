import re
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import unquote, urlsplit


ROOT = Path(__file__).resolve().parent.parent
ITEM_ROUTE = re.compile(r"/(?:pt/)?item/\d+/[a-z0-9-]+(?:/\d+)?/?", re.IGNORECASE)


class WikiRequestHandler(SimpleHTTPRequestHandler):
    def translate_path(self, path):
        requested_path = unquote(urlsplit(path).path)
        if requested_path in {"/pt", "/pt/"} or ITEM_ROUTE.fullmatch(requested_path):
            candidate = super().translate_path(path)
            if not Path(candidate).is_file():
                return super().translate_path("/index.html")
        return super().translate_path(path)


handler = partial(WikiRequestHandler, directory=str(ROOT))
server = ThreadingHTTPServer(("127.0.0.1", 8765), handler)
print("Aniimo Wiki local: http://127.0.0.1:8765/")
try:
    server.serve_forever()
except KeyboardInterrupt:
    pass
finally:
    server.server_close()
