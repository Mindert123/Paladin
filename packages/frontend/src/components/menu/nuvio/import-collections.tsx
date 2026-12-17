import React from 'react';
import type { NuvioCollection } from '@aiostreams/core';
import { Button } from '@aiostreams/ui/button';
import { Checkbox } from '@aiostreams/ui/checkbox';
import { Modal } from '@aiostreams/ui/modal';
import { Textarea } from '@aiostreams/ui/textarea';
import { LuFileUp } from 'react-icons/lu';
import { toast } from 'sonner';
import { useUserData } from '@/context/userData';
import { MAX_COLLECTIONS } from '@/lib/guided-setup';
import { fromNuvioJson } from '../../../../../core/src/utils/nuvio';

const plural = (count: number, word: string) =>
  `${count} ${word}${count === 1 ? '' : 's'}`;

/** Reads collections someone made elsewhere, to change them here. */
export function ImportCollections({ onClose }: { onClose: () => void }) {
  const { userData, setUserData } = useUserData();
  const [text, setText] = React.useState('');
  const [left, setLeft] = React.useState<ReadonlySet<string>>(new Set());
  const file = React.useRef<HTMLInputElement>(null);

  const { found, error } = React.useMemo((): {
    found: NuvioCollection[];
    error?: string;
  } => {
    if (!text.trim()) return { found: [] };
    try {
      return { found: fromNuvioJson(JSON.parse(text), userData) };
    } catch (e) {
      return {
        found: [],
        error:
          e instanceof SyntaxError
            ? 'This is not JSON, or a part of it is missing.'
            : (e as Error).message,
      };
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [text]);

  const mine = userData.nuvioCollections ?? [];
  const has = (id: string) => mine.some((c) => c.id === id);
  const picked = found.filter((c) => !left.has(c.id));
  const fresh = picked.filter((c) => !has(c.id));
  const tooMany = mine.length + fresh.length > MAX_COLLECTIONS;
  const kept = new Set(
    picked.flatMap((c) =>
      c.folders.flatMap((f) =>
        f.sources.flatMap((s) =>
          'kept' in s && s.kept.provider === 'addon' ? s.kept.addonId! : []
        )
      )
    )
  );

  const add = () => {
    const updated = new Map(picked.map((c) => [c.id, c]));
    setUserData((prev) => ({
      ...prev,
      nuvioCollections: [
        ...fresh,
        ...(prev.nuvioCollections ?? []).map((c) => {
          const next = updated.get(c.id);
          // It stays where it is on the home screen.
          return next ? { ...next, pinToTop: c.pinToTop, before: c.before } : c;
        }),
      ],
    }));
    toast.success(
      picked.length === 1
        ? `${picked[0].title} is on your home screen`
        : `${picked.length} collections are on your home screen`,
      {
        action: {
          label: 'Undo',
          onClick: () =>
            setUserData((prev) => ({
              ...prev,
              nuvioCollections: userData.nuvioCollections,
            })),
        },
      }
    );
    onClose();
  };

  return (
    <Modal
      open
      onOpenChange={(open) => !open && onClose()}
      title="Import collections"
      description="From a file that Nuvio or another addon made. In Nuvio, choose Export under Collections in the settings."
      contentClass="max-w-2xl"
      footer={
        <>
          <Button intent="gray-outline" onClick={onClose}>
            Cancel
          </Button>
          <Button
            intent="primary"
            disabled={!picked.length || tooMany}
            onClick={add}
          >
            {picked.length > 1 ? `Import ${picked.length}` : 'Import'}
          </Button>
        </>
      }
    >
      <input
        ref={file}
        type="file"
        accept=".json,application/json"
        className="hidden"
        aria-label="Collections file"
        onChange={async (e) => {
          const input = e.currentTarget;
          const chosen = input.files?.[0];
          if (chosen) setText(await chosen.text());
          // So the same file can be chosen again.
          input.value = '';
        }}
      />
      <Button
        className="w-full"
        intent="gray-outline"
        leftIcon={<LuFileUp />}
        onClick={() => file.current?.click()}
      >
        Choose a file
      </Button>
      <Textarea
        label="Or paste the JSON"
        size={found.length ? 'sm' : 'md'}
        className="font-mono text-xs"
        spellCheck={false}
        value={text}
        error={error}
        onValueChange={(next) => {
          setText(next);
          setLeft(new Set());
        }}
      />
      {found.length > 0 && (
        <ul className="max-h-[35dvh] space-y-2 overflow-y-auto">
          {found.map((c) => (
            <li key={c.id} className="rounded-lg border px-3 py-2">
              <Checkbox
                label={c.title}
                help={[
                  plural(c.folders.length, 'folder'),
                  has(c.id) && 'replaces the one you have',
                ]
                  .filter(Boolean)
                  .join(', ')}
                value={!left.has(c.id)}
                onValueChange={(on) =>
                  setLeft((before) => {
                    const next = new Set(before);
                    if (on) next.delete(c.id);
                    else next.add(c.id);
                    return next;
                  })
                }
              />
            </li>
          ))}
        </ul>
      )}
      {tooMany && (
        <p className="text-sm text-amber-300">
          There is room for {MAX_COLLECTIONS} collections. Leave some out.
        </p>
      )}
      {kept.size > 0 && (
        <p className="text-sm text-[--muted]">
          Some rows come from {plural(kept.size, 'other addon')} (
          {[...kept].slice(0, 5).join(', ')}
          {kept.size > 5 && ', …'}). They go back to Nuvio as they were, and
          show there as long as that addon is installed in Nuvio.
        </p>
      )}
    </Modal>
  );
}
