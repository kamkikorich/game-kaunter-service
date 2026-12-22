/**
 * Zero-PII shareable scorecard formatter & safe browser Web Share / clipboard helper.
 */
import type { Lang } from '../i18n';
import type { ShiftDifficultyId, ShiftResult } from './ShiftGame';

/** A friendly target, never trusted for rewards, progression or records. */
export function dailyInviteUrl(base: string, day: string, difficulty: ShiftDifficultyId, points: number): string {
  const query = new URLSearchParams({ intro: '1', mode: 'daily', date: day, difficulty, beat: String(Math.round(points)) });
  return base + '?' + query;
}

export function dailyTarget(params: URLSearchParams, day: string, difficulty: ShiftDifficultyId): number | null {
  const score = params.get('beat') ?? '';
  if (params.get('mode') !== 'daily' || params.get('date') !== day || params.get('difficulty') !== difficulty
    || !/^[1-9]\d{0,6}$/.test(score)) return null;
  return Number(score);
}

export interface ShareSummaryOptions {
  lang: Lang;
  modeLabel: string;
  difficultyLabel: string;
  result: ShiftResult;
  url: string;
}

export function buildShareSummary(opts: ShareSummaryOptions): string {
  const { lang, modeLabel, difficultyLabel, result, url } = opts;
  const stars = '★'.repeat(Math.max(0, result.stars)) + '☆'.repeat(Math.max(0, 3 - result.stars));
  const score = Math.max(0, Math.round(result.score.total)).toLocaleString('en-US');
  const status = result.passed
    ? (lang === 'en' ? 'Passed!' : 'Lulus!')
    : (lang === 'en' ? 'Retry' : 'Belum Lulus');
  const walkoutWord = lang === 'en' ? 'walkouts' : 'marah';
  const earnedMedals = result.medals.filter((m) => m.earned).map((m) => m.label);

  const lines = [
    `🏢 PERKESO Keningau 3D · ${modeLabel} (${difficultyLabel})`,
    `${stars} · ${score} PTS · ${status}`,
    `👥 ${result.served}/${result.targetServed} · ⚡ ${Math.round(result.minCounterEnergy)}% · 😊 ${result.walkouts} ${walkoutWord}`,
  ];
  if (earnedMedals.length > 0) {
    lines.push(`🏅 ${earnedMedals.join(' · ')}`);
  }
  lines.push(url);
  return lines.join('\n');
}

export async function shareScoreText(opts: {
  title: string;
  text: string;
  url: string;
}): Promise<'shared' | 'copied' | 'failed' | 'cancelled'> {
  if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
    try {
      const text = opts.text.endsWith(opts.url) ? opts.text.slice(0, -opts.url.length).trimEnd() : opts.text;
      await navigator.share({ title: opts.title, text, url: opts.url });
      return 'shared';
    } catch (err) {
      if (err && typeof err === 'object' && (err as { name?: string }).name === 'AbortError') {
        return 'cancelled';
      }
      // Fall through to clipboard copy if Web Share is rejected or unavailable.
    }
  }

  if (typeof navigator !== 'undefined' && navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
    try {
      await navigator.clipboard.writeText(opts.text);
      return 'copied';
    } catch {
      // Fall through to textarea fallback (works over LAN HTTP).
    }
  }

  if (typeof document !== 'undefined') {
    try {
      const ta = document.createElement('textarea');
      ta.value = opts.text;
      ta.setAttribute('readonly', '');
      ta.style.position = 'fixed';
      ta.style.left = '-9999px';
      document.body.appendChild(ta);
      ta.select();
      const ok = document.execCommand('copy');
      ta.remove();
      return ok ? 'copied' : 'failed';
    } catch {
      return 'failed';
    }
  }

  return 'failed';
}
