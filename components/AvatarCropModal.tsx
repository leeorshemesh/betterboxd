import { useEffect, useMemo, useState } from 'react';
import {
  Image,
  Modal,
  Pressable,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
} from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, { useAnimatedStyle, useSharedValue } from 'react-native-reanimated';

import { colors, radii, spacing, typography } from '@/constants/theme';

interface AvatarCropModalProps {
  visible: boolean;
  uri: string;
  busy?: boolean;
  onCancel: () => void;
  onConfirm: (crop: {
    originX: number;
    originY: number;
    width: number;
    height: number;
  }) => void;
}

/**
 * Square crop UI — drag the photo to center the part you want in the circle.
 */
export function AvatarCropModal({
  visible,
  uri,
  busy = false,
  onCancel,
  onConfirm,
}: AvatarCropModalProps) {
  const { width: windowWidth } = useWindowDimensions();
  const frame = Math.min(280, Math.max(220, windowWidth - spacing.xl * 2));

  const [natural, setNatural] = useState<{ w: number; h: number } | null>(null);
  const offsetX = useSharedValue(0);
  const offsetY = useSharedValue(0);
  const startX = useSharedValue(0);
  const startY = useSharedValue(0);
  const minX = useSharedValue(0);
  const minY = useSharedValue(0);
  const scaleSv = useSharedValue(1);

  useEffect(() => {
    if (!visible || !uri) return;
    setNatural(null);
    Image.getSize(
      uri,
      (w, h) => setNatural({ w, h }),
      () => setNatural(null),
    );
  }, [visible, uri]);

  const layout = useMemo(() => {
    if (!natural) return null;
    const scale = Math.max(frame / natural.w, frame / natural.h);
    const displayW = natural.w * scale;
    const displayH = natural.h * scale;
    const nextMinX = frame - displayW;
    const nextMinY = frame - displayH;
    return { scale, displayW, displayH, minX: nextMinX, minY: nextMinY };
  }, [natural, frame]);

  useEffect(() => {
    if (!layout) return;
    minX.value = layout.minX;
    minY.value = layout.minY;
    scaleSv.value = layout.scale;
    offsetX.value = layout.minX / 2;
    offsetY.value = layout.minY / 2;
  }, [layout, minX, minY, scaleSv, offsetX, offsetY]);

  const pan = Gesture.Pan()
    .onBegin(() => {
      startX.value = offsetX.value;
      startY.value = offsetY.value;
    })
    .onUpdate((event) => {
      const nextX = Math.max(minX.value, Math.min(0, startX.value + event.translationX));
      const nextY = Math.max(minY.value, Math.min(0, startY.value + event.translationY));
      offsetX.value = nextX;
      offsetY.value = nextY;
    });

  const imageStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: offsetX.value }, { translateY: offsetY.value }],
  }));

  const confirm = () => {
    if (!natural || !layout) return;
    const ox = offsetX.value;
    const oy = offsetY.value;
    const originX = Math.round(-ox / layout.scale);
    const originY = Math.round(-oy / layout.scale);
    const size = Math.round(frame / layout.scale);
    const width = Math.min(size, natural.w - Math.max(0, originX));
    const height = Math.min(size, natural.h - Math.max(0, originY));
    onConfirm({
      originX: Math.max(0, originX),
      originY: Math.max(0, originY),
      width: Math.max(1, width),
      height: Math.max(1, height),
    });
  };

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onCancel}>
      <View style={styles.scrim}>
        <View style={styles.card}>
          <Text style={styles.title}>Center your photo</Text>
          <Text style={styles.body}>Drag to position the part you want in the circle.</Text>

          <View style={[styles.frame, { width: frame, height: frame, borderRadius: frame / 2 }]}>
            {layout ? (
              <GestureDetector gesture={pan}>
                <Animated.Image
                  source={{ uri }}
                  style={[
                    {
                      width: layout.displayW,
                      height: layout.displayH,
                      position: 'absolute',
                      left: 0,
                      top: 0,
                    },
                    imageStyle,
                  ]}
                  accessibilityIgnoresInvertColors
                />
              </GestureDetector>
            ) : (
              <View style={styles.loadingWrap}>
                <Text style={styles.loading}>Loading…</Text>
              </View>
            )}
          </View>

          <View style={styles.actions}>
            <Pressable style={styles.cancelBtn} onPress={onCancel} disabled={busy}>
              <Text style={styles.cancelText}>Cancel</Text>
            </Pressable>
            <Pressable
              style={[styles.confirmBtn, (!layout || busy) && styles.disabled]}
              onPress={confirm}
              disabled={!layout || busy}
            >
              <Text style={styles.confirmText}>{busy ? 'Working…' : 'Use photo'}</Text>
            </Pressable>
          </View>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  scrim: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.55)',
    justifyContent: 'center',
    paddingHorizontal: spacing.lg,
  },
  card: {
    backgroundColor: colors.surface,
    borderRadius: radii.lg,
    borderWidth: 1,
    borderColor: colors.border,
    padding: spacing.lg,
    gap: spacing.sm,
    alignItems: 'center',
  },
  title: {
    ...typography.headline,
    color: colors.text,
    alignSelf: 'stretch',
  },
  body: {
    ...typography.caption,
    color: colors.textMuted,
    alignSelf: 'stretch',
    marginBottom: spacing.sm,
  },
  frame: {
    overflow: 'hidden',
    backgroundColor: colors.bg,
    borderWidth: 2,
    borderColor: colors.accentDim,
  },
  loadingWrap: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  loading: {
    ...typography.caption,
    color: colors.textMuted,
  },
  actions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    alignSelf: 'stretch',
    justifyContent: 'flex-end',
    marginTop: spacing.md,
  },
  cancelBtn: {
    paddingHorizontal: 14,
    paddingVertical: 10,
  },
  cancelText: {
    ...typography.label,
    color: colors.textSecondary,
  },
  confirmBtn: {
    backgroundColor: colors.accent,
    borderRadius: radii.md,
    paddingHorizontal: 14,
    paddingVertical: 10,
  },
  confirmText: {
    ...typography.bodyBold,
    color: colors.bg,
  },
  disabled: {
    opacity: 0.5,
  },
});
