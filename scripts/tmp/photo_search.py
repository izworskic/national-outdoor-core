# Temporary: list public-domain / CC photos of Haleakalā summit sunrise on Wikimedia Commons (blocked from agent sessions).
import json, urllib.request, urllib.parse, base64, sys
UA = {"User-Agent": "ChrisIzworskiPhotoSearch/1.0 (https://chrisizworski.com/)"}
API = "https://commons.wikimedia.org/w/api.php"
def q(params):
    url = API + "?" + urllib.parse.urlencode({**params, "format": "json"})
    with urllib.request.urlopen(urllib.request.Request(url, headers=UA), timeout=30) as r:
        return json.load(r)
titles = []
for term in ["Haleakala sunrise", "Haleakalā sunrise", "Haleakala summit sunrise NPS", "Haleakala crater sunrise", "Puu Ulaula sunrise", "Haleakala sea of clouds"]:
    d = q({"action": "query", "list": "search", "srsearch": term, "srnamespace": 6, "srlimit": 30})
    titles += [x["title"] for x in d["query"]["search"]]
seen = []
for t in titles:
    if t not in seen and t.lower().endswith((".jpg", ".jpeg")):
        seen.append(t)
out = []
for i in range(0, len(seen), 40):
    d = q({"action": "query", "titles": "|".join(seen[i:i+40]), "prop": "imageinfo", "iiprop": "url|size|extmetadata", "iiurlwidth": 480})
    for p in d["query"]["pages"].values():
        ii = (p.get("imageinfo") or [{}])[0]
        m = ii.get("extmetadata", {})
        g = lambda k: (m.get(k) or {}).get("value", "")
        lic = g("LicenseShortName")
        if not any(x in lic for x in ["Public domain", "CC0", "CC BY 2", "CC BY 3", "CC BY 4", "CC BY-SA"]):
            continue
        if ii.get("width", 0) < 1600:
            continue
        out.append({"title": p["title"], "license": lic, "artist": g("Artist")[:200], "credit": g("Credit")[:200], "desc": g("ImageDescription")[:300], "date": g("DateTimeOriginal")[:40], "w": ii.get("width"), "h": ii.get("height"), "thumb": ii.get("thumburl"), "page": ii.get("descriptionurl")})
for n, o in enumerate(out[:30]):
    print("CAND", n, json.dumps({k: v for k, v in o.items() if k != "thumb"}))
    try:
        with urllib.request.urlopen(urllib.request.Request(o["thumb"], headers=UA), timeout=30) as r:
            print(f"SHOT cand/{n:02d} {base64.b64encode(r.read()).decode()}")
    except Exception as e:
        print("THUMBFAIL", n, e)
