import type { UserData } from '@aiostreams/core';
import { Alert } from '@aiostreams/ui/alert';
import { Button } from '@aiostreams/ui/button';
import { Combobox } from '@aiostreams/ui/combobox';
import { Select } from '@aiostreams/ui/select';
import { Switch } from '@aiostreams/ui/switch';
import { TextInput } from '@aiostreams/ui/text-input';
import { SettingsCard } from '@/components/shared/settings-card';
import { KeyField } from '@/components/shared/key-field';
import { useMenu } from '@/context/menu';
import { useStatus } from '@/context/status';
import { useUserData } from '@/context/userData';
import { AI_SERVICES, verifyTranslation } from '@/lib/ai-services';
import { LANGUAGES } from '../../../../../core/src/utils/language-list';

type Settings = NonNullable<UserData['subtitleTranslation']>;
type Language = NonNullable<Settings['languages']>[number];

const NOT_A_LANGUAGE = ['Dual Audio', 'Dubbed', 'Multi', 'Original', 'Unknown'];
const MAX_LANGUAGES = 5;

const OTHER = 'other';

export function Subtitles() {
  const { userData, setUserData } = useUserData();
  const { status } = useStatus();
  const { setPage } = useMenu();

  const settings: Settings = userData.subtitleTranslation ?? {};
  const set = (change: Partial<Settings>) =>
    setUserData((prev) => ({
      ...prev,
      subtitleTranslation: { ...prev.subtitleTranslation, ...change },
    }));
  const service = AI_SERVICES.find((s) => s.baseUrl === settings.baseUrl);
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
              baseUrl: settings.baseUrl ?? AI_SERVICES[0].baseUrl,
              model: settings.model ?? AI_SERVICES[0].model,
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
                const next = AI_SERVICES.find((s) => s.name === name);
                // A key belongs to one service.
                setUserData((prev) => ({
                  ...prev,
                  subtitleTranslationKey: undefined,
                }));
                set({ baseUrl: next?.baseUrl ?? '', model: next?.model ?? '' });
              }}
              options={[
                ...AI_SERVICES.map((s) => ({ value: s.name, label: s.name })),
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
            <TextInput
              label="Model"
              value={settings.model ?? ''}
              onValueChange={(model) => set({ model })}
              help="A small, fast model is usually good enough for subtitles."
            />
            <KeyField
              verify={(apiKey) =>
                verifyTranslation(
                  {
                    baseUrl: settings.baseUrl,
                    model: settings.model,
                    apiKey: apiKey || undefined,
                  },
                  languages[0]
                )
              }
              scope={`${settings.baseUrl} ${settings.model}`}
              optional={!service}
              disabled={!settings.baseUrl || !settings.model}
              label="API key"
              value={userData.subtitleTranslationKey}
              onValueChange={(value) =>
                setUserData((prev) => ({
                  ...prev,
                  subtitleTranslationKey: value || undefined,
                }))
              }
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
