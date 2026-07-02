import mongoose from 'mongoose';
import dotenv from 'dotenv';
dotenv.config();
import Message from '../modules/chat/models/Message.js';

async function run() {
  await mongoose.connect(process.env.MONGO_URI || 'mongodb://localhost:27017/uteshop');
  const messages = await Message.find({ senderType: 'ai' }).sort({ createdAt: -1 }).limit(5);
  for (const msg of messages) {
    console.log('--- AI Message ---');
    console.log('Content:', msg.content);
    console.log('Metadata:', JSON.stringify(msg.metadata, null, 2));
  }
  process.exit(0);
}
run().catch(console.error);
