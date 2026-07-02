import mongoose from 'mongoose';
import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

dotenv.config({ path: path.join(__dirname, '../.env') });

const uri = process.env.MONGO_URI;

async function run() {
  await mongoose.connect(uri!);
  console.log('Connected to MongoDB');

  const db = mongoose.connection.db;
  if (!db) {
    throw new Error('Database connection not established');
  }

  const collections = ['conversations', 'messages'];
  for (const collName of collections) {
    const coll = db.collection(collName);
    const result = await coll.deleteMany({});
    console.log(`Deleted ${result.deletedCount} documents from ${collName}`);
  }

  await mongoose.disconnect();
  console.log('Disconnected');
}

run().catch(console.error);
