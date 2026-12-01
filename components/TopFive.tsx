import { useEffect, useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { HelpTip } from '@/components/HelpTip';
import { MediaArt } from '@/components/MediaArt';
import { MediaTypeIcon, labelForMediaFilter } from '@/components/MediaTypeIcon';
import { TopFiveRankList } from '@/components/TopFiveRankList';
import { colors, radii, spacing, typography, MEDIA_TYPE_LABELS } from '@/constants/theme';
import type { DiaryEntry, TopFiveConfig, TopFiveMode, TopFiveSlot } from '@/types';
import {
  candidatesForMode,
  mediaForId,
  slotsForMode,
  slotsForModeSave,
} from '@/utils/topFive';

const MODES: TopFiveMode[] = ['mixed', 'movie', 'show', 'book', 'music'];

const HELP_COPY =
  'Each category is its own list of up to five. All time is your entertainment top five — not a merge of the others.';

function emptyPoolCopy(mode: TopFiveMode): string {
  if (mode === 'mixed') {
    return 'Log some titles first so you can add them to your Top Five.';
  }
  const label = MEDIA_TYPE_LABELS[mode].toLowerCase();
  return `Log some ${label} first so you can add them to your Top Five.`;
}

interface TopFiveProps {
  config: TopFiveConfig;
  onModeChange: (mode: TopFiveMode) => void;
  diary?: DiaryEntry[];
  onEdit?: () => void;
  editing?: boolean;
  onSave?: (mode: TopFiveMode, slots: TopFiveSlot[]) => Promise<void>;
}

/** One Top Five section — same slot row in view and edit; edit adds controls + diary picker. */
export function TopFive({
  config,
  onModeChange,
  diary = [],
  onEdit,
  editing = false,
  onSave,
}: TopFiveProps) {
  const [mode, setMode] = useState<TopFiveMode>(config.mode);
  const [draft, setDraft] = useState<string[]>([]);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  const showcase = slotsForMode(config, diary);
  const pool = useMemo(() => candidatesForMode(diary, mode), [diary, mode]);
  const savedIds = useMemo(
    () =>
      (config.slotsByMode?.[mode] ?? [])
        .slice()
        .sort((a, b) => a.rank - b.rank)
        .map((s) => s.mediaId),
    [config.slotsByMode, mode],
  );
  const dirty = editing && draft.join('|') !== savedIds.join('|');

  const draftSlots = useMemo(() => {
    const slots: Array<{ rank: number; media: NonNullable<ReturnType<typeof mediaForId>> }> = [];
    for (const id of draft) {
      const media = mediaForId(id, diary) ?? pool.find((item) => item.id === id);
      if (!media) continue;
      slots.push({ rank: slots.length + 1, media });
    }
    return slots;
  }, [draft, diary, pool]);

  const slotItems = editing ? draftSlots : showcase;

  useEffect(() => {
    if (!editing) setMode(config.mode);
  }, [config.mode, editing]);

  useEffect(() => {
    if (!editing) return;
    setDraft(savedIds);
    setMessage(null);
  }, [editing, mode, savedIds]);

  const selectMode = (next: TopFiveMode) => {
    if (editing) {
      setMode(next);
      onModeChange(next);
      return;
    }
    onModeChange(next);
  };

  const toggle = (mediaId: string) => {
    setDraft((prev) => {
      if (prev.includes(mediaId)) return prev.filter((id) => id !== mediaId);
      if (prev.length >= 5) return prev;
      return [...prev, mediaId];
    });
    setMessage(null);
  };

  const moveDraft = (from: number, to: number) => {
    if (from === to || to < 0 || to >= draft.length) return;
    setDraft((prev) => {
      const next = [...prev];
      const [item] = next.splice(from, 1);
      next.splice(to, 0, item);
      return next;
    });
    setMessage(null);
  };

  const saveAndClose = async () => {
    if (!onEdit) return;
    if (dirty) {
      if (!onSave) return;
      setSaving(true);
      setMessage(null);
      try {
        await onSave(mode, slotsForModeSave(draft));
      } catch {
        setMessage('Could not save Top Five');
        setSaving(false);
        return;
      }
      setSaving(false);
    }
    onEdit();
  };

  const cancelEdit = () => {
    if (!onEdit) return;
    setDraft(savedIds);
    setMessage(null);
    onEdit();
  };

  const activeMode = editing ? mode : config.mode;

  return (
    <View style={styles.wrap}>
      <View style={styles.header}>
        <View style={styles.titleRow}>
          <Text style={styles.heading}>Top Five</Text>
          <HelpTip title="Top Five" body={HELP_COPY} />
        </View>
        {onEdit ? (
          editing ? (
            <View style={styles.headerActions}>
              <Pressable
                onPress={cancelEdit}
                style={styles.cancelBtn}
                hitSlop={8}
                disabled={saving}
              >
                <Text style={styles.cancelText}>Cancel</Text>
              </Pressable>
              <Pressable
                onPress={() => void saveAndClose()}
                style={[styles.saveBtn, saving && styles.saveDisabled]}
                hitSlop={8}
                disabled={saving}
              >
                <Text style={styles.saveText}>{saving ? 'Saving…' : 'Save'}</Text>
              </Pressable>
            </View>
          ) : (
            <Pressable onPress={onEdit} style={styles.editBtn} hitSlop={8}>
              <Text style={styles.editText}>Edit</Text>
            </Pressable>
          )
        ) : null}
      </View>

      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.modeRow}
      >
        {MODES.map((option) => {
          const active = activeMode === option;
          const label = labelForMediaFilter(option);
          const tint = active ? colors.accent : colors.textSecondary;
          return (
            <Pressable
              key={option}
              onPress={() => selectMode(option)}
              style={[styles.modeChip, active && styles.modeChipActive]}
              accessibilityRole="button"
              accessibilityState={{ selected: active }}
              accessibilityLabel={label}
            >
              <View style={styles.modeInner}>
                <MediaTypeIcon type={option} size={15} color={tint} />
                <Text style={[styles.modeText, active && styles.modeTextActive]}>{label}</Text>
              </View>
            </Pressable>
          );
        })}
      </ScrollView>

      <TopFiveRankList
        items={slotItems}
        editing={editing}
        onMove={moveDraft}
        onRemove={(mediaId) => toggle(mediaId)}
        emptyText={
          editing
            ? undefined
            : 'Nothing pinned for this view yet. Tap Edit next to Top Five to add favorites from your diary.'
        }
      />

      {editing ? (
        <View style={styles.editExtras}>
          {message ? <Text style={styles.message}>{message}</Text> : null}

          <Text style={styles.subLabel}>From your diary</Text>
          {pool.length === 0 ? (
            <Text style={styles.empty}>{emptyPoolCopy(mode)}</Text>
          ) : (
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.pool}
            >
              {pool.map((media) => {
                const selected = draft.includes(media.id);
                return (
                  <Pressable
                    key={media.id}
                    onPress={() => toggle(media.id)}
                    style={[styles.poolItem, selected && styles.poolItemActive]}
                  >
                    <MediaArt media={media} size={56} />
                    <Text style={styles.poolTitle} numberOfLines={2}>
                      {media.title}
                    </Text>
                    <Text style={styles.poolState}>{selected ? 'Selected' : 'Add'}</Text>
                  </Pressable>
                );
              })}
            </ScrollView>
          )}
        </View>
      ) : null}

    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    paddingVertical: spacing.md,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.border,
  },
  header: {
    paddingHorizontal: spacing.lg,
    marginBottom: spacing.sm,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.md,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    flexShrink: 1,
  },
  heading: {
    ...typography.title,
    color: colors.text,
  },
  headerActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  editBtn: {
    backgroundColor: colors.accentSoft,
    borderWidth: 1,
    borderColor: colors.accentDim,
    borderRadius: radii.md,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  editText: {
    ...typography.label,
    color: colors.accent,
  },
  cancelBtn: {
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  cancelText: {
    ...typography.label,
    color: colors.textSecondary,
  },
  saveBtn: {
    backgroundColor: colors.accent,
    borderRadius: radii.md,
    paddingHorizontal: 14,
    paddingVertical: 8,
  },
  saveDisabled: { opacity: 0.5 },
  saveText: { ...typography.bodyBold, color: colors.bg },
  modeRow: {
    paddingHorizontal: spacing.lg,
    gap: spacing.sm,
    marginBottom: spacing.md,
  },
  modeChip: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: radii.pill,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
  },
  modeChipActive: {
    backgroundColor: colors.accentSoft,
    borderColor: colors.accentDim,
  },
  modeInner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  modeText: {
    ...typography.label,
    color: colors.textSecondary,
    fontSize: 12,
  },
  modeTextActive: {
    color: colors.accent,
  },
  editExtras: {
    gap: spacing.sm,
    marginTop: spacing.sm,
  },
  subLabel: {
    ...typography.label,
    color: colors.textMuted,
    textTransform: 'uppercase',
    letterSpacing: 0.8,
    fontSize: 11,
    marginTop: spacing.sm,
    paddingHorizontal: spacing.lg,
  },
  message: {
    ...typography.caption,
    color: colors.coral,
    paddingHorizontal: spacing.lg,
  },
  pool: {
    gap: spacing.md,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.sm,
  },
  poolItem: { width: 72, gap: 4, opacity: 0.75 },
  poolItemActive: { opacity: 1 },
  poolTitle: { ...typography.caption, color: colors.textSecondary, fontSize: 11 },
  poolState: { ...typography.caption, color: colors.accent, fontSize: 10 },
  empty: {
    ...typography.body,
    color: colors.textSecondary,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.sm,
  },
});
