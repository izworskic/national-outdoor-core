# Temporary: fetch the two chosen National Park Service photos (public domain) from Wikimedia Commons.
import json, urllib.request, urllib.parse, base64
UA = {"User-Agent": "ChrisIzworskiPhotoSearch/1.0 (https://chrisizworski.com/)"}
API = "https://commons.wikimedia.org/w/api.php"
for name, title, width in [("summit", "File:Haleakala sunrise.jpg", 1600), ("kalahaku", "File:Haleakala sunrise from Kalahaku.jpg", 1200)]:
    url = API + "?" + urllib.parse.urlencode({"action": "query", "titles": title, "prop": "imageinfo", "iiprop": "url|extmetadata|size|sha1", "iiurlwidth": width, "format": "json"})
    d = json.load(urllib.request.urlopen(urllib.request.Request(url, headers=UA), timeout=30))
    ii = list(d["query"]["pages"].values())[0]["imageinfo"][0]
    m = ii["extmetadata"]
    print("META", name, json.dumps({k: (m.get(k) or {}).get("value", "") for k in ["LicenseShortName", "Artist", "Credit", "ImageDescription", "DateTimeOriginal", "UsageTerms", "Copyrighted"]}), ii["descriptionurl"], ii["width"], ii["height"])
    img = urllib.request.urlopen(urllib.request.Request(ii["thumburl"], headers=UA), timeout=60).read()
    print(f"SHOT photo/{name} {base64.b64encode(img).decode()}")
