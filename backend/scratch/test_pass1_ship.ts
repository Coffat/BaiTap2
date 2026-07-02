import mongoose from 'mongoose';
import { resolvePass1Decision } from '../modules/ai/services/aiAssistant.service.ts';
import { resolveIntentWithPrecedence } from '../modules/ai/services/aiIntentResolver.service.ts';
import { getAiRuntime } from '../modules/ai/services/aiRuntime.service.ts';

async function test() {
  await mongoose.connect('mongodb://localhost:27017/ute_shop');
  
  const history = [] as any;
  const latestMessage = "tư vấn ship cho tôi";
  const resolvedIntent = resolveIntentWithPrecedence(latestMessage, history);
  
  const runtime = await getAiRuntime();
  const pass1 = await resolvePass1Decision([{ senderType: 'customer', content: latestMessage, messageType: 'text' }], resolvedIntent, runtime!, null as any);
  console.log("PASS 1 DECISION:", JSON.stringify(pass1, null, 2));
  
  mongoose.disconnect();
}
test().catch(console.error);
