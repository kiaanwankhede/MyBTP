"""json2html 1.3.0 (practice build): json2html.convert(json=...) renders JSON as an HTML table."""
import html as _h
import json as _json


class Json2Html:
    def convert(self, json="", table_attributes='border="1"', clubbing=True, encode=False, escape=True):
        data = _json.loads(json) if isinstance(json, str) else json
        return self._v(data, table_attributes, escape)

    def _v(self, v, ta, esc):
        if isinstance(v, dict):
            return f"<table {ta}>" + "".join(f"<tr><th>{_h.escape(str(k))}</th><td>{self._v(x, ta, esc)}</td></tr>" for k, x in v.items()) + "</table>"
        if isinstance(v, list):
            if v and all(isinstance(x, dict) for x in v):
                cols = list(dict.fromkeys(k for x in v for k in x))
                return f"<table {ta}><thead><tr>" + "".join(f"<th>{_h.escape(str(c))}</th>" for c in cols) + "</tr></thead><tbody>" + "".join("<tr>" + "".join(f"<td>{self._v(x.get(c, ''), ta, esc)}</td>" for c in cols) + "</tr>" for x in v) + "</tbody></table>"
            return "<ul>" + "".join(f"<li>{self._v(x, ta, esc)}</li>" for x in v) + "</ul>"
        return _h.escape(str(v)) if esc else str(v)


json2html = Json2Html()
