import { useState, useMemo, useEffect, useCallback, useRef } from 'react';
import { useMutation } from '@tanstack/react-query';
import { UserData } from '@aiostreams/core';
import { toast } from 'sonner';
import { useUserData } from '@/context/userData';
import { APIError, fetchCatalogs } from '@/lib/api';
import {
  addonOf,
  catalogKey,
  disabledPresets,
  presetOf,
  withAnchors,
  withUpstreamOrder,
} from './catalog-order';

/** Changes whenever the catalogs the addons offer could. */
function addonSetKey(presets: UserData['presets'] | undefined): string {
  return JSON.stringify(
    (presets ?? []).map((p) => [p.instanceId, p.enabled, p.options])
  );
}

/** Keeps the saved catalogs in step with what the addons offer. */
export function useCatalogList() {
  const { userData, setUserData } = useUserData();
  const [newCatalogs, setNewCatalogs] = useState<ReadonlySet<string>>(
    () => new Set()
  );
  const [upstreamKeys, setUpstreamKeys] = useState<string[]>([]);
  const addonsKey = useMemo(
    () => addonSetKey(userData.presets),
    [userData.presets]
  );
  const currentAddons = useRef(addonsKey);
  currentAddons.current = addonsKey;
  const fetchedFor = useRef<string | null>(null);
  const { mutate: fetchCatalogsData, isPending: catalogLoading } = useMutation({
    mutationFn: (currentUserData: typeof userData) =>
      fetchCatalogs(currentUserData),
    onSuccess: (catalogs, currentUserData) => {
      // Catalogs of other addons would drop every saved modification.
      if (addonSetKey(currentUserData.presets) !== currentAddons.current)
        return;
      const keys = catalogs.map(catalogKey);
      setUpstreamKeys(keys);
      const saved = currentUserData.catalogModifications ?? [];
      // A first fetch has nothing to compare against.
      if (saved.length) {
        const known = new Set(saved.map(catalogKey));
        const added = keys.filter((key) => !known.has(key));
        if (added.length)
          setNewCatalogs((current) => new Set([...current, ...added]));
      }
      setUserData((prev) => {
        const existingMods = prev.catalogModifications || [];
        const existingIds = new Set(existingMods.map(catalogKey));
        const startOff = new Set(prev.newCatalogsDisabled);
        const keepOrder = new Set(prev.upstreamCatalogOrder);
        const modifications = existingMods.map((eMod) => {
          if (eMod.id.startsWith('aiostreams.merged.')) return eMod;
          const nMod = catalogs.find(
            (c) => c.id === eMod.id && c.type === eMod.type
          );
          // Unchanged rows keep their object, so they skip re-rendering.
          if (
            nMod &&
            (nMod.addonName !== eMod.addonName ||
              nMod.type !== eMod.type ||
              nMod.hideable !== eMod.hideable ||
              nMod.genreRequired !== eMod.genreRequired ||
              nMod.searchable !== eMod.searchable)
          ) {
            return {
              ...eMod,
              addonName: nMod.addonName,
              type: nMod.type,
              hideable: nMod.hideable,
              genreRequired: nMod.genreRequired,
              searchable: nMod.searchable,
            };
          }
          return eMod;
        });
        catalogs.forEach((catalog) => {
          if (!existingIds.has(catalogKey(catalog))) {
            const addon = addonOf(catalog.id);
            const after = keepOrder.has(addon)
              ? modifications.findLastIndex((m) => addonOf(m.id) === addon)
              : -1;
            modifications.splice(
              after === -1 ? modifications.length : after + 1,
              0,
              {
                id: catalog.id,
                name: catalog.name,
                type: catalog.type,
                enabled: !startOff.has(catalog.id.split('.')[0]),
                shuffle: false,
                usePosterService: true,
                hideable: catalog.hideable,
                genreRequired: catalog.genreRequired,
                searchable: catalog.searchable,
                addonName: catalog.addonName,
              }
            );
          }
        });
        const newCatalogIds = new Set(keys);
        const mergedCatalogIds = new Set(
          (prev.mergedCatalogs || []).map((mc) => mc.id)
        );
        // A turned-off addon lists no catalogs but keeps its settings.
        const offPresets = disabledPresets(prev.presets);
        const filteredMods = modifications.filter(
          (mod) =>
            (mod.id.startsWith('aiostreams.merged.') &&
              mergedCatalogIds.has(mod.id)) ||
            newCatalogIds.has(catalogKey(mod)) ||
            offPresets.has(presetOf(mod.id))
        );
        return {
          ...prev,
          nuvioCollections: withAnchors(
            prev.nuvioCollections,
            existingMods,
            filteredMods
          ),
          catalogModifications: withUpstreamOrder(
            filteredMods,
            keepOrder,
            keys
          ),
        };
      });
    },
    onError: (error) => {
      fetchedFor.current = null;
      console.error('Error fetching catalogs:', error);
      if (error instanceof APIError) {
        toast.error((error as APIError).message);
      } else {
        toast.error('Failed to fetch catalogs');
      }
    },
  });

  const refreshCatalogs = useCallback(
    (hideToast = false) => {
      fetchCatalogsData(userData, {
        onSuccess: hideToast
          ? undefined
          : () => toast.success('Catalogs fetched successfully'),
      });
    },
    [fetchCatalogsData, userData]
  );

  useEffect(() => {
    if (!userData.presets?.length) return;
    if (fetchedFor.current === addonsKey) return;
    fetchedFor.current = addonsKey;
    fetchCatalogsData(userData);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [addonsKey]);

  return {
    loading: catalogLoading,
    fetchCatalogsData: refreshCatalogs,
    newCatalogs,
    upstreamKeys,
  };
}
