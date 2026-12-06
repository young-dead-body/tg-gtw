# syntax=docker/dockerfile:1
FROM python:3.12-alpine AS runtime

RUN pip install --no-cache-dir --upgrade pip

WORKDIR /app
COPY server.py .

# The update service needs the docker CLI to run compose commands.
# In production the container mounts the Docker socket.
RUN apk add --no-cache docker-cli docker-cli-compose

EXPOSE 8089
ENV PYTHONUNBUFFERED=1

CMD ["python3", "server.py", "--host", "0.0.0.0", "--port", "8089"]
