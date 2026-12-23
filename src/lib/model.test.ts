import { describe, expect, it } from "vitest";
import { chooseModel } from "./model";

describe("chooseModel", () => {
  it("без ключей берёт бесплатную демо-модель", () => {
    expect(chooseModel({}).provider).toBe("demo");
    expect(chooseModel({ GROQ_API_KEY: " " }).provider).toBe("demo");
  });

  it("с ключом AI Gateway идёт через него", () => {
    const choice = chooseModel({ AI_GATEWAY_API_KEY: "test-key" });
    expect(choice.provider).toBe("gateway");
    expect(choice.model).toBe("anthropic/claude-sonnet-5.5");
  });

  it.each([
    ["ANTHROPIC_API_KEY", "anthropic", "claude-sonnet-5-5"],
    ["OPENAI_API_KEY", "openai", "gpt-5.5"],
    ["DEEPSEEK_API_KEY", "deepseek", "deepseek-v4-pro"],
    ["GROQ_API_KEY", "groq", "openai/gpt-oss-120b"],
  ])("%s → %s", (keyName, provider, modelId) => {
    const choice = chooseModel({ [keyName]: "test-key" });
    expect(choice.provider).toBe(provider);
    expect(choice.modelId).toBe(modelId);
  });

  it("LLM_MODEL меняет модель, а пустой ключ не считается ключом", () => {
    const choice = chooseModel({ ANTHROPIC_API_KEY: "  ", OPENAI_API_KEY: "test-key", LLM_MODEL: "gpt-5.6" });
    expect(choice.provider).toBe("openai");
    expect(choice.modelId).toBe("gpt-5.6");
  });
});
