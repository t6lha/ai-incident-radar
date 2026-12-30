// Emails the day's password once per day. Never print the password: these logs are public.
import { readFileSync, writeFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { dayOf, dayEnds, passwordFor } from './lock.mjs';

export async function notify(state, env, now = new Date(), send = fetch) {
  const day = dayOf(now), again = env.RESEND_EMAIL === 'true';
  if (state.emailedDay === day && !again) return false;
  for (const k of ['RESEND_API_KEY', 'EMAIL_TO', 'SITE_URL']) if (!env[k]) throw new Error(`${k} is not set`);
  const until = dayEnds(day).toLocaleString('en-ZA', { timeZone: 'Africa/Johannesburg', weekday: 'long', day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' });
  const res = await send('https://api.resend.com/emails', {
    method: 'POST',
    headers: { authorization: `Bearer ${env.RESEND_API_KEY}`, 'content-type': 'application/json', 'idempotency-key': `radar-${day}${again ? `-${env.GITHUB_RUN_ID}` : ''}` },
    body: JSON.stringify({ from: 'AI Incident Radar <onboarding@resend.dev>', to: [env.EMAIL_TO], subject: `AI Incident Radar password for ${day}`,
      text: `Today's password:\n\n${passwordFor(env.SITE_SECRET, day)}\n\nOpen ${env.SITE_URL}\n\nIt works until about ${until}, when the next one is sent.` }),
    signal: AbortSignal.timeout(30000),
  });
  if (!res.ok) throw new Error(`The email service refused the message (error ${res.status})`);
  state.emailedDay = day;
  return true;
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const state = JSON.parse(readFileSync('data/data.json', 'utf8'));
  const sent = await notify(state, process.env);
  writeFileSync('data/data.json', JSON.stringify(state));
  console.log(sent ? 'Password email sent' : 'Password email already sent today');
}
