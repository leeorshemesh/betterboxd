import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Link } from 'expo-router';

import { MediaArt } from '@/components/MediaArt';
import { colors, spacing, typography } from '@/constants/theme';
import type { MediaItem } from '@/types';

interface ForYouRowProps {
  items: MediaItem[];
  loading?: boolean;
  title?: string;
  hint?: string;
  emptyMessage?: string;
  /** When false, omit the trailing “Browse” label used on Explore. */
  showBrowseLabel?: boolean;
}

export function ForYouRow({
  items,
  loading = false,
  title = 'For you',
  hint = 'From your high ratings and friends’ favorites you haven’t logged.',
  emptyMessage = 'Log a few titles you love (4★+) to unlock personalized picks.',
  showBrowseLabel = false,
}: ForYouRowProps) {
  return (
    <View style={styles.block}>
      <Text style={styles.title}>{title}</Text>
      {hint ? <Text style={styles.hint}>{hint}</Text> : null}
      {loading ? (
        <ActivityIndicator color={colors.accent} style={{ marginVertical: 12 }} />
      ) : items.length === 0 ? (
        <Text style={styles.empty}>{emptyMessage}</Text>
      ) : (
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.row}
        >
          {items.map((item) => (
            <Link key={item.id} href={`/media/${item.type}/${item.id}`} asChild>
              <Pressable style={styles.card}>
                <MediaArt media={item} size={88} />
                <Text style={styles.cardTitle} numberOfLines={2}>
                  {item.title}
                </Text>
              </Pressable>
            </Link>
          ))}
        </ScrollView>
      )}
      {showBrowseLabel ? <Text style={styles.browseLabel}>Browse</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  block: {
    paddingTop: spacing.sm,
    marginBottom: spacing.md,
    width: '100%',
  },
  title: {
    ...typography.title,
    color: colors.text,
    paddingHorizontal: spacing.lg,
    fontSize: 18,
  },
  hint: {
    ...typography.caption,
    color: colors.textMuted,
    paddingHorizontal: spacing.lg,
    marginTop: 4,
    marginBottom: spacing.sm,
  },
  empty: {
    ...typography.body,
    color: colors.textMuted,
    paddingHorizontal: spacing.lg,
    marginBottom: spacing.md,
  },
  row: {
    paddingHorizontal: spacing.lg,
    gap: spacing.md,
    paddingBottom: spacing.md,
  },
  card: {
    width: 96,
    gap: 6,
  },
  cardTitle: {
    ...typography.caption,
    color: colors.textSecondary,
  },
  browseLabel: {
    ...typography.title,
    color: colors.text,
    paddingHorizontal: spacing.lg,
    fontSize: 18,
    marginTop: spacing.sm,
  },
});
