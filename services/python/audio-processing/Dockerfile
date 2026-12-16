FROM python:3.11-slim

WORKDIR /app
COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt
COPY app ./app

ENV PORT=8105
EXPOSE 8105

CMD ["uvicorn", "app.main:app", "--host", "0.0.0.0", "--port", "8105"]
