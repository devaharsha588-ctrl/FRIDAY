import { getProviderConfig } from "@/lib/ai/config";
import type { AIMessage } from "@/lib/ai/types";
import {
  envValue,
  hasEnvValue,
  openAICompatibleChat,
  openAICompatibleStream,
  type AIProvider,
  type AIProviderOptions,
} from "@/lib/ai/provider";

const endpoint = "https://api.openai.com/v1/chat/completions";

export class OpenAIProvider implements AIProvider {
  name = "openai" as const;
  label = "OpenAI";

  getConfig() {
    return getProviderConfig("openai");
  }

  async available() {
    return hasEnvValue("OPENAI_API_KEY");
  }

  async chat(messages: AIMessage[], options?: AIProviderOptions) {
    const config = this.getConfig();

    return openAICompatibleChat({
      apiKey: envValue("OPENAI_API_KEY"),
      endpoint,
      messages,
      model: config.model,
      options,
      provider: this.name,
    });
  }

  stream(messages: AIMessage[], options?: AIProviderOptions) {
    const config = this.getConfig();

    return openAICompatibleStream({
      apiKey: envValue("OPENAI_API_KEY"),
      endpoint,
      messages,
      model: config.model,
      options,
      provider: this.name,
    });
  }
}
