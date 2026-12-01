import { StyleSheet, Text, View } from 'react-native';

import { colors, typography } from '@/constants/theme';

interface PendingBadgeProps {
  count: number;
  /** When true, show a compact dot instead of a numeric pill. */
  dot?: boolean;
}

export function PendingBadge({ count, dot = false }: PendingBadgeProps) {
  if (count <= 0) return null;
  if (dot) {
    return (
      <View
        style={styles.dot}
        accessibilityLabel={`${count} pending friend ${count === 1 ? 'request' : 'requests'}`}
      />
    );
  }
  const label = count > 99 ? '99+' : String(count);
  return (
    <View
      style={styles.pill}
      accessibilityLabel={`${count} pending friend ${count === 1 ? 'request' : 'requests'}`}
    >
      <Text style={styles.pillText}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  dot: {
    position: 'absolute',
    top: -2,
    right: -2,
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: colors.coral,
    borderWidth: 1.5,
    borderColor: colors.bg,
  },
  pill: {
    position: 'absolute',
    top: -6,
    right: -8,
    minWidth: 18,
    height: 18,
    paddingHorizontal: 4,
    borderRadius: 9,
    backgroundColor: colors.coral,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1.5,
    borderColor: colors.bg,
  },
  pillText: {
    ...typography.caption,
    color: colors.bg,
    fontSize: 10,
    fontWeight: '700',
    lineHeight: 12,
  },
});
