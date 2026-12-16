import { useId, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Select } from '@aiostreams/ui/select';
import { TextInput } from '@aiostreams/ui/text-input';
import { KeyField } from '@/components/shared/key-field';
import {
  aiService,
  type AiAccount,
  AI_SERVICES,
  aiModels,
  verifyTranslation,
} from '@/lib/ai-services';

const OWN = 'own';
const OTHER = 'other';

/** Which AI service to use, or someone's own, with its model and key. */
export function AiFields({
  value: { baseUrl, model, key },
  onChange,
  language,
  example = true,
}: {
  value: AiAccount;
  onChange: (value: AiAccount) => void;
  /** To show an example in. */
  language?: string;
  /** Shows translated lines after a check. */
  example?: boolean;
}) {
  const listId = useId();
  const service = aiService(baseUrl);
  const listed = service?.models?.some((m) => m.value === model);
  // Asked for once someone gets to the model, not on every letter of a key.
  const [asked, setAsked] = useState<{ baseUrl: string; apiKey?: string }>();
  const models = useQuery({
    queryKey: ['ai-models', asked],
    queryFn: () => aiModels(asked!),
    enabled: !!asked?.baseUrl && !!(asked.apiKey || !aiService(asked.baseUrl)),
    retry: false,
    staleTime: 60_000,
  });
  const change = (part: Partial<AiAccount>) =>
    onChange({ baseUrl, model, key, ...part });

  return (
    <>
      <Select
        label="AI service"
        value={service?.baseUrl ?? OWN}
        onValueChange={(chosen) => {
          if (chosen === (service?.baseUrl ?? OWN)) return;
          // A key belongs to one service.
          const next = aiService(chosen);
          onChange({
            baseUrl: next?.baseUrl ?? '',
            model: next?.model ?? '',
            key: '',
          });
        }}
        options={[
          ...AI_SERVICES.map((s) => ({ value: s.baseUrl, label: s.name })),
          { value: OWN, label: 'Self-hosted, or another service' },
        ]}
        help={service?.note}
      />
      {!service && (
        <TextInput
          label="Address"
          placeholder="http://192.168.1.10:11434"
          value={baseUrl}
          onValueChange={(baseUrl) => change({ baseUrl })}
          help={
            <>
              Ollama uses port 11434 and LM Studio 1234. Any other service with
              OpenAI’s API works too. Use the address of the computer it runs
              on, not localhost, and let it accept connections from your
              network.
            </>
          }
        />
      )}
      {service?.models && (
        <Select
          label="Model"
          value={listed ? model : OTHER}
          onValueChange={(chosen) => {
            if (chosen !== (listed ? model : OTHER)) {
              change({ model: chosen === OTHER ? '' : chosen });
            }
          }}
          options={[
            ...service.models,
            { value: OTHER, label: 'Another model' },
          ]}
          help={
            listed ? 'A small, fast model is usually good enough.' : undefined
          }
        />
      )}
      {!listed && (
        <TextInput
          label={service?.models ? 'Name of the model' : 'Model'}
          placeholder={service ? service.model : 'gemma3:12b'}
          value={model}
          onValueChange={(model) => change({ model })}
          onFocus={() => setAsked({ baseUrl, apiKey: key.trim() || undefined })}
          list={listId}
          autoComplete="off"
          help={
            models.data?.length
              ? `Type to choose from ${models.data.length} models.`
              : service
                ? 'A small, fast model is usually good enough.'
                : 'The name as your service shows it. A larger model does better, but takes longer.'
          }
        />
      )}
      <datalist id={listId}>
        {models.data?.map((id) => (
          <option key={id} value={id} />
        ))}
      </datalist>
      <KeyField
        label="API key"
        value={key}
        onValueChange={(key) => change({ key })}
        verify={async (apiKey) => {
          const verdict = await verifyTranslation(
            { baseUrl, model, apiKey: apiKey || undefined },
            language
          );
          return verdict.ok && !example ? { ok: true } : verdict;
        }}
        scope={`${baseUrl} ${model}`}
        optional={!service}
        disabled={!baseUrl.trim() || !model.trim()}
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
            'Leave empty if it needs none. Verify also works without a key.'
          )
        }
      />
    </>
  );
}
