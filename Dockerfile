FROM python:3.12-slim
ENV PYTHONDONTWRITEBYTECODE=1 PYTHONUNBUFFERED=1 BIND_HOST=0.0.0.0 STATE_DIR=/data PORT=8000 PRODUCTION=true
WORKDIR /srv/flow
COPY requirements.txt .
RUN python -m pip install --no-cache-dir -r requirements.txt && useradd -m -u 10001 flow && mkdir -p /data && chown flow:flow /data
COPY run.py storage.py engine.py cloud.py reports.py agents.py team_api.py ./
COPY public/ ./public/
COPY licenses/ ./licenses/
COPY datasets/ ./datasets/
USER flow
EXPOSE 8000
HEALTHCHECK --interval=30s --timeout=10s --start-period=35s CMD python -c "import urllib.request as u, os; u.urlopen('http://127.0.0.1:'+os.environ['PORT']+'/health',timeout=7).read()"
CMD ["python","run.py"]
