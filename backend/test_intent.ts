import { resolveIntentWithPrecedence } from './modules/ai/services/aiIntentResolver.service.js';

const res = resolveIntentWithPrecedence('tư vấn chi phí vận chuyển cho tôi', []);
console.log(JSON.stringify(res, null, 2));
