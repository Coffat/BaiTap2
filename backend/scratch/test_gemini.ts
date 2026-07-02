import dotenv from 'dotenv';
import path from 'path';

dotenv.config({ path: path.resolve(process.cwd(), '.env') });

const apiKey = process.env.GEMINI_API_KEY;
const model = process.env.GEMINI_MODEL || 'gemini-1.5-flash';

console.log('Testing Gemini API...');
console.log('Model:', model);

async function run() {
  try {
    // 1. Test v1beta
    const v1betaUrl = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${apiKey}`;
    const resV1Beta = await fetch(v1betaUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        contents: [{ parts: [{ text: 'Hello' }] }]
      })
    });
    console.log('V1Beta Status:', resV1Beta.status, resV1Beta.statusText);
    const bodyV1Beta = await resV1Beta.text();
    console.log('V1Beta Response body:', bodyV1Beta.slice(0, 500));

    // 2. Test v1
    const v1Url = `https://generativelanguage.googleapis.com/v1/models/${model}:generateContent?key=${apiKey}`;
    const resV1 = await fetch(v1Url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        contents: [{ parts: [{ text: 'Hello' }] }]
      })
    });
    console.log('V1 Status:', resV1.status, resV1.statusText);
    const bodyV1 = await resV1.text();
    console.log('V1 Response body:', bodyV1.slice(0, 500));

    // 3. List models
    const listUrl = `https://generativelanguage.googleapis.com/v1beta/models?key=${apiKey}`;
    const resList = await fetch(listUrl);
    console.log('List Models Status:', resList.status);
    const listBody = await resList.json();
    if (listBody.error) {
      console.log('List Models Error:', listBody.error);
    } else {
      console.log('Available models:', listBody.models?.map((m: any) => m.name));
    }
  } catch (err: any) {
    console.error('Error during test:', err.message);
  }
}

run();
