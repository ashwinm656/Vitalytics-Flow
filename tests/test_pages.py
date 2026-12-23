import os
import subprocess
import sys
from pathlib import Path


def test_pages_session_isolation():
    # A fresh interpreter applies production settings before FastAPI starts.
    script = """
from fastapi.testclient import TestClient
from pathlib import Path
import run
origin='https://ashwinm656.github.io'
with TestClient(run.app,base_url='https://vitalytics-flow.onrender.com') as c:
    preflight={'Origin':origin, 'Access-Control-Request-Method':'POST',
               'Access-Control-Request-Headers':'content-type,x-flow,x-flow-session'}
    assert c.options('/api/import',headers=preflight).status_code==200
    assert c.options('/api/import',headers={**preflight,'Origin':'https://other.example'}).status_code==400
    headers={'Origin':origin,'X-Flow':'1'}
    def session():
        result=c.get('/api/status',headers=headers)
        assert result.headers['access-control-allow-origin']==origin
        assert 'set-cookie' not in result.headers
        return dict(headers, **{'X-Flow-Session':result.headers['x-flow-session']})
    a,b=session(),session()
    assert a!=b
    def kind(h):
        return c.get('/api/overview',headers=h).json()['meta']['kind']
    for visitor,sample in ((a,'visits'),(b,'hourly')):
        assert kind(visitor)=='demo'
        payload=Path('public/'+sample+'-template.csv').read_bytes()
        assert c.post('/api/import',headers=visitor,content=payload).status_code==200
    assert kind(a)=='visits' and kind(b)=='hourly'
    assert c.post('/api/reset',headers=a,json={}).is_success
    assert kind(a)=='demo' and kind(b)=='hourly'
    assert c.get('/api/status',headers={'X-Flow':'1'}).cookies.get('flow_session')
"""
    subprocess.run([sys.executable, "-c", script], check=True, cwd=Path(__file__).resolve().parents[1],
                   env=dict(os.environ, PUBLIC_DEMO="true", PRODUCTION="true"))
