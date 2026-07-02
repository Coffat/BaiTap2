import { resolveIntentWithPrecedence } from '../modules/ai/services/aiIntentResolver.service.ts';

const text = "tư vấn ship cho tôi";
console.log("RESOLVED:", resolveIntentWithPrecedence(text, []));
