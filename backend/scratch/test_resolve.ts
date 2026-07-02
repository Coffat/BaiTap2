import { config } from "dotenv";
config();
import { resolvePass1Decision } from "../modules/ai/services/aiAssistant.service.js";
import { aiConfig } from "../config/ai.js";
import { resolveHealthyRuntimeWithFallback } from "../modules/ai/providers/providerCrossFallback.service.js";
import mongoose from "mongoose";

async function main() {
  await mongoose.connect(process.env.MONGO_URI as string);
  const runtimeOpt = await resolveHealthyRuntimeWithFallback(aiConfig, 'toolDecision');
  console.log("Using runtime", runtimeOpt.runtime.providerId);
  const outcome = await resolvePass1Decision(runtimeOpt.runtime, [
    { senderType: 'customer', messageType: 'text', content: 'bạn hãy tư vấn hoa cho tôi' } as any
  ], true);
  console.log("Raw LLM:", outcome.parsed.rawText);
  process.exit(0);
}
main().catch(console.error);
