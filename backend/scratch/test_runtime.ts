import mongoose from 'mongoose';
import dotenv from 'dotenv';
dotenv.config();
import { getEffectiveAiRuntime } from '../modules/ai/services/aiRuntimeConfig.service.js';
import { aiConfig } from '../config/ai.js';

async function run() {
  await mongoose.connect(process.env.MONGO_URI || 'mongodb://localhost:27017/uteshop');
  console.log('aiConfig.defaultProvider:', aiConfig.defaultProvider);
  console.log('aiConfig.defaultModelId:', aiConfig.defaultModelId);
  const runtime = await getEffectiveAiRuntime();
  console.log('Effective Runtime:', runtime);
  process.exit(0);
}
run().catch(console.error);
