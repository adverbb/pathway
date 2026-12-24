"""WSGI entry point for hosts that provide HTTPS and persistent storage."""
from http import HTTPStatus
from http.client import HTTPMessage
from io import BytesIO
from urllib.parse import quote

import server


class WSGIHandler(server.Handler):
    """Adapt WSGI requests to the same account and static-route handlers."""

    def __init__(self, environment):
        self.command = environment["REQUEST_METHOD"]
        self.path = quote(environment.get("PATH_INFO", "/"), safe="/")
        query = environment.get("QUERY_STRING", "")
        if query:
            self.path += "?" + query
        self.client_address = (environment.get("REMOTE_ADDR", ""), 0)
        self.headers = HTTPMessage()
        for name, value in environment.items():
            if name.startswith("HTTP_"):
                self.headers[name[5:].replace("_", "-")] = value
            elif name in ("CONTENT_LENGTH", "CONTENT_TYPE") and value:
                self.headers[name.replace("_", "-")] = value
        self.rfile = environment["wsgi.input"]
        self.wfile = BytesIO()
        self.response_headers = []
        self.response_status = ""

    def send_response(self, code, message=None):
        self.response_status = f"{code} {message or HTTPStatus(code).phrase}"
        self.log_request(code)

    def send_header(self, keyword, value):
        self.response_headers.append((keyword, value))

    def end_headers(self):
        pass

    def dispatch(self):
        if self.command in ("GET", "HEAD"):
            self.do_GET()
        elif self.command in ("POST", "PUT"):
            self.mutate()
        else:
            self.reply(405, {"error": "Method not allowed"})


def application(environment, start_response):
    request = WSGIHandler(environment)
    request.dispatch()
    start_response(request.response_status, request.response_headers)
    return [] if request.command == "HEAD" else [request.wfile.getvalue()]


server.initialize()
