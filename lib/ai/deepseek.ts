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

const endpoint = "https://api.deepseek.com/chat/completions";

export class DeepSeekProvider implements AIProvider {
  name = "deepseek" as const;
  label = "DeepSeek";

  getConfig() {
    return getProviderConfig("deepseek");
  }

  async available() {
    return hasEnvValue("DEEPSEEK_API_KEY");
  }

  async chat(messages: AIMessage[], options?: AIProviderOptions) {
    const config = this.getConfig();

    return openAICompatibleChat({
      apiKey: envValue("DEEPSEEK_API_KEY"),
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
      apiKey: envValue("DEEPSEEK_API_KEY"),
      endpoint,
      messages,
      model: config.model,
      options,
      provider: this.name,
    });
  }
}
