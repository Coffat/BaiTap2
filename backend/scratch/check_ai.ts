import { config } from "dotenv";
config();
import { aiConfig } from "../config/ai.js";
console.log("Max tokens:", aiConfig.toolDecisionMaxPredictTokens);
