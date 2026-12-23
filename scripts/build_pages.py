"""Run from the repo root after npm ci. Only public, bundled examples go into docs/."""
import json
import os
from pathlib import Path
import shutil
import subprocess
import sys
import tempfile

root = Path(__file__).resolve().parents[1]
os.chdir(root)
sys.path.insert(0, str(root))
out = root / "docs"
out.mkdir(exist_ok=True)
with tempfile.TemporaryDirectory() as space:
    os.environ["STATE_DIR"] = space
    import storage
    import engine
    storage.init()
    day = "2016-12-30"
    data = storage.summary(day)
    assert data["meta"]["kind"] == "demo"
    example = dict(overview=data, result=engine.simulate(data,engine.Scenario(day=day)),
                   config=dict(default="groq",locked=False,services={
                       name:dict(configured=False,field="",model="Checking availability")
                       for name in ("groq","openai","gemini","nixtla","azure")}))
    (out/"example.json").write_text(json.dumps(example,separators=(",",":")),encoding="utf-8")
for name in ("mark.svg","inter.woff2","manrope.woff2","visits-template.csv","hourly-template.csv"):
    shutil.copyfile(root/"public"/name,out/name)
shutil.copytree("licenses",out/"licenses",dirs_exist_ok=True)
html = Path("public/index.html").read_text(encoding="utf-8").replace('lang="en"', 'lang="en" data-api="https://vitalytics-flow.onrender.com"')
html = html.replace('href="/','href="./').replace('src="/','src="./')
html = html.replace('</header>','</header>\n        <div id="connection" role="status">Opening the public example…</div>')
html = html.replace('<title>', '<link rel="preload" href="./example.json" as="fetch" crossorigin>\n    <title>')
(out/"index.html").write_text(html,encoding="utf-8")
css=Path("public/ui.css").read_text(encoding="utf-8").replace("url(/","url(./")
(out/"ui.css").write_text(css+"""
#connection {padding:10px 20px;background:#e3f6f2;color:#115951;font-size:13px}
#connection button,#connection a {color:inherit;font-weight:bold;text-decoration:underline;background:none;border:0;cursor:pointer}
""",encoding="utf-8")
(out/".nojekyll").touch()
subprocess.run([str(root/"node_modules"/"esbuild"/"bin"/"esbuild") if os.name!="nt" else str(root/"node_modules"/"@esbuild"/"win32-x64"/"esbuild.exe"),"web/app.js","--bundle","--minify","--format=esm","--outfile=docs/app.js","--legal-comments=external"],check=True)
