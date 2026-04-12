# ============================================
# Stage 1 : Build the React frontend
# ============================================
FROM node:22-alpine AS frontend-build

WORKDIR /app/frontend

COPY frontend/package.json frontend/package-lock.json ./
RUN npm ci

COPY frontend/ ./
RUN npm run build

# ============================================
# Stage 2 : Python backend + serve frontend
# ============================================
FROM python:3.12-slim AS runtime

WORKDIR /app

# System deps for Pillow / cryptography
RUN apt-get update && \
    apt-get install -y --no-install-recommends \
        libffi-dev libjpeg62-turbo-dev libpng-dev && \
    rm -rf /var/lib/apt/lists/*

COPY backend/requirements.txt ./
RUN pip install --no-cache-dir -r requirements.txt

COPY backend/ ./

# Copy built frontend into a folder the backend will serve
COPY --from=frontend-build /app/frontend/dist ./static

# Persistent data volume mount point
RUN mkdir -p /app/data/images
VOLUME /app/data

ENV PYTHONDONTWRITEBYTECODE=1
ENV PYTHONUNBUFFERED=1

EXPOSE 8000

CMD ["uvicorn", "app.main:app", "--host", "0.0.0.0", "--port", "8000"]
