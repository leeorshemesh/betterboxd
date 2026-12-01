import { Link, usePreventRemove, type Href } from 'expo-router';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Modal,
  Pressable,
  ScrollView,
  Switch,
  Text,
  TextInput,
  View,
} from 'react-native';

import { AvatarPicker, type AvatarEditState } from '@/components/AvatarPicker';
import {
  THEME_PRESETS,
  radii,
  spacing,
  typography,
  MEDIA_TYPE_LABELS,
  type ThemePresetId,
} from '@/constants/theme';
import { useAppState } from '@/context/AppState';
import { useAuth } from '@/context/Auth';
import { useTheme } from '@/context/Theme';
import { useThemedStyles } from '@/hooks/useThemedStyles';
import { ApiError } from '@/services/api';
import {
  loadPreferences,
  updatePreferences,
  type AppPreferences,
} from '@/services/preferences';
import type { FeedFilter, MediaType } from '@/types';

const FEED_FILTERS: FeedFilter[] = ['all', 'movie', 'show', 'book', 'music'];
const ADD_TYPES: MediaType[] = ['movie', 'show', 'book', 'music'];

export default function SettingsScreen() {
  const { signOut } = useAuth();
  const { currentUser, updateProfile, uploadAvatar, removeAvatar } = useAppState();
  const { preset, setPreset, colors } = useTheme();
  const styles = useThemedStyles(
    useCallback(
      (c) => ({
        screen: { flex: 1, backgroundColor: c.bg },
        content: { padding: spacing.lg, paddingBottom: spacing.xxl },
        section: {
          ...typography.title,
          color: c.text,
          fontSize: 18,
          marginTop: spacing.xl,
          marginBottom: spacing.md,
        },
        label: {
          ...typography.label,
          color: c.textMuted,
          marginBottom: spacing.sm,
          marginTop: spacing.md,
          textTransform: 'uppercase' as const,
          letterSpacing: 0.8,
          fontSize: 11,
        },
        hint: { ...typography.caption, color: c.textMuted, marginBottom: spacing.md },
        input: {
          ...typography.body,
          backgroundColor: c.surface,
          borderWidth: 1,
          borderColor: c.border,
          borderRadius: radii.md,
          paddingHorizontal: spacing.md,
          paddingVertical: 12,
          color: c.text,
        },
        bio: { minHeight: 88, textAlignVertical: 'top' as const },
        locked: { ...typography.body, color: c.textSecondary },
        privacyRow: {
          flexDirection: 'row' as const,
          alignItems: 'center' as const,
          gap: spacing.md,
          marginTop: spacing.lg,
        },
        privacyTitle: { ...typography.headline, color: c.text, fontSize: 15 },
        privacyHint: { ...typography.caption, color: c.textMuted, marginTop: 4 },
        message: { ...typography.body, color: c.teal, marginTop: spacing.md },
        messageError: { ...typography.body, color: c.coral, marginTop: spacing.md },
        save: {
          marginTop: spacing.lg,
          backgroundColor: c.accent,
          borderRadius: radii.md,
          paddingVertical: 14,
          alignItems: 'center' as const,
        },
        saveIdle: {
          marginTop: spacing.lg,
          backgroundColor: c.surface,
          borderRadius: radii.md,
          borderWidth: 1,
          borderColor: c.border,
          paddingVertical: 14,
          alignItems: 'center' as const,
        },
        saveText: { ...typography.bodyBold, color: c.bg, fontSize: 16 },
        saveTextIdle: { ...typography.bodyBold, color: c.textMuted, fontSize: 16 },
        themeRow: { gap: spacing.md },
        themeCard: {
          backgroundColor: c.surface,
          borderWidth: 1,
          borderColor: c.border,
          borderRadius: radii.md,
          padding: spacing.md,
        },
        themeCardActive: {
          borderColor: c.accent,
          backgroundColor: c.accentSoft,
        },
        swatchRow: { flexDirection: 'row' as const, gap: 8, marginBottom: 8 },
        swatch: {
          width: 28,
          height: 28,
          borderRadius: 8,
          borderWidth: 1,
          borderColor: c.border,
        },
        themeLabel: { ...typography.bodyBold, color: c.text },
        chipRow: { flexDirection: 'row' as const, flexWrap: 'wrap' as const, gap: spacing.sm },
        chip: {
          paddingHorizontal: 12,
          paddingVertical: 8,
          borderRadius: radii.pill,
          backgroundColor: c.surface,
          borderWidth: 1,
          borderColor: c.border,
        },
        chipActive: {
          backgroundColor: c.accentSoft,
          borderColor: c.accentDim,
        },
        chipText: { ...typography.label, color: c.textSecondary },
        chipTextActive: { color: c.accent },
        linkRow: {
          paddingVertical: spacing.md,
          borderBottomWidth: 1,
          borderBottomColor: c.border,
        },
        linkText: { ...typography.body, color: c.accent },
        logout: { paddingVertical: spacing.md },
        logoutText: { ...typography.bodyBold, color: c.coral },
        discardScrim: {
          flex: 1,
          backgroundColor: 'rgba(0,0,0,0.45)',
          justifyContent: 'center' as const,
          paddingHorizontal: spacing.xl,
        },
        discardCard: {
          backgroundColor: c.surface,
          borderRadius: radii.lg,
          borderWidth: 1,
          borderColor: c.border,
          padding: spacing.lg,
          gap: spacing.sm,
        },
        discardTitle: { ...typography.headline, color: c.text },
        discardBody: { ...typography.body, color: c.textSecondary, fontSize: 14, lineHeight: 20 },
        discardActions: {
          flexDirection: 'row' as const,
          justifyContent: 'flex-end' as const,
          gap: spacing.sm,
          marginTop: spacing.sm,
        },
        discardStay: {
          paddingHorizontal: 14,
          paddingVertical: 10,
        },
        discardStayText: { ...typography.label, color: c.textSecondary },
        discardLeave: {
          backgroundColor: c.coral,
          borderRadius: radii.md,
          paddingHorizontal: 14,
          paddingVertical: 10,
        },
        discardLeaveText: { ...typography.bodyBold, color: c.bg },
      }),
      [],
    ),
  );

  const [displayName, setDisplayName] = useState(currentUser.displayName);
  const [bio, setBio] = useState(currentUser.bio ?? '');
  const [isPublic, setIsPublic] = useState(currentUser.isPublic);
  const [avatarEdit, setAvatarEdit] = useState<AvatarEditState>({ status: 'saved' });
  const [prefs, setPrefs] = useState<AppPreferences | null>(null);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [messageError, setMessageError] = useState(false);
  const [discardOpen, setDiscardOpen] = useState(false);
  const [allowLeave, setAllowLeave] = useState(false);
  const pendingRepeat = useRef<(() => void) | null>(null);

  const resetDraft = useCallback(() => {
    setDisplayName(currentUser.displayName);
    setBio(currentUser.bio ?? '');
    setIsPublic(currentUser.isPublic);
    setAvatarEdit({ status: 'saved' });
    setMessage(null);
  }, [currentUser]);

  useEffect(() => {
    setDisplayName(currentUser.displayName);
    setBio(currentUser.bio ?? '');
    setIsPublic(currentUser.isPublic);
    setAvatarEdit({ status: 'saved' });
    setAllowLeave(false);
  }, [currentUser]);

  useEffect(() => {
    void loadPreferences().then(setPrefs);
  }, []);

  const dirty = useMemo(() => {
    const nameChanged = displayName.trim() !== currentUser.displayName;
    const bioChanged = bio.trim() !== (currentUser.bio ?? '');
    const privacyChanged = isPublic !== currentUser.isPublic;
    const avatarChanged = avatarEdit.status !== 'saved';
    return nameChanged || bioChanged || privacyChanged || avatarChanged;
  }, [displayName, bio, isPublic, avatarEdit, currentUser]);

  const preventLeave = dirty && !saving && !allowLeave;

  usePreventRemove(preventLeave, ({ repeat }) => {
    pendingRepeat.current = repeat;
    setDiscardOpen(true);
  });

  useEffect(() => {
    if (!allowLeave || !pendingRepeat.current) return;
    const resume = pendingRepeat.current;
    pendingRepeat.current = null;
    resume();
  }, [allowLeave]);

  const stayOnSettings = () => {
    setDiscardOpen(false);
    pendingRepeat.current = null;
  };

  const leaveWithoutSaving = () => {
    setDiscardOpen(false);
    resetDraft();
    setAllowLeave(true);
  };

  const onSaveProfile = async () => {
    if (!displayName.trim() || saving || !dirty) return;
    setSaving(true);
    setMessage(null);
    setMessageError(false);
    try {
      if (avatarEdit.status === 'pending') {
        await uploadAvatar(avatarEdit.form);
      } else if (avatarEdit.status === 'cleared') {
        await removeAvatar();
      }
      await updateProfile({
        displayName: displayName.trim(),
        bio: bio.trim(),
        isPublic,
      });
      setAvatarEdit({ status: 'saved' });
      setAllowLeave(false);
      setMessage('Profile saved');
    } catch (error) {
      setMessageError(true);
      setMessage(error instanceof ApiError ? error.message : 'Could not save');
    } finally {
      setSaving(false);
    }
  };

  const patchPrefs = async (patch: Partial<AppPreferences>) => {
    const next = await updatePreferences(patch);
    setPrefs(next);
  };

  const canSave = dirty && Boolean(displayName.trim()) && !saving;

  return (
    <>
    <ScrollView style={styles.screen} contentContainerStyle={styles.content}>
      <Text style={styles.section}>Profile</Text>
      <AvatarPicker
        size={88}
        editState={avatarEdit}
        onEditStateChange={(next) => {
          setAvatarEdit(next);
          setMessage(null);
        }}
      />
      <Text style={styles.label}>Display name</Text>
      <TextInput
        value={displayName}
        onChangeText={(value) => {
          setDisplayName(value);
          setMessage(null);
        }}
        style={styles.input}
        placeholderTextColor={colors.textMuted}
      />

      <Text style={styles.label}>Username</Text>
      <Text style={styles.locked}>@{currentUser.username}</Text>

      {currentUser.email ? (
        <>
          <Text style={styles.label}>Email</Text>
          <Text style={styles.locked}>{currentUser.email}</Text>
        </>
      ) : null}

      <Text style={styles.label}>Bio</Text>
      <TextInput
        value={bio}
        onChangeText={(value) => {
          setBio(value);
          setMessage(null);
        }}
        placeholder="A line about what you watch, read, and listen to"
        placeholderTextColor={colors.textMuted}
        style={[styles.input, styles.bio]}
        multiline
      />

      <View style={styles.privacyRow}>
        <View style={{ flex: 1 }}>
          <Text style={styles.privacyTitle}>Public profile</Text>
          <Text style={styles.privacyHint}>
            {isPublic
              ? 'Anyone signed in can see your diary and reviews.'
              : 'Only friends can see your diary, reviews, and comments.'}
          </Text>
        </View>
        <Switch
          value={isPublic}
          onValueChange={(value) => {
            setIsPublic(value);
            setMessage(null);
          }}
          trackColor={{ false: colors.border, true: colors.accentDim }}
          thumbColor={isPublic ? colors.accent : colors.textSecondary}
        />
      </View>

      <Pressable
        onPress={() => void onSaveProfile()}
        disabled={!canSave}
        style={canSave ? styles.save : styles.saveIdle}
      >
        <Text style={canSave ? styles.saveText : styles.saveTextIdle}>
          {saving ? 'Saving…' : 'Save profile'}
        </Text>
      </Pressable>
      {message ? (
        <Text style={messageError ? styles.messageError : styles.message}>{message}</Text>
      ) : null}

      <Text style={styles.section}>Appearance</Text>
      <Text style={styles.hint}>Pick a palette — applies across the app.</Text>
      <View style={styles.themeRow}>
        {(Object.keys(THEME_PRESETS) as ThemePresetId[]).map((id) => {
          const theme = THEME_PRESETS[id];
          const active = preset === id;
          return (
            <Pressable
              key={id}
              onPress={() => setPreset(id)}
              style={[styles.themeCard, active && styles.themeCardActive]}
            >
              <View style={styles.swatchRow}>
                <View style={[styles.swatch, { backgroundColor: theme.colors.bg }]} />
                <View style={[styles.swatch, { backgroundColor: theme.colors.surface }]} />
                <View style={[styles.swatch, { backgroundColor: theme.colors.accent }]} />
              </View>
              <Text style={[styles.themeLabel, active && { color: colors.accent }]}>
                {theme.label}
              </Text>
            </Pressable>
          );
        })}
      </View>

      <Text style={styles.section}>Preferences</Text>
      {prefs ? (
        <>
          <Text style={styles.label}>Default Explore filter</Text>
          <View style={styles.chipRow}>
            {FEED_FILTERS.map((value) => (
              <Pressable
                key={value}
                onPress={() => void patchPrefs({ defaultExploreFilter: value })}
                style={[styles.chip, prefs.defaultExploreFilter === value && styles.chipActive]}
              >
                <Text
                  style={[
                    styles.chipText,
                    prefs.defaultExploreFilter === value && styles.chipTextActive,
                  ]}
                >
                  {MEDIA_TYPE_LABELS[value]}
                </Text>
              </Pressable>
            ))}
          </View>

          <Text style={styles.label}>Default Feed filter</Text>
          <View style={styles.chipRow}>
            {FEED_FILTERS.map((value) => (
              <Pressable
                key={value}
                onPress={() => void patchPrefs({ defaultFeedFilter: value })}
                style={[styles.chip, prefs.defaultFeedFilter === value && styles.chipActive]}
              >
                <Text
                  style={[
                    styles.chipText,
                    prefs.defaultFeedFilter === value && styles.chipTextActive,
                  ]}
                >
                  {MEDIA_TYPE_LABELS[value]}
                </Text>
              </Pressable>
            ))}
          </View>

          <Text style={styles.label}>Default Add type</Text>
          <View style={styles.chipRow}>
            {ADD_TYPES.map((value) => (
              <Pressable
                key={value}
                onPress={() => void patchPrefs({ defaultAddType: value })}
                style={[styles.chip, prefs.defaultAddType === value && styles.chipActive]}
              >
                <Text
                  style={[
                    styles.chipText,
                    prefs.defaultAddType === value && styles.chipTextActive,
                  ]}
                >
                  {MEDIA_TYPE_LABELS[value]}
                </Text>
              </Pressable>
            ))}
          </View>
        </>
      ) : null}

      <Text style={styles.section}>Shortcuts</Text>
      <Link href="/friends" asChild>
        <Pressable style={styles.linkRow}>
          <Text style={styles.linkText}>Friends</Text>
        </Pressable>
      </Link>
      <Link href={'/lists' as Href} asChild>
        <Pressable style={styles.linkRow}>
          <Text style={styles.linkText}>Lists</Text>
        </Pressable>
      </Link>
      <Link href="/my-comments" asChild>
        <Pressable style={styles.linkRow}>
          <Text style={styles.linkText}>My comments</Text>
        </Pressable>
      </Link>

      <Text style={styles.section}>Account</Text>
      <Pressable onPress={() => void signOut()} style={styles.logout}>
        <Text style={styles.logoutText}>Sign out</Text>
      </Pressable>
    </ScrollView>

    <Modal
      visible={discardOpen}
      transparent
      animationType="fade"
      onRequestClose={stayOnSettings}
    >
      <View style={styles.discardScrim}>
        <View style={styles.discardCard}>
          <Text style={styles.discardTitle}>Discard changes?</Text>
          <Text style={styles.discardBody}>
            Your changes won’t be saved. Are you sure you want to leave?
          </Text>
          <View style={styles.discardActions}>
            <Pressable style={styles.discardStay} onPress={stayOnSettings}>
              <Text style={styles.discardStayText}>Stay</Text>
            </Pressable>
            <Pressable style={styles.discardLeave} onPress={leaveWithoutSaving}>
              <Text style={styles.discardLeaveText}>Leave</Text>
            </Pressable>
          </View>
        </View>
      </View>
    </Modal>
    </>
  );
}
