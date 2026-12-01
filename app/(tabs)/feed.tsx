import { useEffect, useMemo, useState } from 'react';
import { FlatList, Pressable, StyleSheet, Text, View } from 'react-native';
import { Link, type Href } from 'expo-router';

import { FeedItem } from '@/components/FeedItem';
import { FilterChips } from '@/components/FilterChips';
import { ForYouRow } from '@/components/ForYouRow';
import { FriendSearchBlock } from '@/components/FriendSearchBlock';
import { PendingBadge } from '@/components/PendingBadge';
import { colors, radii, spacing, typography } from '@/constants/theme';
import { useAppState } from '@/context/AppState';
import { useTheme } from '@/context/Theme';
import { mediaService } from '@/services/mediaService';
import { loadPreferences } from '@/services/preferences';
import { buildForYou } from '@/services/recommendations';
import type { FeedFilter, MediaItem } from '@/types';

export default function FeedScreen() {
  const {
    friends,
    getFeed,
    getReview,
    comments,
    incomingRequests,
    diary,
    reviews,
    lists,
    currentUser,
  } = useAppState();
  const { colors: c } = useTheme();
  const [filter, setFilter] = useState<FeedFilter>('all');
  const [recs, setRecs] = useState<MediaItem[]>([]);
  const [loadingRecs, setLoadingRecs] = useState(false);
  const activities = getFeed(filter);
  const allActivities = getFeed('all');
  const noFriends = friends.length === 0;
  const filterOnlyEmpty = filter !== 'all' && allActivities.length > 0;
  const showEmptyRecs = activities.length === 0 && !filterOnlyEmpty;
  const pendingCount = incomingRequests.length;

  const listMediaIds = useMemo(() => lists.flatMap((list) => list.mediaIds), [lists]);
  const friendReviews = useMemo(
    () => reviews.filter((review) => review.userId !== currentUser.id),
    [reviews, currentUser.id],
  );

  useEffect(() => {
    void loadPreferences().then((prefs) => setFilter(prefs.defaultFeedFilter));
  }, []);

  useEffect(() => {
    if (!showEmptyRecs) {
      setRecs([]);
      return;
    }
    let cancelled = false;
    setLoadingRecs(true);
    void (async () => {
      try {
        const type = filter === 'all' ? undefined : filter;
        let items = await buildForYou({
          diary,
          friendReviews,
          listMediaIds,
          mediaType: type,
        });
        if (type) items = items.filter((item) => item.type === type);
        if (items.length < 6) {
          const popular = await mediaService.search({ query: '', type });
          const seen = new Set(items.map((item) => item.id));
          for (const item of popular) {
            if (seen.has(item.id)) continue;
            items.push(item);
            seen.add(item.id);
            if (items.length >= 12) break;
          }
        }
        if (!cancelled) setRecs(items.slice(0, 12));
      } catch {
        if (!cancelled) setRecs([]);
      } finally {
        if (!cancelled) setLoadingRecs(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [showEmptyRecs, filter, diary, friendReviews, listMediaIds]);

  let emptyTitle = 'No activity yet';
  let emptyBody = 'Friend reviews and comments will show up here.';
  if (noFriends) {
    emptyTitle = 'Add friends to see activity';
    emptyBody = 'Search for a username below to find people and start your feed.';
  } else if (filterOnlyEmpty) {
    emptyTitle = 'Nothing for this filter';
    emptyBody = 'Try another media type, or switch back to All.';
  } else if (!noFriends) {
    emptyBody = 'When friends log titles or leave comments, they show up here.';
  }

  return (
    <View style={[styles.screen, { backgroundColor: c.bg }]}>
      <View style={styles.brandBar}>
        <View style={styles.brandRow}>
          <View style={{ flex: 1 }}>
            <Text style={[styles.brand, { color: c.accent }]}>Betterboxd</Text>
            <Text style={[styles.sub, { color: c.textMuted }]}>Friends’ activity</Text>
          </View>
          <Link href={'/friends' as Href} asChild>
            <Pressable style={styles.friendsLink} accessibilityLabel="Friends">
              <Text style={styles.friendsLinkText}>Friends</Text>
              <PendingBadge count={pendingCount} />
            </Pressable>
          </Link>
        </View>
      </View>
      <FilterChips value={filter} onChange={setFilter} />
      <FlatList
        data={activities}
        keyExtractor={(item) => item.id}
        contentContainerStyle={activities.length === 0 ? styles.emptyList : undefined}
        ListEmptyComponent={
          <View style={styles.empty}>
            <Text style={styles.emptyTitle}>{emptyTitle}</Text>
            <Text style={styles.emptyBody}>{emptyBody}</Text>
            {noFriends ? <FriendSearchBlock compact title="Find friends" /> : null}
            {showEmptyRecs ? (
              <ForYouRow
                items={recs}
                loading={loadingRecs}
                title="Recommended"
                hint="Trending and picks based on what you’ve logged."
                emptyMessage="Browse Explore to discover titles while your feed fills up."
              />
            ) : null}
          </View>
        }
        renderItem={({ item }) => {
          const review = getReview(item.reviewId);
          if (!review) return null;
          const comment =
            item.kind === 'comment' && item.commentId
              ? comments.find((entry) => entry.id === item.commentId)
              : undefined;
          return <FeedItem activity={item} review={review} comment={comment} />;
        }}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
  },
  brandBar: {
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.md,
    paddingBottom: spacing.xs,
  },
  brandRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
  },
  brand: {
    ...typography.display,
    fontSize: 26,
  },
  sub: {
    ...typography.caption,
    marginTop: 2,
  },
  friendsLink: {
    position: 'relative',
    backgroundColor: colors.accentSoft,
    borderWidth: 1,
    borderColor: colors.accentDim,
    borderRadius: radii.md,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  friendsLinkText: {
    ...typography.label,
    color: colors.accent,
  },
  emptyList: {
    flexGrow: 1,
    justifyContent: 'center',
  },
  empty: {
    paddingVertical: spacing.xl,
    alignItems: 'center',
  },
  emptyTitle: {
    ...typography.title,
    color: colors.text,
    marginBottom: spacing.sm,
    paddingHorizontal: spacing.xl,
  },
  emptyBody: {
    ...typography.body,
    color: colors.textSecondary,
    textAlign: 'center',
    paddingHorizontal: spacing.xl,
  },
});
