import { useState } from 'react';
import { Image, Modal, Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import * as ImageManipulator from 'expo-image-manipulator';
import * as ImagePicker from 'expo-image-picker';
import Ionicons from '@expo/vector-icons/Ionicons';

import { Avatar } from '@/components/Avatar';
import { AvatarCropModal } from '@/components/AvatarCropModal';
import { colors, radii, spacing, typography } from '@/constants/theme';
import { useAppState } from '@/context/AppState';
import { resolveMediaUrl } from '@/services/api';

export type AvatarEditState =
  | { status: 'saved' }
  | { status: 'pending'; previewUri: string; form: FormData; sourceUri: string }
  | { status: 'cleared' };

interface AvatarPickerProps {
  size?: number;
  showHint?: boolean;
  /** Draft photo state — parent applies on Save. */
  editState: AvatarEditState;
  onEditStateChange: (state: AvatarEditState) => void;
}

async function formFromCroppedUri(uri: string): Promise<{ form: FormData; previewUri: string }> {
  const form = new FormData();
  const filename = 'avatar.jpg';

  if (Platform.OS === 'web') {
    const response = await fetch(uri);
    const blob = await response.blob();
    form.append('file', new File([blob], filename, { type: 'image/jpeg' }));
    return { form, previewUri: uri };
  }

  form.append('file', {
    uri,
    name: filename,
    type: 'image/jpeg',
  } as unknown as Blob);
  return { form, previewUri: uri };
}

/**
 * Profile photo editor for Settings.
 * Pick → center/crop → draft. Edit reopens the cropper on the same source.
 */
export function AvatarPicker({
  size = 72,
  showHint = true,
  editState,
  onEditStateChange,
}: AvatarPickerProps) {
  const { currentUser } = useAppState();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [sheetOpen, setSheetOpen] = useState(false);
  const [cropUri, setCropUri] = useState<string | null>(null);

  const openCropper = (uri: string) => {
    setSheetOpen(false);
    setCropUri(uri);
  };

  const pickPhoto = async (fromCamera: boolean) => {
    setError(null);
    setSheetOpen(false);

    if (Platform.OS !== 'web') {
      const permission = fromCamera
        ? await ImagePicker.requestCameraPermissionsAsync()
        : await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (!permission.granted) {
        setError('Photo permission is required to update your picture.');
        return;
      }
    }

    // Cropping is handled in-app so users can center the photo on every platform.
    const result = fromCamera
      ? await ImagePicker.launchCameraAsync({
          mediaTypes: ['images'],
          allowsEditing: false,
          quality: 1,
        })
      : await ImagePicker.launchImageLibraryAsync({
          mediaTypes: ['images'],
          allowsEditing: false,
          quality: 1,
        });

    if (result.canceled || !result.assets[0]) return;

    const asset = result.assets[0];
    let sourceUri = asset.uri;
    if (Platform.OS === 'web') {
      const pickerFile = (asset as ImagePicker.ImagePickerAsset & { file?: File }).file;
      if (pickerFile) {
        sourceUri = URL.createObjectURL(pickerFile);
      }
    }
    openCropper(sourceUri);
  };

  const applyCrop = async (crop: {
    originX: number;
    originY: number;
    width: number;
    height: number;
  }) => {
    if (!cropUri) return;
    setBusy(true);
    setError(null);
    try {
      const manipulated = await ImageManipulator.manipulateAsync(
        cropUri,
        [{ crop }, { resize: { width: 512, height: 512 } }],
        { compress: 0.85, format: ImageManipulator.SaveFormat.JPEG },
      );
      const { form, previewUri } = await formFromCroppedUri(manipulated.uri);
      onEditStateChange({
        status: 'pending',
        previewUri,
        form,
        sourceUri: cropUri,
      });
      setCropUri(null);
    } catch {
      setError('Could not crop photo');
    } finally {
      setBusy(false);
    }
  };

  const onEditPosition = () => {
    setError(null);
    if (editState.status === 'pending') {
      openCropper(editState.sourceUri);
      return;
    }
    const existing = resolveMediaUrl(currentUser.avatarUrl);
    if (existing) {
      openCropper(existing);
      return;
    }
    void pickPhoto(false);
  };

  const onRemove = () => {
    setSheetOpen(false);
    onEditStateChange({ status: 'cleared' });
  };

  const onPress = () => {
    if (busy) return;
    setError(null);
    if (Platform.OS === 'web' && editState.status === 'saved' && !currentUser.avatarUrl) {
      void pickPhoto(false);
      return;
    }
    setSheetOpen(true);
  };

  const hasPhoto =
    editState.status === 'pending' ||
    (editState.status === 'saved' && Boolean(currentUser.avatarUrl));

  const canEditPosition =
    editState.status === 'pending' ||
    (editState.status === 'saved' && Boolean(currentUser.avatarUrl));

  return (
    <View style={styles.wrap}>
      <Pressable
        onPress={onPress}
        disabled={busy}
        accessibilityLabel="Change profile photo"
        style={styles.press}
      >
        {editState.status === 'pending' ? (
          <Image
            source={{ uri: editState.previewUri }}
            style={{ width: size, height: size, borderRadius: size / 2 }}
            accessibilityIgnoresInvertColors
          />
        ) : editState.status === 'cleared' ? (
          <Avatar user={{ ...currentUser, avatarUrl: null }} size={size} />
        ) : (
          <Avatar user={currentUser} size={size} />
        )}
        <View style={styles.badge}>
          <Ionicons name="camera" size={14} color={colors.bg} />
        </View>
      </Pressable>
      {showHint ? (
        <Text style={styles.hint}>
          {busy ? 'Working…' : 'Tap to change or edit — save profile to apply'}
        </Text>
      ) : null}
      {error ? <Text style={styles.error}>{error}</Text> : null}

      <Modal
        visible={sheetOpen}
        transparent
        animationType="fade"
        onRequestClose={() => setSheetOpen(false)}
      >
        <Pressable style={styles.scrim} onPress={() => setSheetOpen(false)}>
          <View style={styles.sheet}>
            <Text style={styles.sheetTitle}>Profile photo</Text>
            <Text style={styles.sheetBody}>
              Drag to center after you pick a photo. Changes apply when you save your profile.
            </Text>
            {Platform.OS !== 'web' ? (
              <Pressable
                style={styles.sheetBtn}
                onPress={() => void pickPhoto(true)}
                disabled={busy}
              >
                <Text style={styles.sheetBtnText}>Take photo</Text>
              </Pressable>
            ) : null}
            <Pressable
              style={styles.sheetBtn}
              onPress={() => void pickPhoto(false)}
              disabled={busy}
            >
              <Text style={styles.sheetBtnText}>Choose photo</Text>
            </Pressable>
            {canEditPosition ? (
              <Pressable style={styles.sheetBtn} onPress={onEditPosition} disabled={busy}>
                <Text style={styles.sheetBtnText}>Edit position</Text>
              </Pressable>
            ) : null}
            {hasPhoto ? (
              <Pressable style={styles.sheetBtn} onPress={onRemove} disabled={busy}>
                <Text style={[styles.sheetBtnText, styles.destructive]}>Remove photo</Text>
              </Pressable>
            ) : null}
            <Pressable style={styles.sheetCancel} onPress={() => setSheetOpen(false)}>
              <Text style={styles.sheetCancelText}>Cancel</Text>
            </Pressable>
          </View>
        </Pressable>
      </Modal>

      <AvatarCropModal
        visible={Boolean(cropUri)}
        uri={cropUri ?? ''}
        busy={busy}
        onCancel={() => setCropUri(null)}
        onConfirm={(crop) => void applyCrop(crop)}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    alignItems: 'flex-start',
    gap: spacing.xs,
  },
  press: {
    position: 'relative',
  },
  badge: {
    position: 'absolute',
    right: 0,
    bottom: 0,
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: colors.accent,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    borderColor: colors.bg,
  },
  hint: {
    ...typography.caption,
    color: colors.textMuted,
  },
  error: {
    ...typography.caption,
    color: colors.coral,
  },
  scrim: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.45)',
    justifyContent: 'flex-end',
  },
  sheet: {
    backgroundColor: colors.surface,
    borderTopLeftRadius: radii.lg,
    borderTopRightRadius: radii.lg,
    borderWidth: 1,
    borderColor: colors.border,
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.lg,
    paddingBottom: spacing.xl,
    gap: spacing.sm,
  },
  sheetTitle: {
    ...typography.headline,
    color: colors.text,
  },
  sheetBody: {
    ...typography.caption,
    color: colors.textMuted,
    marginBottom: spacing.sm,
  },
  sheetBtn: {
    backgroundColor: colors.accentSoft,
    borderRadius: radii.md,
    borderWidth: 1,
    borderColor: colors.accentDim,
    paddingVertical: 12,
    paddingHorizontal: 14,
    alignItems: 'center',
  },
  sheetBtnText: {
    ...typography.bodyBold,
    color: colors.accent,
  },
  destructive: {
    color: colors.coral,
  },
  sheetCancel: {
    paddingVertical: 12,
    alignItems: 'center',
  },
  sheetCancelText: {
    ...typography.label,
    color: colors.textSecondary,
  },
});
