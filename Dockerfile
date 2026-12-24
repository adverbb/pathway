FROM python:3.12-slim
WORKDIR /app
RUN useradd --create-home --uid 10001 pathway && mkdir /app/data && chown pathway:pathway /app/data
COPY server.py managed_auth.py index.html app.html planner.js planner-base.css privacy.html styles.css search.js academic.js account.js formats.js assist.js catalog-data.js academic-directory.js reference-data.js intelligence.js transcript.js intelligence-ui.js robots.txt favicon.svg manifest.webmanifest sw.js pwa.js ./
COPY docs/dashboard.png docs/dashboard.png
COPY icons/ icons/
COPY vendor/pdfjs/ vendor/pdfjs/
COPY vendor/ocr/ vendor/ocr/
ENV PATHWAY_HOST=0.0.0.0 PATHWAY_PORT=8025 PATHWAY_DB=/app/data/pathway.sqlite3
USER pathway
EXPOSE 8025
VOLUME ["/app/data"]
CMD ["python", "server.py"]
