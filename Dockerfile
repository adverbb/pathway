FROM python:3.12-slim
WORKDIR /app
RUN useradd --create-home --uid 10001 pathway && mkdir /app/data && chown pathway:pathway /app/data
COPY server.py index.html app.html privacy.html styles.css search.js academic.js account.js robots.txt favicon.svg ./
COPY docs/dashboard.png docs/dashboard.png
ENV PATHWAY_HOST=0.0.0.0 PATHWAY_PORT=8025 PATHWAY_DB=/app/data/pathway.sqlite3
USER pathway
EXPOSE 8025
VOLUME ["/app/data"]
CMD ["python", "server.py"]
