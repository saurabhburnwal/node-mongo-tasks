# Task Board

Minimal Node.js 22, Express 5, and MongoDB task manager built for a DevOps workflow.

## Endpoints

- `GET /` — Task Board web UI
- `GET /health` — Application and MongoDB health status (`200` / `503`)
- `GET /api/info` — App name, version, and container/host name
- `GET /api/tasks` — List tasks
- `GET /api/stats` — Total, done and pending task counts
- `POST /api/tasks` — Create task (`{"title": "..."}`)
- `PATCH /api/tasks/:id` — Toggle task completion
- `DELETE /api/tasks/:id` — Delete task

## Run Locally

Requires Node.js 22+ and a running MongoDB instance:

```bash
npm install
MONGO_URL=mongodb://localhost:27017/taskboard npm start
```

Run tests and build:

```bash
npm test
npm run build
```

## Run with Docker Compose

```bash
cp .env.example .env
# Edit .env with your MongoDB credentials
docker compose up --build
```

The app listens on `http://localhost:3000`.
