const os = require('node:os');
const path = require('node:path');
const express = require('express');
const pkg = require('../package.json');

function createApp(store) {
  const app = express();

  app.use(express.json());
  app.use(express.static(path.join(__dirname, '..', 'public')));

  app.get('/health', async (_req, res) => {
    let ok = false;
    try {
      ok = await store.ping();
    } catch {
      ok = false;
    }
    res.status(ok ? 200 : 503).json({
      status: ok ? 'ok' : 'error',
      database: ok ? 'up' : 'down',
    });
  });

  app.get('/api/info', (_req, res) => {
    res.json({
      name: pkg.name,
      version: pkg.version,
      hostname: os.hostname(),
    });
  });

  app.get('/api/tasks', async (_req, res) => {
    const tasks = await store.listTasks();
    res.json(tasks);
  });

  // Summary of the board: total, done and pending tasks
  app.get('/api/stats', async (_req, res) => {
    const tasks = await store.listTasks();
    const done = tasks.filter((task) => task.done).length;
    res.json({ total: tasks.length, done, pending: tasks.length - done });
  });

  app.post('/api/tasks', async (req, res) => {
    const title = typeof req.body?.title === 'string' ? req.body.title.trim() : '';
    if (!title) {
      return res.status(400).json({ error: 'Task title is required' });
    }
    const task = await store.createTask(title);
    return res.status(201).json(task);
  });

  app.patch('/api/tasks/:id', async (req, res) => {
    const task = await store.toggleTask(req.params.id);
    if (!task) {
      return res.status(404).json({ error: 'Task not found' });
    }
    return res.json(task);
  });

  app.delete('/api/tasks/:id', async (req, res) => {
    const deleted = await store.deleteTask(req.params.id);
    if (!deleted) {
      return res.status(404).json({ error: 'Task not found' });
    }
    return res.status(204).end();
  });

  app.use((err, _req, res, _next) => {
    const status = err.status || 500;
    res.status(status).json({ error: status < 500 ? err.message : 'Internal server error' });
  });

  return app;
}

module.exports = { createApp };
