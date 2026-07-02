import mongoose from 'mongoose';
import dotenv from 'dotenv';
dotenv.config();

import { resolvePass1Decision } from './dist/modules/ai/services/aiAssistant.service.js';
import { getEffectiveAiRuntime } from './dist/modules/ai/services/aiRuntimeConfig.service.js';
import { Conversation } from './dist/modules/chat/models/Conversation.js';
import { Message } from './dist/modules/chat/models/Message.js';

async function run() {
  await mongoose.connect(process.env.MONGODB_URI);
  
  const runtime = await getEffectiveAiRuntime();
  
  // create dummy messages
  const history = [
    { senderType: 'customer', content: 'tư vấn chi phi vận chuyển cho tôi', messageType: 'text' }
  ];
  
  console.log('--- RUNNING PASS 1 ---');
  const outcome = await resolvePass1Decision(runtime, history, false);
  console.log('PASS 1 RAW TEXT:', outcome.parsed.rawText);
  console.log('PASS 1 DECISION:', JSON.stringify(outcome.decision, null, 2));
  
  await mongoose.disconnect();
}

run().catch(console.error);
