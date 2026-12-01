import { Link, Stack } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  FlatList,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';

import { MediaArt } from '@/components/MediaArt';
import { colors, radii, spacing, typography } from '@/constants/theme';
import { useAppState } from '@/context/AppState';
import { ApiError } from '@/services/api';
import { getMediaSync, mediaService } from '@/services/mediaService';
import type { ListKind, MediaItem, MediaList, MediaType } from '@/types';

const LIST_META: Record<
  ListKind,
  { short: string; searchType: MediaType | 'all'; hint: string }
> = {
  movie: {
    short: 'Movies',
    searchType: 'movie',
    hint: 'Search movies to add',
  },
  show: {
    short: 'Shows',
    searchType: 'show',
    hint: 'Search shows to add',
  },
  book: {
    short: 'Books',
    searchType: 'book',
    hint: 'Search books to add',
  },
  music: {
    short: 'Music',
    searchType: 'music',
    hint: 'Search music to add',
  },
  custom: {
    short: 'Custom',
    searchType: 'all',
    hint: 'Search any title to add',
  },
};

export default function ListsScreen() {
  const { lists, addToList, removeFromList, createList, renameList, deleteList } = useAppState();
  const ordered = useMemo(
    () =>
      [...lists].sort((a, b) => {
        const order: ListKind[] = ['movie', 'show', 'book', 'music', 'custom'];
        const byKind = order.indexOf(a.kind) - order.indexOf(b.kind);
        if (byKind !== 0) return byKind;
        return a.name.localeCompare(b.name);
      }),
    [lists],
  );
  const [selectedId, setSelectedId] = useState(ordered[0]?.id);
  const [resolved, setResolved] = useState<Record<string, MediaItem | null>>({});
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<MediaItem[]>([]);
  const [searching, setSearching] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [newListName, setNewListName] = useState('');
  const [creating, setCreating] = useState(false);
  const [renaming, setRenaming] = useState(false);
  const [renameValue, setRenameValue] = useState('');

  useEffect(() => {
    if (!ordered.some((list) => list.id === selectedId)) {
      setSelectedId(ordered[0]?.id);
    }
  }, [ordered, selectedId]);

  const selected = ordered.find((list) => list.id === selectedId) ?? ordered[0];
  const meta = selected ? LIST_META[selected.kind] : LIST_META.movie;

  const items = useMemo(() => {
    if (!selected) return [];
    return (selected.mediaIds ?? []).map((id) => {
      const sync = getMediaSync(id) ?? resolved[id] ?? null;
      return { id, media: sync };
    });
  }, [selected, resolved]);

  useEffect(() => {
    setQuery('');
    setResults([]);
  }, [selectedId]);

  useEffect(() => {
    if (!selected) return;
    for (const id of selected.mediaIds ?? []) {
      if (getMediaSync(id) || resolved[id] !== undefined) continue;
      void mediaService.getById(id).then((media) => {
        setResolved((prev) => ({ ...prev, [id]: media }));
      });
    }
  }, [selected, resolved]);

  useEffect(() => {
    const trimmed = query.trim();
    if (trimmed.length < 2) {
      setResults([]);
      setSearching(false);
      return;
    }
    let cancelled = false;
    setSearching(true);
    const timer = setTimeout(() => {
      void (async () => {
        try {
          let found: MediaItem[] = [];
          if (meta.searchType === 'all') {
            found = await mediaService.search({ query: trimmed });
          } else {
            found = await mediaService.search({ query: trimmed, type: meta.searchType });
          }
          if (!cancelled) setResults(found.slice(0, 12));
        } finally {
          if (!cancelled) setSearching(false);
        }
      })();
    }, 200);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [query, meta.searchType]);

  const showToast = (message: string) => {
    setToast(message);
    setTimeout(() => setToast(null), 2000);
  };

  const onAdd = async (media: MediaItem) => {
    if (!selected) return;
    setBusyId(media.id);
    try {
      const result = await addToList(media, selected.id);
      showToast(result.added ? `Added to ${result.list.name}` : `Already on ${result.list.name}`);
      setQuery('');
      setResults([]);
    } catch (error) {
      showToast(error instanceof ApiError ? error.message : 'Could not add');
    } finally {
      setBusyId(null);
    }
  };

  const onRemove = (list: MediaList, mediaId: string, title: string) => {
    Alert.alert('Remove from list', `Remove “${title}” from ${list.name}?`, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Remove',
        style: 'destructive',
        onPress: () => void removeFromList(mediaId, list.id),
      },
    ]);
  };

  const onCreateList = async () => {
    const name = newListName.trim();
    if (name.length < 1) return;
    setCreating(true);
    try {
      const list = await createList(name);
      setNewListName('');
      setSelectedId(list.id);
      showToast(`Created “${list.name}”`);
    } catch (error) {
      showToast(error instanceof ApiError ? error.message : 'Could not create list');
    } finally {
      setCreating(false);
    }
  };

  const startRename = () => {
    if (!selected || selected.isDefault || selected.kind !== 'custom') return;
    setRenameValue(selected.name);
    setRenaming(true);
  };

  const saveRename = async () => {
    if (!selected) return;
    const name = renameValue.trim();
    if (!name) return;
    try {
      const list = await renameList(selected.id, name);
      setRenaming(false);
      showToast(`Renamed to “${list.name}”`);
    } catch (error) {
      showToast(error instanceof ApiError ? error.message : 'Could not rename');
    }
  };

  const onDeleteSelected = () => {
    if (!selected || selected.isDefault || selected.kind !== 'custom') return;
    Alert.alert('Delete list', `Delete “${selected.name}”? Titles on it will be removed from this list only.`, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: () => {
          void deleteList(selected.id)
            .then(() => showToast('List deleted'))
            .catch((error: unknown) => {
              showToast(error instanceof ApiError ? error.message : 'Could not delete');
            });
        },
      },
    ]);
  };

  const header = (
    <View style={styles.header}>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.segment}
      >
        {ordered.map((list) => {
          const active = list.id === selected?.id;
          const label = list.kind === 'custom' ? list.name : (LIST_META[list.kind]?.short ?? list.name);
          return (
            <Pressable
              key={list.id}
              onPress={() => setSelectedId(list.id)}
              style={[styles.segmentBtn, active && styles.segmentBtnActive]}
              accessibilityRole="button"
              accessibilityState={{ selected: active }}
            >
              <Text style={[styles.segmentLabel, active && styles.segmentLabelActive]} numberOfLines={1}>
                {label}
              </Text>
              <Text style={[styles.segmentCount, active && styles.segmentCountActive]}>
                {list.mediaIds.length}
              </Text>
            </Pressable>
          );
        })}
      </ScrollView>

      <View style={styles.createRow}>
        <TextInput
          value={newListName}
          onChangeText={setNewListName}
          placeholder="New list name…"
          placeholderTextColor={colors.textMuted}
          style={styles.createInput}
          maxLength={60}
          autoCorrect={false}
        />
        <Pressable
          style={[styles.createBtn, (!newListName.trim() || creating) && styles.createBtnDisabled]}
          disabled={!newListName.trim() || creating}
          onPress={() => void onCreateList()}
        >
          <Text style={styles.createBtnText}>{creating ? '…' : 'Create'}</Text>
        </Pressable>
      </View>

      <View style={styles.titleRow}>
        {renaming ? (
          <View style={styles.renameRow}>
            <TextInput
              value={renameValue}
              onChangeText={setRenameValue}
              style={styles.renameInput}
              maxLength={60}
              autoFocus
            />
            <Pressable onPress={() => void saveRename()} hitSlop={8}>
              <Text style={styles.actionLink}>Save</Text>
            </Pressable>
            <Pressable onPress={() => setRenaming(false)} hitSlop={8}>
              <Text style={styles.actionMuted}>Cancel</Text>
            </Pressable>
          </View>
        ) : (
          <>
            <Text style={styles.listTitle}>{selected?.name ?? 'Lists'}</Text>
            {selected && !selected.isDefault && selected.kind === 'custom' ? (
              <View style={styles.titleActions}>
                <Pressable onPress={startRename} hitSlop={8}>
                  <Text style={styles.actionLink}>Rename</Text>
                </Pressable>
                <Pressable onPress={onDeleteSelected} hitSlop={8}>
                  <Text style={styles.actionDanger}>Delete</Text>
                </Pressable>
              </View>
            ) : null}
          </>
        )}
      </View>
      <Text style={styles.hint}>{meta.hint}</Text>

      <TextInput
        value={query}
        onChangeText={setQuery}
        placeholder={meta.hint}
        placeholderTextColor={colors.textMuted}
        style={styles.search}
        autoCorrect={false}
        autoCapitalize="none"
        returnKeyType="search"
      />

      {searching ? (
        <ActivityIndicator color={colors.accent} style={{ marginVertical: spacing.md }} />
      ) : null}

      {results.length > 0 ? (
        <View style={styles.results}>
          {results.map((item) => {
            const already = selected?.mediaIds.includes(item.id);
            return (
              <View key={item.id} style={styles.resultRow}>
                <MediaArt media={item} size={44} />
                <View style={styles.resultMeta}>
                  <Text style={styles.resultTitle} numberOfLines={1}>
                    {item.title}
                  </Text>
                  <Text style={styles.resultSub} numberOfLines={1}>
                    {item.subtitle}
                    {item.year ? ` · ${item.year}` : ''}
                  </Text>
                </View>
                <Pressable
                  style={[styles.addBtn, already && styles.addBtnDone]}
                  disabled={busyId === item.id || already}
                  onPress={() => void onAdd(item)}
                >
                  <Text style={[styles.addBtnText, already && styles.addBtnTextDone]}>
                    {already ? 'Added' : busyId === item.id ? '…' : 'Add'}
                  </Text>
                </Pressable>
              </View>
            );
          })}
        </View>
      ) : null}

      {toast ? <Text style={styles.toast}>{toast}</Text> : null}

      <Text style={styles.sectionLabel}>
        On this list · {selected?.mediaIds.length ?? 0}
      </Text>
    </View>
  );

  return (
    <>
      <Stack.Screen options={{ title: 'Lists' }} />
      <FlatList
        style={styles.screen}
        data={items}
        keyExtractor={(item) => item.id}
        ListHeaderComponent={header}
        contentContainerStyle={styles.list}
        ListEmptyComponent={
          <Text style={styles.empty}>
            Nothing here yet. Search above to add titles to this list.
          </Text>
        }
        renderItem={({ item }) => {
          const media = item.media;
          if (!media) {
            return (
              <View style={styles.row}>
                <Text style={styles.missing}>{item.id}</Text>
              </View>
            );
          }
          return (
            <View style={styles.row}>
              <Link href={`/media/${media.type}/${media.id}`} asChild>
                <Pressable style={styles.rowMain}>
                  <MediaArt media={media} size={56} />
                  <View style={styles.meta}>
                    <Text style={styles.title} numberOfLines={1}>
                      {media.title}
                    </Text>
                    <Text style={styles.sub} numberOfLines={1}>
                      {media.subtitle}
                      {media.year ? ` · ${media.year}` : ''}
                    </Text>
                  </View>
                </Pressable>
              </Link>
              {selected ? (
                <Pressable onPress={() => onRemove(selected, media.id, media.title)}>
                  <Text style={styles.remove}>Remove</Text>
                </Pressable>
              ) : null}
            </View>
          );
        }}
      />
    </>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bg },
  header: {
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.md,
    paddingBottom: spacing.sm,
  },
  segment: {
    flexDirection: 'row',
    gap: 8,
    paddingVertical: 4,
  },
  segmentBtn: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 10,
    paddingHorizontal: 12,
    borderRadius: radii.md,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    gap: 2,
    minWidth: 72,
  },
  segmentBtnActive: {
    backgroundColor: colors.accentSoft,
    borderColor: colors.accentDim,
  },
  segmentLabel: {
    ...typography.label,
    color: colors.textSecondary,
    fontSize: 13,
    maxWidth: 100,
  },
  segmentLabelActive: {
    color: colors.accent,
  },
  segmentCount: {
    ...typography.caption,
    color: colors.textMuted,
    fontSize: 11,
  },
  segmentCountActive: {
    color: colors.accentDim,
  },
  createRow: {
    flexDirection: 'row',
    gap: spacing.sm,
    marginTop: spacing.lg,
  },
  createInput: {
    ...typography.body,
    flex: 1,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radii.md,
    paddingHorizontal: spacing.md,
    paddingVertical: 10,
    color: colors.text,
  },
  createBtn: {
    backgroundColor: colors.accent,
    borderRadius: radii.md,
    paddingHorizontal: 14,
    justifyContent: 'center',
  },
  createBtnDisabled: {
    opacity: 0.5,
  },
  createBtnText: {
    ...typography.label,
    color: colors.bg,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: spacing.lg,
    gap: spacing.md,
  },
  titleActions: {
    flexDirection: 'row',
    gap: spacing.md,
  },
  actionLink: {
    ...typography.label,
    color: colors.teal,
  },
  actionDanger: {
    ...typography.label,
    color: colors.coral,
  },
  actionMuted: {
    ...typography.label,
    color: colors.textMuted,
  },
  renameRow: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  renameInput: {
    ...typography.body,
    flex: 1,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radii.md,
    paddingHorizontal: spacing.sm,
    paddingVertical: 8,
    color: colors.text,
  },
  listTitle: {
    ...typography.title,
    color: colors.text,
    fontSize: 20,
    flex: 1,
  },
  hint: {
    ...typography.caption,
    color: colors.textMuted,
    marginTop: 4,
    marginBottom: spacing.md,
  },
  search: {
    ...typography.body,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radii.md,
    paddingHorizontal: spacing.md,
    paddingVertical: 12,
    color: colors.text,
  },
  results: {
    marginTop: spacing.md,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radii.md,
    backgroundColor: colors.bgElevated,
    overflow: 'hidden',
  },
  resultRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.borderSubtle,
  },
  resultMeta: { flex: 1, gap: 2 },
  resultTitle: { ...typography.headline, color: colors.text, fontSize: 14 },
  resultSub: { ...typography.caption, color: colors.textMuted },
  addBtn: {
    backgroundColor: colors.accent,
    borderRadius: radii.sm,
    paddingHorizontal: 12,
    paddingVertical: 7,
  },
  addBtnDone: {
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
  },
  addBtnText: { ...typography.label, color: colors.bg },
  addBtnTextDone: { color: colors.textSecondary },
  toast: {
    ...typography.caption,
    color: colors.teal,
    marginTop: spacing.sm,
  },
  sectionLabel: {
    ...typography.label,
    color: colors.textMuted,
    textTransform: 'uppercase',
    letterSpacing: 0.8,
    fontSize: 11,
    marginTop: spacing.xl,
    marginBottom: spacing.sm,
  },
  list: { paddingBottom: spacing.xxl },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.border,
    gap: spacing.md,
  },
  rowMain: { flex: 1, flexDirection: 'row', gap: spacing.md, alignItems: 'center' },
  meta: { flex: 1, gap: 2 },
  title: { ...typography.headline, color: colors.text },
  sub: { ...typography.caption, color: colors.textMuted },
  missing: { ...typography.body, color: colors.textMuted },
  remove: { ...typography.label, color: colors.coral },
  empty: {
    ...typography.body,
    color: colors.textMuted,
    textAlign: 'center',
    marginTop: spacing.lg,
    paddingHorizontal: spacing.xl,
  },
});
