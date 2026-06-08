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

const endpoint = "https://api.x.ai/v1/chat/completions";

export class GrokProvider implements AIProvider {
  name = "grok" as const;
  label = "Grok";

  getConfig() {
    return getProviderConfig("grok");
  }

  async available() {
    return hasEnvValue("GROK_API_KEY");
  }

  async chat(messages: AIMessage[], options?: AIProviderOptions) {
    const config = this.getConfig();

    return openAICompatibleChat({
      apiKey: envValue("GROK_API_KEY"),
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
      apiKey: envValue("GROK_API_KEY"),
      endpoint,
      messages,
      model: config.model,
      options,
      provider: this.name,
    });
  }
}
