import type { UserData } from '@aiostreams/core';
import { Alert } from '@aiostreams/ui/alert';
import { Button } from '@aiostreams/ui/button';
import { Combobox } from '@aiostreams/ui/combobox';
import { Select } from '@aiostreams/ui/select';
import { Switch } from '@aiostreams/ui/switch';
import { SettingsCard } from '@/components/shared/settings-card';
import { AiFields } from '@/components/shared/ai-fields';
import { useMenu } from '@/context/menu';
import { useStatus } from '@/context/status';
import { useUserData } from '@/context/userData';
import { AI_SERVICES } from '@/lib/ai-services';
import { LANGUAGES } from '../../../../../core/src/utils/language-list';

type Settings = NonNullable<UserData['subtitleTranslation']>;
type Language = NonNullable<Settings['languages']>[number];

const NOT_A_LANGUAGE = ['Dual Audio', 'Dubbed', 'Multi', 'Original', 'Unknown'];
const MAX_LANGUAGES = 5;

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
        description="When there is no subtitle in your language, you get one translated from another language. It is made from subtitles found online, so not from the ones Nuvio calls “Built-in”, which are inside the video."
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
            help={`The languages to translate into, up to ${MAX_LANGUAGES}. Nuvio hides a language when “Show Only Preferred Languages” is on and it isn’t one of your two there.`}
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
        {settings.enabled && !languages.length && (
          <Alert
            intent="warning"
            title="Choose a language first"
            description="Until then nothing is translated."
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
            description="You use your own account, so the service may charge you for it. An AI on your own computer is free."
          >
            <AiFields
              value={{
                baseUrl: settings.baseUrl ?? '',
                model: settings.model ?? '',
                key: userData.subtitleTranslationKey ?? '',
              }}
              onChange={({ baseUrl, model, key }) =>
                setUserData((prev) => ({
                  ...prev,
                  subtitleTranslation: {
                    ...prev.subtitleTranslation,
                    baseUrl,
                    model,
                  },
                  subtitleTranslationKey: key || undefined,
                }))
              }
              language={languages[0]}
            />
            <Switch
              label="Add a second key"
              help="Free plans have a limit. Once the first reaches it, the second takes over until the first can go on."
              side="right"
              value={!!settings.backup}
              onValueChange={(on) =>
                setUserData((prev) => ({
                  ...prev,
                  subtitleTranslation: {
                    ...prev.subtitleTranslation,
                    backup: on
                      ? {
                          baseUrl: settings.baseUrl ?? '',
                          model: settings.model ?? '',
                        }
                      : undefined,
                  },
                  subtitleTranslationBackupKey: undefined,
                }))
              }
            />
            {settings.backup && (
              <>
                <p className="text-sm text-[--muted]">
                  This can be a key of another service too, which is the surest
                  way to get more. Google counts all keys of one project as one,
                  and some services allow one free account per person.
                </p>
                <AiFields
                  value={{
                    ...settings.backup,
                    key: userData.subtitleTranslationBackupKey ?? '',
                  }}
                  onChange={({ baseUrl, model, key }) =>
                    setUserData((prev) => ({
                      ...prev,
                      subtitleTranslation: {
                        ...prev.subtitleTranslation,
                        backup: { baseUrl, model },
                      },
                      subtitleTranslationBackupKey: key || undefined,
                    }))
                  }
                  language={languages[0]}
                />
              </>
            )}
          </SettingsCard>

          <SettingsCard
            title="How it translates"
            description="Finished translations are kept for a year in Paladin’s own database."
          >
            <Switch
              label="Use translations that are there already"
              help="Looks in the database of this Paladin first. If anyone here had the film or episode translated into your language, you get that one at once and for free. If not, it is translated and kept for the others. When off, it is always translated with your own AI service."
              side="right"
              value={settings.shared !== false}
              onValueChange={(shared) => set({ shared })}
            />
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
              help="Each is translated from a different subtitle. Choose 2 when the one you get is out of sync."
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
