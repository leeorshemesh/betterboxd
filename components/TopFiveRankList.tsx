import Ionicons from '@expo/vector-icons/Ionicons';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Link } from 'expo-router';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, {
  runOnJS,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';

import { MediaArt } from '@/components/MediaArt';
import { colors, spacing, typography } from '@/constants/theme';
import type { MediaItem } from '@/types';

const SLOT_WIDTH = 88;
/** Card width + row gap — one “slot” of travel while dragging. */
const SLOT_STEP = SLOT_WIDTH + spacing.md;

interface TopFiveRankListProps {
  items: Array<{ rank: number; media: MediaItem }>;
  editing?: boolean;
  onMove?: (from: number, to: number) => void;
  onRemove?: (mediaId: string) => void;
  emptyText?: string;
}

function EditCard({
  media,
  index,
  count,
  onMove,
  onRemove,
}: {
  media: MediaItem;
  index: number;
  count: number;
  onMove: (from: number, to: number) => void;
  onRemove: (mediaId: string) => void;
}) {
  const translateX = useSharedValue(0);
  const dragging = useSharedValue(false);
  const minX = -index * SLOT_STEP;
  const maxX = (count - 1 - index) * SLOT_STEP;

  const commitMove = (from: number, translationX: number) => {
    const clamped = Math.max(minX, Math.min(maxX, translationX));
    const delta = Math.round(clamped / SLOT_STEP);
    const next = Math.max(0, Math.min(count - 1, from + delta));
    if (next !== from) onMove(from, next);
  };

  const pan = Gesture.Pan()
    .activateAfterLongPress(160)
    .activeOffsetX([-8, 8])
    .failOffsetY([-12, 12])
    .onBegin(() => {
      dragging.value = true;
    })
    .onUpdate((event) => {
      translateX.value = Math.max(minX, Math.min(maxX, event.translationX));
    })
    .onEnd((event) => {
      const clamped = Math.max(minX, Math.min(maxX, event.translationX));
      runOnJS(commitMove)(index, clamped);
      translateX.value = withTiming(0, { duration: 120 });
      dragging.value = false;
    })
    .onFinalize(() => {
      dragging.value = false;
      translateX.value = withTiming(0, { duration: 120 });
    });

  const animatedStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: translateX.value }],
    zIndex: dragging.value ? 20 : 1,
    elevation: dragging.value ? 6 : 0,
    opacity: dragging.value ? 0.95 : 1,
  }));

  return (
    <GestureDetector gesture={pan}>
      <Animated.View style={[styles.slot, animatedStyle]}>
        <Text style={styles.rank}>#{index + 1}</Text>
        <MediaArt media={media} size={72} />
        <Text style={styles.title} numberOfLines={2}>
          {media.title}
        </Text>
        <View style={styles.controls}>
          <Pressable
            onPress={() => onMove(index, index - 1)}
            disabled={index === 0}
            hitSlop={8}
            accessibilityLabel="Move left"
            style={[styles.chevron, index === 0 && styles.chevronDisabled]}
          >
            <Ionicons
              name="chevron-back"
              size={16}
              color={index === 0 ? colors.textMuted : colors.textSecondary}
            />
          </Pressable>
          <Pressable
            onPress={() => onMove(index, index + 1)}
            disabled={index >= count - 1}
            hitSlop={8}
            accessibilityLabel="Move right"
            style={[styles.chevron, index >= count - 1 && styles.chevronDisabled]}
          >
            <Ionicons
              name="chevron-forward"
              size={16}
              color={index >= count - 1 ? colors.textMuted : colors.textSecondary}
            />
          </Pressable>
          <Pressable onPress={() => onRemove(media.id)} hitSlop={8} accessibilityLabel="Remove">
            <Ionicons name="trash-outline" size={15} color={colors.coral} />
          </Pressable>
        </View>
      </Animated.View>
    </GestureDetector>
  );
}

/** Shared Top Five row — links in view mode, reorderable cards while editing. */
export function TopFiveRankList({
  items,
  editing = false,
  onMove,
  onRemove,
  emptyText,
}: TopFiveRankListProps) {
  const rows = items ?? [];

  if (rows.length === 0) {
    return emptyText ? <Text style={styles.empty}>{emptyText}</Text> : null;
  }

  return (
    <View style={styles.wrap}>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.row}
      >
        {rows.map((item, index) =>
          editing && onMove && onRemove ? (
            <EditCard
              key={item.media.id}
              media={item.media}
              index={index}
              count={rows.length}
              onMove={onMove}
              onRemove={onRemove}
            />
          ) : (
            <Link
              key={`${item.rank}-${item.media.id}`}
              href={`/media/${item.media.type}/${item.media.id}`}
              asChild
            >
              <Pressable style={styles.slot}>
                <Text style={styles.rank}>#{item.rank}</Text>
                <MediaArt media={item.media} size={72} />
                <Text style={styles.title} numberOfLines={2}>
                  {item.media.title}
                </Text>
              </Pressable>
            </Link>
          ),
        )}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    gap: spacing.xs,
  },
  row: {
    paddingHorizontal: spacing.lg,
    gap: spacing.md,
  },
  slot: {
    width: SLOT_WIDTH,
    gap: 6,
    alignItems: 'flex-start',
  },
  rank: {
    ...typography.caption,
    color: colors.accent,
    fontFamily: 'DMSans_600SemiBold',
  },
  title: {
    ...typography.caption,
    color: colors.textSecondary,
    minHeight: 32,
  },
  controls: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  chevron: {
    padding: 2,
  },
  chevronDisabled: {
    opacity: 0.4,
  },
  empty: {
    ...typography.caption,
    color: colors.textMuted,
    paddingHorizontal: spacing.lg,
    marginTop: spacing.sm,
  },
});
