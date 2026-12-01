import { useEffect, useState } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useLocalSearchParams } from 'expo-router';

import { colors, radii, spacing, typography } from '@/constants/theme';
import { useAuth } from '@/context/Auth';
import { ApiError } from '@/services/api';

type Mode = 'in' | 'up' | 'forgot' | 'reset';

export default function SignInScreen() {
  const { signIn, signUp, requestPasswordReset, resetPassword } = useAuth();
  const params = useLocalSearchParams<{ reset?: string | string[] }>();
  const resetFromUrl = Array.isArray(params.reset) ? params.reset[0] : params.reset;

  const [mode, setMode] = useState<Mode>('in');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [username, setUsername] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [resetToken, setResetToken] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (resetFromUrl) {
      setResetToken(resetFromUrl);
      setMode('reset');
      setError(null);
      setInfo('Choose a new password for your account.');
    }
  }, [resetFromUrl]);

  const canSubmitAuth =
    !submitting &&
    email.trim().length > 0 &&
    password.length >= 8 &&
    (mode === 'in' || (username.trim().length >= 3 && displayName.trim().length > 0));

  const canSubmitForgot = !submitting && email.trim().length > 0;

  const canSubmitReset =
    !submitting &&
    resetToken.trim().length > 0 &&
    password.length >= 8 &&
    password === confirmPassword;

  const onSubmitAuth = async () => {
    if (!canSubmitAuth) return;
    setSubmitting(true);
    setError(null);
    setInfo(null);
    try {
      if (mode === 'in') {
        await signIn(email.trim(), password);
      } else {
        await signUp({
          email: email.trim(),
          password,
          username: username.trim(),
          displayName: displayName.trim(),
        });
      }
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Something went wrong');
    } finally {
      setSubmitting(false);
    }
  };

  const onSubmitForgot = async () => {
    if (!canSubmitForgot) return;
    setSubmitting(true);
    setError(null);
    setInfo(null);
    try {
      const result = await requestPasswordReset(email.trim());
      setInfo(
        result.devResetUrl
          ? `${result.message} Local reset link:\n${result.devResetUrl}`
          : result.message,
      );
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Something went wrong');
    } finally {
      setSubmitting(false);
    }
  };

  const onSubmitReset = async () => {
    if (!canSubmitReset) return;
    setSubmitting(true);
    setError(null);
    setInfo(null);
    try {
      await resetPassword(resetToken.trim(), password);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Something went wrong');
    } finally {
      setSubmitting(false);
    }
  };

  const heading =
    mode === 'forgot'
      ? 'Reset your password'
      : mode === 'reset'
        ? 'Choose a new password'
        : mode === 'in'
          ? 'Welcome back'
          : 'Create your account';

  const sub =
    mode === 'forgot'
      ? 'Enter the email on your account. We’ll send a reset link if it matches.'
      : mode === 'reset'
        ? 'Your new password must be at least 8 characters.'
        : mode === 'in'
          ? 'Sign in with the email and password for this environment (local and deployed accounts are separate).'
          : 'Pick a username. You can change your display name later.';

  return (
    <KeyboardAvoidingView
      style={styles.screen}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <Text style={styles.brand}>Betterboxd</Text>
        <Text style={styles.heading}>{heading}</Text>
        <Text style={styles.sub}>{sub}</Text>

        {mode === 'up' ? (
          <>
            <Text style={styles.label}>Display name</Text>
            <TextInput
              value={displayName}
              onChangeText={setDisplayName}
              placeholder="John Smith"
              placeholderTextColor={colors.textMuted}
              autoComplete="off"
              textContentType="none"
              importantForAutofill="no"
              style={styles.input}
            />
            <Text style={styles.label}>Username</Text>
            <TextInput
              value={username}
              onChangeText={setUsername}
              autoCapitalize="none"
              autoCorrect={false}
              placeholder="johnsmith"
              placeholderTextColor={colors.textMuted}
              autoComplete="off"
              textContentType="none"
              importantForAutofill="no"
              style={styles.input}
            />
          </>
        ) : null}

        {mode === 'in' || mode === 'up' || mode === 'forgot' ? (
          <>
            <Text style={styles.label}>Email</Text>
            <TextInput
              value={email}
              onChangeText={setEmail}
              autoCapitalize="none"
              autoCorrect={false}
              keyboardType="email-address"
              autoComplete={mode === 'up' || mode === 'forgot' ? 'off' : 'email'}
              textContentType={mode === 'up' || mode === 'forgot' ? 'none' : 'emailAddress'}
              importantForAutofill={mode === 'up' || mode === 'forgot' ? 'no' : 'yes'}
              placeholder="you@example.com"
              placeholderTextColor={colors.textMuted}
              style={styles.input}
            />
          </>
        ) : null}

        {mode === 'in' || mode === 'up' || mode === 'reset' ? (
          <>
            <Text style={styles.label}>{mode === 'reset' ? 'New password' : 'Password'}</Text>
            <TextInput
              value={password}
              onChangeText={setPassword}
              secureTextEntry
              autoComplete={mode === 'up' || mode === 'reset' ? 'new-password' : 'password'}
              textContentType={mode === 'up' || mode === 'reset' ? 'newPassword' : 'password'}
              placeholder="At least 8 characters"
              placeholderTextColor={colors.textMuted}
              style={styles.input}
            />
          </>
        ) : null}

        {mode === 'reset' ? (
          <>
            <Text style={styles.label}>Confirm password</Text>
            <TextInput
              value={confirmPassword}
              onChangeText={setConfirmPassword}
              secureTextEntry
              autoComplete="new-password"
              textContentType="newPassword"
              placeholder="Repeat new password"
              placeholderTextColor={colors.textMuted}
              style={styles.input}
            />
            {password.length >= 8 && confirmPassword.length > 0 && password !== confirmPassword ? (
              <Text style={styles.error}>Passwords do not match</Text>
            ) : null}
          </>
        ) : null}

        {error ? <Text style={styles.error}>{error}</Text> : null}
        {info ? <Text style={styles.info}>{info}</Text> : null}

        <Pressable
          onPress={() => {
            if (mode === 'forgot') void onSubmitForgot();
            else if (mode === 'reset') void onSubmitReset();
            else void onSubmitAuth();
          }}
          disabled={
            mode === 'forgot'
              ? !canSubmitForgot
              : mode === 'reset'
                ? !canSubmitReset
                : !canSubmitAuth
          }
          style={[
            styles.submit,
            (mode === 'forgot'
              ? !canSubmitForgot
              : mode === 'reset'
                ? !canSubmitReset
                : !canSubmitAuth) && styles.submitDisabled,
          ]}
        >
          <Text style={styles.submitText}>
            {submitting
              ? 'Please wait…'
              : mode === 'forgot'
                ? 'Send reset link'
                : mode === 'reset'
                  ? 'Update password'
                  : mode === 'in'
                    ? 'Sign in'
                    : 'Create account'}
          </Text>
        </Pressable>

        {mode === 'in' ? (
          <Pressable
            onPress={() => {
              setMode('forgot');
              setError(null);
              setInfo(null);
              setPassword('');
            }}
            style={styles.switchMode}
          >
            <Text style={styles.switchText}>Forgot password?</Text>
          </Pressable>
        ) : null}

        <Pressable
          onPress={() => {
            if (mode === 'forgot' || mode === 'reset') {
              setMode('in');
              setResetToken('');
              setConfirmPassword('');
            } else {
              setMode(mode === 'in' ? 'up' : 'in');
            }
            setError(null);
            setInfo(null);
          }}
          style={styles.switchMode}
        >
          <Text style={styles.switchText}>
            {mode === 'forgot' || mode === 'reset'
              ? 'Back to sign in'
              : mode === 'in'
                ? 'Need an account? Sign up'
                : 'Already have an account? Sign in'}
          </Text>
        </Pressable>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bg },
  content: { padding: spacing.xl, paddingTop: spacing.xxl * 2, gap: 4 },
  brand: { ...typography.display, color: colors.accent, fontSize: 28, marginBottom: spacing.lg },
  heading: { ...typography.title, color: colors.text },
  sub: { ...typography.body, color: colors.textSecondary, marginBottom: spacing.lg },
  label: {
    ...typography.label,
    color: colors.textMuted,
    marginTop: spacing.md,
    marginBottom: spacing.sm,
    textTransform: 'uppercase',
    letterSpacing: 0.8,
    fontSize: 11,
  },
  input: {
    ...typography.body,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radii.md,
    paddingHorizontal: spacing.md,
    paddingVertical: 12,
    color: colors.text,
  },
  error: { ...typography.body, color: colors.coral, marginTop: spacing.md },
  info: { ...typography.body, color: colors.teal, marginTop: spacing.md },
  submit: {
    marginTop: spacing.xl,
    backgroundColor: colors.accent,
    borderRadius: radii.md,
    paddingVertical: 14,
    alignItems: 'center',
  },
  submitDisabled: { opacity: 0.4 },
  submitText: { ...typography.bodyBold, color: colors.bg, fontSize: 16 },
  switchMode: { marginTop: spacing.lg, alignItems: 'center' },
  switchText: { ...typography.body, color: colors.accent },
});
