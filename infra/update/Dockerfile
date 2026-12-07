# syntax=docker/dockerfile:1
FROM python:3.12-alpine AS runtime

RUN pip install --no-cache-dir --upgrade pip

WORKDIR /app
COPY server.py .

# The update service needs docker CLI to run compose commands, and git to
# pull the latest source before rebuilding. In production the container
# mounts the Docker socket and the project directory.
RUN apk add --no-cache docker-cli docker-cli-compose git

# The project directory is bind-mounted from the host; mark it as safe
# for git operations regardless of the host-side uid/ownership.
RUN git config --global --add safe.directory /app

EXPOSE 8089
ENV PYTHONUNBUFFERED=1

CMD ["python3", "server.py", "--host", "0.0.0.0", "--port", "8089"]
