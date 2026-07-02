import mongoose from 'mongoose';
import * as dotenv from 'dotenv';
import path from 'path';

dotenv.config({ path: path.resolve(process.cwd(), '.env') });

mongoose.connect(process.env.MONGO_URI as string).then(async () => {
  const Message = mongoose.model('Message', new mongoose.Schema({}, { strict: false }));
  const lastMsg = await Message.findOne({ senderType: 'ai' }).sort({ _id: -1 });
  console.log(JSON.stringify(lastMsg, null, 2));
  mongoose.disconnect();
}).catch(console.error);
