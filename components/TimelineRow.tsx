import { Alert, Pressable, StyleSheet, Text, View } from 'react-native';
import { Link, type Href } from 'expo-router';
import Ionicons from '@expo/vector-icons/Ionicons';

import { MediaArt } from '@/components/MediaArt';
import { StarRating } from '@/components/StarRating';
import { colors, spacing, typography } from '@/constants/theme';
import type { DiaryEntry, Review } from '@/types';
import { formatDayLabel, mediaTargetLabel } from '@/utils/format';

interface TimelineRowProps {
  entry: DiaryEntry;
  review?: Review;
  isFirst?: boolean;
  isLast?: boolean;
  onDelete?: (entryId: string) => void;
}

/**
 * Profile timeline row: diary date left, vertical line, art + meta right.
 */
export function TimelineRow({ entry, review, isFirst, isLast, onDelete }: TimelineRowProps) {
  const media = entry.media;
  const target = mediaTargetLabel(media, {
    season: entry.season,
    episode: entry.episode,
    musicKind: entry.musicKind,
  });
  const rating = review?.rating ?? entry.rating;
  const href = (
    review || entry.reviewId
      ? `/review/${review?.id ?? entry.reviewId}`
      : {
          pathname: `/media/${media.type}/${media.id}`,
          params: { diaryEntryId: entry.id },
        }
  ) as Href;

  const confirmDelete = () => {
    if (!onDelete) return;
    Alert.alert('Delete log', `Remove “${media.title}” from your diary?`, [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Delete', style: 'destructive', onPress: () => onDelete(entry.id) },
    ]);
  };

  return (
    <View style={styles.row}>
      <Link href={href} asChild>
        <Pressable style={styles.rowMain}>
          <View style={styles.left}>
            <Text style={styles.date}>{formatDayLabel(entry.loggedOn)}</Text>
            <View style={styles.rail}>
              {!isFirst && <View style={styles.railTop} />}
              <View style={styles.dot} />
              {!isLast && <View style={styles.railBottom} />}
            </View>
          </View>

          <View style={styles.right}>
            <MediaArt media={media} size={64} />
            <View style={styles.meta}>
              <Text style={styles.title} numberOfLines={2}>
                {media.title}
              </Text>
              {target ? <Text style={styles.target}>{target}</Text> : null}
              {rating != null ? <StarRating value={rating} size={14} /> : null}
              {review ? (
                <View
                  style={styles.commentMeta}
                  accessibilityLabel={`${review.interactionCount} comment${review.interactionCount === 1 ? '' : 's'}`}
                >
                  <Ionicons name="chatbubble-outline" size={12} color={colors.textMuted} />
                  <Text style={styles.commentCount}>{review.interactionCount}</Text>
                </View>
              ) : (
                <Text style={styles.commentCount}>Logged</Text>
              )}
            </View>
          </View>
        </Pressable>
      </Link>
      {onDelete ? (
        <Pressable onPress={confirmDelete} hitSlop={8} style={styles.deleteBtn}>
          <Text style={styles.deleteText}>Delete</Text>
        </Pressable>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingRight: spacing.sm,
    minHeight: 96,
  },
  rowMain: {
    flex: 1,
    flexDirection: 'row',
  },
  left: {
    width: 72,
    flexDirection: 'row',
    justifyContent: 'flex-end',
  },
  date: {
    ...typography.caption,
    color: colors.textMuted,
    width: 44,
    textAlign: 'right',
    marginTop: 8,
    marginRight: 8,
  },
  rail: {
    width: 16,
    alignItems: 'center',
  },
  railTop: {
    width: 2,
    flex: 0,
    height: 12,
    backgroundColor: colors.border,
  },
  railBottom: {
    width: 2,
    flex: 1,
    backgroundColor: colors.border,
  },
  dot: {
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: colors.accent,
    marginVertical: 2,
  },
  right: {
    flex: 1,
    flexDirection: 'row',
    gap: spacing.md,
    paddingVertical: spacing.sm,
    paddingLeft: spacing.sm,
  },
  meta: {
    flex: 1,
    gap: 4,
    justifyContent: 'center',
  },
  title: {
    ...typography.headline,
    color: colors.text,
  },
  target: {
    ...typography.caption,
    color: colors.textSecondary,
    textTransform: 'capitalize',
  },
  commentMeta: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  commentCount: {
    ...typography.caption,
    color: colors.textMuted,
  },
  deleteBtn: {
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.md,
  },
  deleteText: {
    ...typography.caption,
    color: colors.coral,
  },
});
