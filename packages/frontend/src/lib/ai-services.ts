import type { KeyVerdict } from '@/components/shared/key-field';
import { api } from './api';

/** All of them take requests the way OpenAI does. */
export const AI_SERVICES = [
  {
    name: 'Google Gemini',
    baseUrl: 'https://generativelanguage.googleapis.com/v1beta/openai',
    model: 'gemini-flash-lite-latest',
    keys: 'https://aistudio.google.com/app/api-keys',
    note: 'Has a free plan with a daily limit.',
  },
  {
    name: 'OpenAI',
    baseUrl: 'https://api.openai.com/v1',
    model: 'gpt-5.4-mini',
    keys: 'https://platform.openai.com/api-keys',
  },
  {
    name: 'Anthropic Claude',
    baseUrl: 'https://api.anthropic.com/v1',
    model: 'claude-haiku-5-5',
    keys: 'https://platform.claude.com/settings/keys',
  },
  {
    name: 'OpenRouter',
    baseUrl: 'https://openrouter.ai/api/v1',
    model: 'google/gemini-3.5-flash-lite',
    keys: 'https://openrouter.ai/settings/keys',
  },
  {
    name: 'Mistral',
    baseUrl: 'https://api.mistral.ai/v1',
    model: 'mistral-small-latest',
    keys: 'https://console.mistral.ai/api-keys',
  },
];

/** Has the service translate a line, which shows that all of it works. */
export async function verifyTranslation(
  service: { baseUrl?: string; model?: string; apiKey?: string },
  language = 'Dutch'
): Promise<KeyVerdict> {
  const answer = await api<
    { ok: true; text: string } | { ok: false; error: string }
  >('POST /subtitles/test', { body: { ...service, language } });
  return answer.ok
    ? {
        ok: true,
        note: `“Good evening. Nice to see you again.” in ${language}: ${answer.text}`,
      }
    : answer;
}
