import { createAnthropic } from "@ai-sdk/anthropic";
import { createDeepSeek } from "@ai-sdk/deepseek";
import { createGroq } from "@ai-sdk/groq";
import { createOpenAI } from "@ai-sdk/openai";
import { createOpenAICompatible } from "@ai-sdk/openai-compatible";
import type { LanguageModel } from "ai";

/**
 * Picks the model from the environment, so the app runs with whichever key is
 * at hand. The first key found wins. Without any key the app still works: it
 * uses a free demo model that needs no account (see demoModel). LLM_MODEL
 * overrides the model name when a key is set.
 */

type Env = Record<string, string | undefined>;

type Provider = {
  id: "anthropic" | "openai" | "deepseek" | "groq";
  keyName: string;
  defaultModel: string;
  create: (apiKey: string, modelId: string) => LanguageModel;
};

const PROVIDERS: Provider[] = [
  {
    id: "anthropic",
    keyName: "ANTHROPIC_API_KEY",
    defaultModel: "claude-sonnet-5-5",
    create: (apiKey, modelId) => createAnthropic({ apiKey })(modelId),
  },
  {
    id: "openai",
    keyName: "OPENAI_API_KEY",
    defaultModel: "gpt-5.5",
    create: (apiKey, modelId) => createOpenAI({ apiKey })(modelId),
  },
  {
    id: "deepseek",
    keyName: "DEEPSEEK_API_KEY",
    defaultModel: "deepseek-v4-pro",
    create: (apiKey, modelId) => createDeepSeek({ apiKey })(modelId),
  },
  {
    // OpenAI's open-weight model on Groq's free plan: a demo without a paid key.
    id: "groq",
    keyName: "GROQ_API_KEY",
    defaultModel: "openai/gpt-oss-120b",
    create: (apiKey, modelId) => createGroq({ apiKey })(modelId),
  },
];

const GATEWAY_DEFAULT_MODEL = "anthropic/claude-sonnet-5.5";

/**
 * Kilo Gateway serves ":free" models without a key. NVIDIA runs this one and
 * logs requests, so the page warns people not to paste confidential meetings.
 */
const DEMO_MODEL = "nvidia/nemotron-3.5-super-vl:free";

function demoModel(): LanguageModel {
  const kilo = createOpenAICompatible({
    name: "kilo",
    baseURL: "https://ai-gateway.kilo.ai/api/v1",
    supportsStructuredOutputs: true,
    // With reasoning on, a one-page meeting takes 20–50 s; without it, a few seconds.
    // Low temperature keeps this smaller model from mixing languages.
    transformRequestBody: (body) => ({ ...body, temperature: 0, reasoning: { enabled: false } }),
  });
  return kilo(DEMO_MODEL);
}

export type ModelChoice = {
  provider: Provider["id"] | "gateway" | "demo";
  modelId: string;
  model: LanguageModel;
};

export function chooseModel(env: Env = process.env): ModelChoice {
  const override = env.LLM_MODEL?.trim() || undefined;
  for (const provider of PROVIDERS) {
    const apiKey = env[provider.keyName]?.trim();
    if (!apiKey) continue;
    const modelId = override ?? provider.defaultModel;
    return { provider: provider.id, modelId, model: provider.create(apiKey, modelId) };
  }
  if (env.AI_GATEWAY_API_KEY?.trim()) {
    const modelId = override ?? GATEWAY_DEFAULT_MODEL;
    return { provider: "gateway", modelId, model: modelId };
  }
  return { provider: "demo", modelId: DEMO_MODEL, model: demoModel() };
}
