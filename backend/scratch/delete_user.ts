import mongoose from 'mongoose';
import dotenv from 'dotenv';
dotenv.config();

const run = async () => {
  await mongoose.connect(process.env.MONGO_URI as string);
  const db = mongoose.connection.db;
  if (!db) {
      console.log('No db');
      process.exit(1);
  }
  const result = await db.collection('users').deleteOne({ email: 'kev538154@gmail.com' });
  console.log('Deleted:', result.deletedCount);
  process.exit(0);
};
run();
