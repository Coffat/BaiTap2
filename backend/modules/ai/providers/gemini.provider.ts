import { aiConfig } from '../../../config/ai.js';
import type {
  AiAdminHealthResult,
  AiCompleteOptions,
  AiPromptMessage,
  AiProviderFinal,
  EffectiveAiRuntime,
} from '../types/ai.types.js';

const readGeminiApiKey = (): string =>
  (process.env.GEMINI_API_KEY ?? aiConfig.geminiApiKey ?? '').trim();

const buildGeminiUrl = (model: string, action: 'generateContent' | 'streamGenerateContent'): string => {
  const apiKey = readGeminiApiKey();
  const apiModel = model || aiConfig.geminiModel || 'gemini-1.5-flash';
  return `https://generativelanguage.googleapis.com/v1beta/models/${apiModel}:${action}?key=${apiKey}`;
};

const fetchWithTimeout = async (url: string, init: RequestInit, timeoutMs: number) => {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, { ...init, signal: controller.signal });
  } finally {
    clearTimeout(timeout);
  }
};

function convertMessages(promptMessages: AiPromptMessage[]): {
  contents: Array<{ role: 'user' | 'model'; parts: Array<{ text: string }> }>;
  systemInstruction?: { parts: Array<{ text: string }> };
} {
  const contents: Array<{ role: 'user' | 'model'; parts: Array<{ text: string }> }> = [];
  let systemInstruction: { parts: Array<{ text: string }> } | undefined;

  for (const msg of promptMessages) {
    if (msg.role === 'system') {
      systemInstruction = {
        parts: [{ text: msg.content }]
      };
    } else {
      contents.push({
        role: msg.role === 'assistant' ? 'model' : 'user',
        parts: [{ text: msg.content }]
      });
    }
  }

  return { contents, systemInstruction };
}

export const checkGeminiHealth = async (
  runtime: EffectiveAiRuntime
): Promise<AiAdminHealthResult> => {
  const apiKeyConfigured = readGeminiApiKey().length > 0;
  const base = {
    provider: runtime.provider,
    modelId: runtime.modelId,
    runtimeSource: runtime.runtimeSource,
  };

  if (!apiKeyConfigured) {
    return {
      ...base,
      ok: false,
      statusCode: 'not_configured',
      message: 'GEMINI_API_KEY chưa được cấu hình trên server.',
      apiKeyConfigured: false,
      modelListed: false,
      reachable: false,
      modelAvailable: false,
      pingOk: false,
    };
  }

  try {
    const url = buildGeminiUrl(runtime.modelId, 'generateContent');
    const { contents } = convertMessages([{ role: 'user', content: 'ping' }]);
    
    const response = await fetchWithTimeout(
      url,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contents,
          generationConfig: { maxOutputTokens: 1 }
        })
      },
      runtime.requestTimeoutMs || aiConfig.requestTimeoutMs
    );

    if (!response.ok) {
      return {
        ...base,
        ok: false,
        statusCode: 'ping_failed',
        message: `Gemini API trả về lỗi HTTP ${response.status}.`,
        apiKeyConfigured: true,
        modelListed: true,
        reachable: true,
        modelAvailable: false,
        pingOk: false,
      };
    }

    return {
      ...base,
      ok: true,
      statusCode: 'ready',
      message: 'Gemini API sẵn sàng.',
      apiKeyConfigured: true,
      modelListed: true,
      reachable: true,
      modelAvailable: true,
      pingOk: true,
    };
  } catch (err: any) {
    return {
      ...base,
      ok: false,
      statusCode: 'unreachable',
      message: `Không thể kết nối Gemini API: ${err?.message || 'Unknown error'}.`,
      apiKeyConfigured: true,
      modelListed: false,
      reachable: false,
      modelAvailable: false,
      pingOk: false,
    };
  }
};

