import mongoose from 'mongoose';
import { resolvePass1Decision } from '../modules/ai/services/aiAssistant.service.js';
import { resolveIntentWithPrecedence } from '../modules/ai/services/aiIntentResolver.service.js';
import { getAiRuntime } from '../modules/ai/services/aiRuntime.service.js';

async function test() {
  await mongoose.connect('mongodb://localhost:27017/ute_shop');
  
  const history = [
    { senderType: 'customer', content: 'Nhân Cơ Lâm Đồng', messageType: 'text' },
    { senderType: 'ai', content: 'Dạ, với khu vực Lâm Đồng, shop thường có các gói vận chuyển sau... Bạn có thể chọn gói phù hợp và mình sẽ cập nhật phí chính xác khi nhập địa chỉ chi tiết.', messageType: 'text' }
  ] as any;
  const latestMessage = "01 Nhân Cơ tỉnh Lâm Đồng";
  const resolvedIntent = resolveIntentWithPrecedence(latestMessage, history);
  
  const runtime = await getAiRuntime();
  const pass1 = await resolvePass1Decision(history.concat([{ senderType: 'customer', content: latestMessage, messageType: 'text' }]), resolvedIntent, runtime!, null as any);
  console.log("PASS 1 DECISION:", JSON.stringify(pass1, null, 2));
  
  mongoose.disconnect();
}
test().catch(console.error);
