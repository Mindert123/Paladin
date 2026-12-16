import type { UserData } from '@aiostreams/core';
import type { KeyVerdict } from '@/components/shared/key-field';
import { api } from './api';

interface AiService {
  name: string;
  baseUrl: string;
  /** Small and fast. Someone can fill in another. */
  model: string;
  /** The few worth choosing from, where the service lists many. */
  models?: { value: string; label: string }[];
  /** Where to get a key. */
  keys: string;
  note?: string;
}

/** All of them take requests the way OpenAI does. */
export const AI_SERVICES: AiService[] = [
  {
    name: 'Google Gemini',
    baseUrl: 'https://generativelanguage.googleapis.com/v1beta/openai',
    model: 'gemini-3.5-flash-lite',
    models: [
      { value: 'gemini-3.5-flash-lite', label: '3.5 Flash-Lite (fastest)' },
      { value: 'gemini-3.1-flash-lite', label: '3.1 Flash-Lite' },
      { value: 'gemini-3.6-flash', label: '3.6 Flash' },
      { value: 'gemini-3.8-flash', label: '3.8 Flash (can be slow)' },
    ],
    keys: 'https://aistudio.google.com/app/api-keys',
    note: 'Has a free plan with a daily limit.',
  },
  {
    name: 'OpenAI',
    baseUrl: 'https://api.openai.com/v1',
    model: 'gpt-6-luna',
    keys: 'https://platform.openai.com/api-keys',
  },
  {
    name: 'Anthropic Claude',
    baseUrl: 'https://api.anthropic.com/v1',
    model: 'claude-haiku-5-5',
    keys: 'https://platform.claude.com/settings/keys',
  },
  {
    name: 'DeepSeek',
    baseUrl: 'https://api.deepseek.com/v1',
    model: 'deepseek-flash',
    keys: 'https://platform.deepseek.com/api_keys',
  },
  {
    name: 'xAI Grok',
    baseUrl: 'https://api.x.ai/v1',
    model: 'grok-4.20-0309-non-reasoning',
    keys: 'https://console.x.ai',
  },
  {
    name: 'Mistral',
    baseUrl: 'https://api.mistral.ai/v1',
    model: 'mistral-small-latest',
    keys: 'https://console.mistral.ai/api-keys',
  },
  {
    name: 'Qwen (Alibaba Cloud)',
    baseUrl: 'https://dashscope-intl.aliyuncs.com/compatible-mode/v1',
    model: 'qwen3.8-flash',
    keys: 'https://modelstudio.console.alibabacloud.com/?tab=playground#/api-key',
  },
  {
    name: 'Kimi (Moonshot AI)',
    baseUrl: 'https://api.moonshot.ai/v1',
    model: 'kimi-k3.1-pro',
    keys: 'https://platform.kimi.ai/console/api-keys',
  },
  {
    name: 'GLM (Z.AI)',
    baseUrl: 'https://api.z.ai/api/paas/v4',
    model: 'glm-5.3-flash',
    keys: 'https://z.ai/manage-apikey/apikey-list',
  },
  {
    name: 'MiniMax',
    baseUrl: 'https://api.minimax.io/v1',
    model: 'MiniMax-M3.1-Flash',
    keys: 'https://platform.minimax.io/user-center/basic-information/interface-key',
  },
  {
    name: 'Cohere',
    baseUrl: 'https://api.cohere.ai/compatibility/v1',
    model: 'command-a-plus-05-2026',
    keys: 'https://dashboard.cohere.com/api-keys',
  },
  {
    name: 'OpenRouter',
    baseUrl: 'https://openrouter.ai/api/v1',
    model: 'google/gemini-3.5-flash-lite',
    keys: 'https://openrouter.ai/settings/keys',
    note: 'One account for the models of nearly every company.',
  },
  {
    name: 'Groq',
    baseUrl: 'https://api.groq.com/openai/v1',
    model: 'openai/gpt-oss-120b',
    keys: 'https://console.groq.com/keys',
  },
  {
    name: 'Cerebras',
    baseUrl: 'https://api.cerebras.ai/v1',
    model: 'gpt-oss-120b',
    keys: 'https://cloud.cerebras.ai',
  },
  {
    name: 'Together AI',
    baseUrl: 'https://api.together.ai/v1',
    model: 'deepseek-ai/DeepSeek-V4.1-Flash',
    keys: 'https://api.together.ai/settings/api-keys',
  },
  {
    name: 'Hugging Face',
    baseUrl: 'https://router.huggingface.co/v1',
    model: 'deepseek-ai/DeepSeek-V4.1-Flash',
    keys: 'https://huggingface.co/settings/tokens',
  },
];

/** The service at an address, or none when it is someone's own. */
export const aiService = (baseUrl?: string) =>
  AI_SERVICES.find((s) => s.baseUrl === baseUrl);

/** An account with one of them, as the forms have it. */
export interface AiAccount {
  baseUrl: string;
  model: string;
  key: string;
  backup?: Omit<AiAccount, 'backup'>;
}

/** The account a setup has, or the first service to start with. */
export const aiOf = ({
  subtitleTranslation: ai,
  subtitleTranslationKey,
  subtitleTranslationBackupKey,
}: UserData): AiAccount => ({
  // Empty is one's own, with the address still to fill in.
  baseUrl: ai?.baseUrl ?? AI_SERVICES[0].baseUrl,
  model: ai?.model ?? AI_SERVICES[0].model,
  key: subtitleTranslationKey ?? '',
  ...(ai?.backup && {
    backup: { ...ai.backup, key: subtitleTranslationBackupKey ?? '' },
  }),
});

/** What is still missing before it can be used. */
export const aiMissing = (ai: {
  baseUrl: string;
  model: string;
  key: string;
}): string | undefined =>
  aiService(ai.baseUrl)
    ? ai.key.trim()
      ? ai.model.trim()
        ? undefined
        : 'a model'
      : 'an AI key'
    : !/^https?:\/\/./i.test(ai.baseUrl.trim())
      ? 'an address that starts with http'
      : ai.model.trim()
        ? undefined
        : 'a model';

const NO_TEXT =
  /embed|image|imagen|dall-e|tts|audio|speech|whisper|transcribe|realtime|live|moderation|rerank|ocr|sora|veo/i;

/** What the service has, without the models that make pictures or sound. */
export const aiModels = async (service: { baseUrl: string; apiKey?: string }) =>
  (await api<string[]>('POST /subtitles/models', { body: service })).filter(
    (id) => !NO_TEXT.test(id)
  );

/** Has the service translate a few lines, to show that and how well it works. */
export async function verifyTranslation(
  service: { baseUrl: string; model: string; apiKey?: string },
  language = 'Dutch'
): Promise<KeyVerdict> {
  if (!URL.canParse(service.baseUrl.trim())) {
    return { ok: false, error: 'The address has to start with http://' };
  }
  return api<KeyVerdict>('POST /subtitles/test', {
    body: { ...service, language },
  });
}
