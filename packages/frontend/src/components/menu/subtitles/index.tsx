import { useState } from 'react';
import type { UserData } from '@aiostreams/core';
import { Alert } from '@aiostreams/ui/alert';
import { Button } from '@aiostreams/ui/button';
import { Combobox } from '@aiostreams/ui/combobox';
import { PasswordInput } from '@aiostreams/ui/password-input';
import { Select } from '@aiostreams/ui/select';
import { Switch } from '@aiostreams/ui/switch';
import { TextInput } from '@aiostreams/ui/text-input';
import { SettingsCard } from '@/components/shared/settings-card';
import {
  EndpointTestSummary,
  type EndpointTestResult,
} from '@/components/shared/template-option';
import { useMenu } from '@/context/menu';
import { useStatus } from '@/context/status';
import { useUserData } from '@/context/userData';
import { api } from '@/lib/api';
import { LANGUAGES } from '../../../../../core/src/utils/language-list';

type Settings = NonNullable<UserData['subtitleTranslation']>;
type Language = NonNullable<Settings['languages']>[number];

const NOT_A_LANGUAGE = ['Dual Audio', 'Dubbed', 'Multi', 'Original', 'Unknown'];
const MAX_LANGUAGES = 5;

/** All of them take requests the way OpenAI does. */
const SERVICES = [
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
const OTHER = 'other';

export function Subtitles() {
  const { userData, setUserData } = useUserData();
  const { status } = useStatus();
  const { setPage } = useMenu();
  const [testing, setTesting] = useState(false);
  const [result, setResult] = useState<EndpointTestResult | null>(null);

  const settings: Settings = userData.subtitleTranslation ?? {};
  const set = (change: Partial<Settings>) => {
    setResult(null);
    setUserData((prev) => ({
      ...prev,
      subtitleTranslation: { ...prev.subtitleTranslation, ...change },
    }));
  };
  const service = SERVICES.find((s) => s.baseUrl === settings.baseUrl);
  const languages = settings.languages ?? [];

  // A custom addon may bring subtitles too, which can't be told from here.
  const hasSubtitles = userData.presets.some(
    (preset) =>
      preset.enabled &&
      (preset.type === 'custom' ||
        status?.settings.presets
          .find((p) => p.ID === preset.type)
          ?.SUPPORTED_RESOURCES?.includes('subtitles'))
  );

  const test = async () => {
    const language = languages[0] ?? 'Dutch';
    setTesting(true);
    setResult(null);
    try {
      const answer = await api<
        { ok: true; text: string } | { ok: false; error: string }
      >('POST /subtitles/test', {
        body: {
          baseUrl: settings.baseUrl,
          apiKey: userData.subtitleTranslationKey,
          model: settings.model,
          language,
        },
      });
      setResult(
        answer.ok
          ? {
              ok: true,
              title: 'It works',
              description: `“Good evening. Nice to see you again.” in ${language}: ${answer.text}`,
            }
          : {
              ok: false,
              title: 'It did not work',
              description: answer.error,
            }
      );
    } catch (error) {
      setResult({
        ok: false,
        title: 'It did not work',
        description: error instanceof Error ? error.message : String(error),
      });
    } finally {
      setTesting(false);
    }
  };

  return (
    <>
      <SettingsCard
        id="subtitleTranslation"
        title="AI translation"
        description="When there is no subtitle in your language, you get one translated from another language."
      >
        <Switch
          label="Translate subtitles"
          side="right"
          value={!!settings.enabled}
          onValueChange={(enabled) =>
            set({
              enabled,
              baseUrl: settings.baseUrl ?? SERVICES[0].baseUrl,
              model: settings.model ?? SERVICES[0].model,
            })
          }
        />
        {settings.enabled && (
          <Combobox
            label="Your languages"
            help={`Up to ${MAX_LANGUAGES}.`}
            multiple
            emptyMessage="No such language"
            placeholder="Choose a language"
            value={languages}
            onValueChange={(value) =>
              set({ languages: value.slice(0, MAX_LANGUAGES) as Language[] })
            }
            options={LANGUAGES.filter((l) => !NOT_A_LANGUAGE.includes(l)).map(
              (l) => ({ value: l, label: l, textValue: l })
            )}
          />
        )}
        {settings.enabled && !hasSubtitles && (
          <Alert
            intent="warning"
            title="You have no subtitle addon yet"
            description={
              <div className="space-y-3">
                <p>
                  Paladin translates the subtitles your addons find. Add one,
                  such as OpenSubtitles, to have something to translate from.
                </p>
                <Button
                  size="sm"
                  intent="gray-outline"
                  onClick={() => setPage('addons', 'marketplace')}
                >
                  Browse addons
                </Button>
              </div>
            }
          />
        )}
      </SettingsCard>

      {settings.enabled && (
        <>
          <SettingsCard
            title="AI service"
            description="You use your own account, so the service may charge you for it."
          >
            <Select
              label="Service"
              value={service?.name ?? OTHER}
              onValueChange={(name) => {
                const next = SERVICES.find((s) => s.name === name);
                // A key belongs to one service.
                setUserData((prev) => ({
                  ...prev,
                  subtitleTranslationKey: undefined,
                }));
                set({ baseUrl: next?.baseUrl ?? '', model: next?.model ?? '' });
              }}
              options={[
                ...SERVICES.map((s) => ({ value: s.name, label: s.name })),
                { value: OTHER, label: 'Another service' },
              ]}
              help={service?.note}
            />
            {!service && (
              <TextInput
                label="Address"
                placeholder="http://192.168.1.10:11434/v1"
                value={settings.baseUrl ?? ''}
                onValueChange={(baseUrl) => set({ baseUrl })}
                help="Any service with OpenAI's API, such as DeepSeek, or Ollama on your own network. Often ends in /v1."
              />
            )}
            <PasswordInput
              autoComplete="new-password"
              label="API key"
              value={userData.subtitleTranslationKey ?? ''}
              onValueChange={(value) => {
                setResult(null);
                setUserData((prev) => ({
                  ...prev,
                  subtitleTranslationKey: value || undefined,
                }));
              }}
              help={
                service ? (
                  <a
                    href={service.keys}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-[--brand] hover:underline"
                  >
                    Get a key from {service.name}
                  </a>
                ) : (
                  'Leave empty if the service needs none.'
                )
              }
            />
            <TextInput
              label="Model"
              value={settings.model ?? ''}
              onValueChange={(model) => set({ model })}
              help="A small, fast model is usually good enough for subtitles."
            />
            <Button
              intent="gray-outline"
              onClick={test}
              loading={testing}
              disabled={
                !settings.baseUrl ||
                !settings.model ||
                (!!service && !userData.subtitleTranslationKey)
              }
            >
              Test
            </Button>
            {result && <EndpointTestSummary result={result} />}
          </SettingsCard>

          <SettingsCard title="How it translates">
            <Switch
              label="Prepare the next episode"
              help="While you watch an episode with a translated subtitle, the next one is translated ahead of time."
              side="right"
              value={settings.nextEpisode !== false}
              onValueChange={(nextEpisode) => set({ nextEpisode })}
            />
            <Switch
              label="Send the whole film or episode at once"
              help="One request instead of one per 100 lines. Names and tone stay more alike and you use fewer requests, but it takes longer to finish and needs a model that can give long answers."
              side="right"
              value={!!settings.whole}
              onValueChange={(whole) => set({ whole })}
            />
            <Switch
              label="Always offer a translation"
              help="Also when there already is a subtitle in your language. Nuvio may load these in the background by itself, which uses your account."
              side="right"
              value={!!settings.always}
              onValueChange={(always) => set({ always })}
            />
            <Select
              label="Choices per language"
              help="Each is translated from a different subtitle, for when one is out of sync."
              value={String(settings.choices ?? 1)}
              onValueChange={(value) => set({ choices: Number(value) })}
              options={['1', '2', '3'].map((n) => ({ value: n, label: n }))}
            />
          </SettingsCard>
        </>
      )}
    </>
  );
}
