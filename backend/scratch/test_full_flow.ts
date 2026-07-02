import mongoose from 'mongoose';
import { resolvePass1Decision } from '../modules/ai/services/aiAssistant.service.ts';
import { classifyIntentCandidates, resolveIntentWithPrecedence } from '../modules/ai/services/aiIntentResolver.service.ts';
import { getAiRuntime } from '../modules/ai/services/aiRuntime.service.ts';

async function test() {
  await mongoose.connect('mongodb://localhost:27017/ute_shop');
  
  const history = [
    { senderType: 'customer', content: 'Tư vấn vận chuyển cho tôi', messageType: 'text' },
    { senderType: 'ai', content: 'Dạ, để mình tư vấn giúp bạn về các phương thức vận chuyển ạ. Vui lòng cho mình xin địa chỉ giao hàng (Tỉnh/Thành phố, Quận/Huyện) nhé.', messageType: 'text' },
    { senderType: 'customer', content: 'Nhân Cơ, Lâm Đồng', messageType: 'text' }
  ] as any;
  
  const latestMessage = "Giỏ Hoa Cẩm Chướng Vintage Hoài Cổ số lượng 1";
  const resolvedIntent = resolveIntentWithPrecedence(latestMessage, history);
  console.log("RESOLVED INTENT:", resolvedIntent);
  
  const runtime = await getAiRuntime();
  const pass1 = await resolvePass1Decision(history.concat({ senderType: 'customer', content: latestMessage, messageType: 'text' }), resolvedIntent, runtime!, null as any);
  console.log("PASS 1 DECISION:", JSON.stringify(pass1, null, 2));
  
  mongoose.disconnect();
}
test().catch(console.error);
