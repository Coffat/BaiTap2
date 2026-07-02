import { buildPass1DecisionPromptMessages } from "../modules/ai/services/aiPromptBuilder.ts";

const messages = buildPass1DecisionPromptMessages([
  {
    senderType: 'customer',
    messageType: 'text',
    content: 'bạn hãy tư vấn hoa cho tôi'
  } as any
], true);

console.log(messages[0].content);
