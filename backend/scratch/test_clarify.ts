import { buildPass1DecisionPromptMessages } from "../modules/ai/services/aiPromptBuilder.ts";
import { parsePass1Decision } from "../modules/ai/tools/toolParser.ts";
import { completeOpenRouterResponse } from "../modules/ai/providers/openrouter.provider.ts";

async function main() {
  const msgs = buildPass1DecisionPromptMessages([{ senderType: "customer", content: "tư vấn hoa sinh nhật" } as any], true);
  // @ts-ignore
  const result = await completeOpenRouterResponse({
    endpointUrl: "https://openrouter.ai/api/v1",
    apiKey: process.env.OPENROUTER_API_KEY || "",
    modelId: "google/gemini-2.5-flash",
    requestTimeoutMs: 60000,
    toolDecisionTemperature: 0.1,
    toolDecisionMaxPredictTokens: 400
  } as any, msgs as any, {});
  
  console.log("Raw LLM Output:\n", result.fullText);
  console.log("Parsed:\n", JSON.stringify(parsePass1Decision(result.fullText), null, 2));
}
import { config } from "dotenv";
config();
main();
