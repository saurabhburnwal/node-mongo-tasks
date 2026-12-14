const { MongoClient, ObjectId } = require('mongodb');

function memoryStore() {
  const tasks = [];
  let nextId = 1;

  return {
    async connect() {},
    async close() {},
    async ping() {
      return true;
    },
    async listTasks() {
      return tasks.map((task) => ({ ...task }));
    },
    async createTask(title) {
      const task = {
        id: String(nextId++),
        title,
        done: false,
        createdAt: new Date().toISOString(),
      };
      tasks.push(task);
      return { ...task };
    },
    async toggleTask(id) {
      const task = tasks.find((item) => item.id === id);
      if (!task) return null;
      task.done = !task.done;
      return { ...task };
    },
    async deleteTask(id) {
      const index = tasks.findIndex((item) => item.id === id);
      if (index === -1) return false;
      tasks.splice(index, 1);
      return true;
    },
  };
}

function toTask(doc) {
  return {
    id: doc._id.toString(),
    title: doc.title,
    done: Boolean(doc.done),
    createdAt: doc.createdAt,
  };
}

function parseObjectId(id) {
  if (typeof id !== 'string' || !ObjectId.isValid(id)) return null;
  return new ObjectId(id);
}

function mongoStore(url) {
  const client = new MongoClient(url, {
    serverSelectionTimeoutMS: 2000,
    connectTimeoutMS: 2000,
  });
  const collection = () => client.db().collection('tasks');

  return {
    async connect() {
      await client.connect();
    },
    async close() {
      await client.close();
    },
    async ping() {
      try {
        await client.db().command({ ping: 1 });
        return true;
      } catch {
        return false;
      }
    },
    async listTasks() {
      const docs = await collection().find().sort({ _id: 1 }).toArray();
      return docs.map(toTask);
    },
    async createTask(title) {
      const doc = {
        title,
        done: false,
        createdAt: new Date().toISOString(),
      };
      const { insertedId } = await collection().insertOne(doc);
      return toTask({ ...doc, _id: insertedId });
    },
    async toggleTask(id) {
      const objectId = parseObjectId(id);
      if (!objectId) return null;
      const updated = await collection().findOneAndUpdate(
        { _id: objectId },
        [{ $set: { done: { $not: ['$done'] } } }],
        { returnDocument: 'after' }
      );
      return updated ? toTask(updated) : null;
    },
    async deleteTask(id) {
      const objectId = parseObjectId(id);
      if (!objectId) return false;
      const { deletedCount } = await collection().deleteOne({ _id: objectId });
      return deletedCount === 1;
    },
  };
}

module.exports = { mongoStore, memoryStore };