export const streamGeminiResponse = async (
  runtime: EffectiveAiRuntime,
  promptMessages: AiPromptMessage[],
  onToken: (text: string) => void,
  signal?: AbortSignal
): Promise<AiProviderFinal> => {
  if (!readGeminiApiKey()) {
    throw new Error('GEMINI_API_KEY chưa được cấu hình trên server.');
  }

  const start = Date.now();
  const timeoutController = new AbortController();
  let finished = false;
  const timeout = setTimeout(() => {
    if (!finished) timeoutController.abort();
  }, runtime.requestTimeoutMs || aiConfig.requestTimeoutMs);

  const compositeController = new AbortController();
  const abortComposite = () => compositeController.abort();
  timeoutController.signal.addEventListener('abort', abortComposite, { once: true });
  signal?.addEventListener('abort', abortComposite, { once: true });

  try {
    const url = `${buildGeminiUrl(runtime.modelId, 'streamGenerateContent')}&alt=sse`;
    const { contents, systemInstruction } = convertMessages(promptMessages);

    const response = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      signal: compositeController.signal,
      body: JSON.stringify({
        contents,
        systemInstruction,
        generationConfig: {
          temperature: runtime.temperature,
          maxOutputTokens: runtime.maxPredictTokens,
        },
      }),
    });

    if (!response.ok || !response.body) {
      throw new Error(`Gemini API error (HTTP ${response.status})`);
    }

    const reader = response.body.getReader();
    const decoder = new TextDecoder('utf-8');
    let buffer = '';
    let fullText = '';

    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true });
      const lines = buffer.split('\n');
      buffer = lines.pop() ?? '';

      for (const rawLine of lines) {
        const line = rawLine.trim();
        if (!line || !line.startsWith('data:')) continue;
        const payloadText = line.slice(5).trim();
        try {
          const payload = JSON.parse(payloadText);
          const token = payload.candidates?.[0]?.content?.parts?.[0]?.text ?? '';
          if (token) {
            fullText += token;
            onToken(token);
          }
        } catch {
          // skip malformed SSE chunk
        }
      }
    }

    return { fullText: fullText.trim(), latencyMs: Date.now() - start };
  } finally {
    finished = true;
    clearTimeout(timeout);
  }
};

export const completeGeminiResponse = async (
  runtime: EffectiveAiRuntime,
  promptMessages: AiPromptMessage[],
  options: AiCompleteOptions = {}
): Promise<AiProviderFinal> => {
  if (!readGeminiApiKey()) {
    throw new Error('GEMINI_API_KEY chưa được cấu hình trên server.');
  }

  const start = Date.now();
  const timeoutController = new AbortController();
  let finished = false;
  const timeout = setTimeout(() => {
    if (!finished) timeoutController.abort();
  }, runtime.requestTimeoutMs || aiConfig.requestTimeoutMs);

  const compositeController = new AbortController();
  const abortComposite = () => compositeController.abort();
  timeoutController.signal.addEventListener('abort', abortComposite, { once: true });
  options.signal?.addEventListener('abort', abortComposite, { once: true });

  try {
    const url = buildGeminiUrl(runtime.modelId, 'generateContent');
    const { contents, systemInstruction } = convertMessages(promptMessages);

    const response = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      signal: compositeController.signal,
      body: JSON.stringify({
        contents,
        systemInstruction,
        generationConfig: {
          temperature: options.temperature ?? runtime.toolDecisionTemperature,
          maxOutputTokens: options.maxPredictTokens ?? runtime.toolDecisionMaxPredictTokens,
          ...(options.responseFormat === 'json_object' ? { responseMimeType: 'application/json' } : {}),
        },
      }),
    });

    if (!response.ok) {
      throw new Error(`Gemini API error (HTTP ${response.status})`);
    }

    const payload = await response.json();
    const fullText = payload.candidates?.[0]?.content?.parts?.[0]?.text?.trim() ?? '';
    return { fullText, latencyMs: Date.now() - start };
  } finally {
    finished = true;
    clearTimeout(timeout);
  }
};
