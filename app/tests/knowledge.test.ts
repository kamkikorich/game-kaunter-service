import { describe, expect, it } from 'vitest';
import { knowledge } from '../src/community/knowledge';

const topic = (id: string) => {
  const entry = knowledge.find(record => record.id === id);
  if (!entry) throw new Error('Missing knowledge topic ' + id);
  return entry;
};

describe('Community knowledge', () => {
  it('keeps one bilingual entry per topic and identifies the relevant Acts', () => {
    expect(new Set(knowledge.map(record => record.id)).size).toBe(knowledge.length);
    for (const entry of knowledge) {
      for (const field of [entry.name, entry.description]) {
        expect(field.ms.trim()).not.toBe('');
        expect(field.en.trim()).not.toBe('');
        expect(field.ms).not.toBe(field.en);
      }
      expect(entry.law).toMatch(/Akta (4|789|800|838)\b/);
      expect(entry.description.ms + entry.description.en).not.toMatch(/RM\s*\d|\d\s*%/);
    }
    for (const [id, act] of Object.entries({
      pekerja: 4, invalidity: 4, survivors: 4, rehabilitation: 4, kerjaya: 800,
      kendiri: 789, 'kendiri-sectors': 789, kasih: 838, lindung24: 4, foreign: 4,
    })) expect(topic(id).law).toContain('Akta ' + act);
    for (const id of ['employer', 'domestic']) {
      expect(topic(id).law).toContain('Akta 4');
      expect(topic(id).law).toContain('Akta 800');
    }
  });

  it('retains official HTTPS provenance and valid ISO review dates without contacting any host', () => {
    const iso = (day: string) => new Date(day).toISOString().slice(0, 10);
    for (const entry of knowledge) {
      for (const href of [entry.source, ...entry.supporting ?? []]) {
        const url = new URL(href);
        expect(url.protocol).toBe('https:');
        expect(['perkeso.gov.my', 'www.perkeso.gov.my']).toContain(url.host);
        expect(url.pathname).not.toBe('/');
      }
      expect(iso(entry.reviewed)).toBe(entry.reviewed);
      if (entry.effective !== null) {
        expect(iso(entry.effective)).toBe(entry.effective);
        expect(entry.effective <= entry.reviewed).toBe(true);
      }
      expect(['VERIFIED', 'REQUIRES_DOMAIN_REVIEW']).toContain(entry.status);
    }
  });

  it('separates extensions of cover from the unresolved local SKBBK transition', () => {
    expect(topic('domestic').effective).toBe('2021-06-01');
    expect(topic('foreign').effective).toBe('2019-01-01');
    expect(topic('foreign-invalidity').effective).toBe('2024-07-01');
    expect(topic('lindung24').effective).toBe('2026-06-01');
    expect(topic('skbbk-foreign')).toMatchObject({ effective: '2026-06-01', status: 'VERIFIED' });
    const local = topic('skbbk-local');
    expect(local).toMatchObject({ effective: null, status: 'REQUIRES_DOMAIN_REVIEW' });
    expect(local.supporting?.length).toBeGreaterThanOrEqual(2);
    expect(local.description.ms).toContain('PERKESO');
    expect(local.description.en).toContain('PERKESO');
  });
});
