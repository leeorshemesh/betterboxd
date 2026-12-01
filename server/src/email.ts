import { env } from './env.js';

export function appOrigin(): string {
  const configured = env('APP_ORIGIN');
  if (configured) return configured.replace(/\/$/, '');
  const cors = env('CORS_ORIGIN')?.split(',')[0]?.trim();
  if (cors) return cors.replace(/\/$/, '');
  return 'http://localhost:8081';
}

export function isEmailConfigured(): boolean {
  return Boolean(env('RESEND_API_KEY'));
}

export async function sendPasswordResetEmail(options: {
  to: string;
  resetUrl: string;
}): Promise<void> {
  const apiKey = env('RESEND_API_KEY');
  const from = env('EMAIL_FROM') ?? 'Betterboxd <onboarding@resend.dev>';

  if (!apiKey) {
    console.info(`[password-reset] RESEND_API_KEY not set. Reset link for ${options.to}:`);
    console.info(options.resetUrl);
    return;
  }

  const res = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${apiKey}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      from,
      to: [options.to],
      subject: 'Reset your Betterboxd password',
      text: [
        'Reset your Betterboxd password using this link (expires in 1 hour):',
        options.resetUrl,
        '',
        'If you did not request this, you can ignore this email.',
      ].join('\n'),
      html: `
        <p>Reset your Betterboxd password with the link below. It expires in 1 hour.</p>
        <p><a href="${options.resetUrl}">Reset password</a></p>
        <p>If you did not request this, you can ignore this email.</p>
      `,
    }),
  });

  if (!res.ok) {
    const body = await res.text();
    console.error('Resend failed', res.status, body);
    throw new Error('Could not send reset email');
  }
}
