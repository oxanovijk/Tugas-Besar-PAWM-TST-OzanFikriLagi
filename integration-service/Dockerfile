FROM python:3.12-slim-bookworm

ENV PYTHONDONTWRITEBYTECODE=1 PYTHONUNBUFFERED=1
WORKDIR /app
COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt
COPY visit_api.py .
USER 10001:10001
EXPOSE 8080
CMD ["python", "-m", "uvicorn", "visit_api:create_app", "--factory", "--host", "0.0.0.0", "--port", "8080"]
