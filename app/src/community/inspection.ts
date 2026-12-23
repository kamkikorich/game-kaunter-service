import './inspection.css';
import { acts, beginInspection, evidence, inspect, premises, type InspectionAction, type Inspector } from './inspectionGame';

interface InspectionOptions {
  lang: 'ms' | 'en';
  day: number;
  finish: (result: { score: number; staffId: string; followUp: string; title: string }) => void;
  travel?: (staffId: string, away: boolean) => void;
}

const inspectors = { staff_farhan: 'Farhan', staff_johan: 'Johan' } as const;
type Choice = Exclude<InspectionAction['type'], 'site' | 'staff' | 'mark'>;

// The shapes and routes are hand drawn. This is a play field, not a geographic map.
function valley(site: number, travelling: boolean, label: string, animate = true) {
  const [x, y] = premises[site].location;
  const road = 'M53 89 Q93 73 146 73 Q210 69 265 77 Q312 79 356 92 C389 116 381 151 351 183 Q317 210 254 199 L139 188 Q83 184 44 176 C13 165 11 107 53 89Z M146 73 Q157 110 201 134 L254 199 M139 188 Q173 172 201 134 Q240 118 265 77 M44 176 Q96 113 201 134 Q315 131 351 183';
  const route = `M201 134 Q${(201 + x) / 2} ${y < 134 ? y + 35 : y - 30} ${x} ${y}`;
  const trees = [[9,91],[18,82],[78,74],[87,64],[117,100],[188,85],[195,77],[205,86],[310,66],[320,73],[392,91],[9,183],[20,198],[69,217],[78,226],[102,162],[285,174],[297,168],[302,184],[388,207],[381,219]];
  const houses = [[76,116],[93,111],[110,118],[242,128],[262,122],[278,133],[307,124],[320,134],[167,221],[179,225]];
  return `<div class="insp-valley" role="group" aria-label="${label}">
    <svg viewBox="0 0 400 238" aria-hidden="true">
      <defs>
        <linearGradient id="kin-sky" x2="0" y2="1"><stop stop-color="#8cd6db"/><stop offset="1" stop-color="#fff0bd"/></linearGradient>
        <linearGradient id="kin-fields" x2=".25" y2="1"><stop stop-color="#a8d888"/><stop offset=".6" stop-color="#d5e99c"/><stop offset="1" stop-color="#78c59b"/></linearGradient>
        <pattern id="kin-rice" width="7" height="5" patternUnits="userSpaceOnUse" patternTransform="rotate(-27)">
          <path stroke="#609b67" d="M0 0H7" stroke-width="3"/>
        </pattern>
        <g id="kin-palm"><ellipse rx="9" ry="3" fill="#2b775e" opacity=".3"/>
          <path d="M0 0q2-8 0-16" fill="none" stroke="#916b49" stroke-width="2.5"/>
          <path d="M0-13q-7-2-9 5-1-9 8-8-8-3-8-1 4-6 9-1 4-8 10-3l-8 5q10-2 9 6-4-5-9-3 5 3 3 8-2-6-5-8" fill="#257254"/>
        </g>
        <g id="kin-house"><ellipse rx="12" ry="3" fill="#387257" opacity=".35"/>
          <path d="M-8 0v-10H7V0" fill="#ffebb9"/><path d="M-11-7l4-7H6l5 7" fill="#bc5243"/>
          <path d="M-5-5h3v5h-3zm6 0h4v3H1z" fill="#556973"/>
        </g>
      </defs>
      <path fill="url(#kin-fields)" d="M0 0h400v238H0z"/>
      <path fill="url(#kin-sky)" d="M0 0h400v57H0z"/>
      <circle cx="300" cy="28" r="17" fill="#fff3b0"/>
      <path fill="#fffcee" opacity=".8" d="M19 27q3-7 13-6 8-17 21-3 13-4 20 9zm197-8q4-5 10-4 7-12 16 0 8-1 10 4z"/>
      <path fill="#719d9e" d="M0 34l34 10 25-8 24 7 45-32 34 22 14-5 17 11 17-5 17 5 21-12 48 20 32-21 39 14 33-15V59H0Z"/>
      <path fill="#377f72" d="M0 31q70 30 111 8t103 10q38-17 81-2t105-7V70Q226 42 0 66"/>
      <path fill="#7bb876" d="M0 45Q95 64 177 52T400 54V80Q249 53 0 77"/>
      <path fill="#80bd79" d="M0 151L122 198 97 238H0zM320 61l80 10v98l-37-23zM207 238l92-27 101 8v19z"/>
      <path fill="url(#kin-rice)" opacity=".7" d="M0 204l43-13 72 18-18 29H0zM312 72l90 9v70l-51-18zM235 238l64-23 101 7v16z"/>
      <path d="M231 56C186 86 253 127 199 156S225 218 177 250" fill="none" stroke="#78c9cd" stroke-width="12"/>
      <path d="M231 56C186 86 253 127 199 156S225 218 177 250" fill="none" stroke="#c8f6dd" stroke-dasharray="12 9 6 17" stroke-width="2"/>
      <path d="${road}" fill="none" stroke="#adab77" stroke-width="11"/>
      <path d="${road}" fill="none" stroke="#fff4ca" stroke-width="8"/>
      ${trees.map(([x,y]) => `<use x="${x}" y="${y}" href="#kin-palm"/>`).join('')}
      ${houses.map(([x,y]) => `<use x="${x}" y="${y}" href="#kin-house"/>`).join('')}
      <path d="${route}" fill="none" stroke="#134764" stroke-width="3" stroke-dasharray="5 4"/>
      <g transform="translate(201 134)">
        <ellipse rx="21" ry="6" fill="#347e70" opacity=".38"/>
        <path fill="#fffde7" d="M-15 0v-19h30V0z"/><path fill="#214c74" d="M-20-16l6-8h28l6 8zM-12-12h24v4h-24zM-4-6h8v6h-8z"/>
        <path d="M0-24v-10" stroke="#334854"/><path fill="#da5246" d="M0-34h10l-3 3 3 3H0"/>
      </g>
      ${travelling && animate ? `<circle r="6" stroke="white" stroke-width="2" fill="#dd4c37"><animateMotion dur="1.25s" path="${route}" fill="freeze"/></circle>` : ''}
    </svg>
    ${premises.map((p, i) => travelling && i !== site ? '' : `
      <button type="button" class="insp-pin" data-site="${i}" aria-pressed="${i === site}"
        aria-label="${i + 1} · ${p.name}" title="${p.name}" ${travelling ? 'disabled' : ''}
        style="left:${p.location[0] / 4}%;top:${p.location[1] * 100 / 238}%"><span>${i + 1}</span></button>`).join('')}
  </div>`;
}

export function startInspection(host: HTMLElement, options: InspectionOptions): void {
  const { lang, finish, travel } = options;
  const t = (ms: string, en: string) => lang === 'ms' ? ms : en;
  let state = beginInspection(options.day);
  const root = document.createElement('section');
  root.className = 'insp';
  root.lang = lang;
  host.replaceChildren(root);
  host.scrollTop = 0;

  function render() {
    const { site, staffId, stage, findings, score, feedback } = state;
    const p = premises[site];
    const officer = inspectors[staffId];
    const actName = (act: number) => t('Akta', 'Act') + ' ' + act;
    const gaps = acts.filter(a => !evidence(state, a).match).map(actName).join(' + ');
    const followUp = gaps
      ? t(`Salinan ${gaps} disemak semula bersama majikan.`, `Rechecked ${gaps} copies with the employer.`)
      : t('Majikan kini boleh menyemak kedua-dua fail.', 'The employer can now check both files.');
    const actions: InspectionAction[] = [];
    function bind(action: InspectionAction) {
      return `data-click="${actions.push(action) - 1}"`;
    }
    const button = (type: Choice, label: string, primary = true, disabled = false) =>
      `<button type="button" ${bind({ type })} data-inspect="${type}" class="insp-action ${primary ? 'is-primary' : ''}" ${disabled ? 'disabled' : ''}>${label}</button>`;
    const heading = (label: string) => `<h3 tabindex="-1">${label}</h3>`;
    const quote = (who: string, line: string) => `<blockquote><b>${who}</b>“${line}”</blockquote>`;
    const note = (msg: string) => `<p class="insp-note" role="status">${msg}</p>`;
    const summary = acts.map(a => {
      const { payroll, copy, match } = evidence(state, a);
      return `<div class="insp-pair"><b>${actName(a)}</b><span>${match
        ? t('Sepadan', 'Match')
        : copy.count !== payroll.count ? t(`${copy.count} berbanding ${payroll.count} pekerja`, `${copy.count} vs ${payroll.count} staff`)
          : t(`${copy.batch} berbanding ${payroll.batch}`, `${copy.batch} vs ${payroll.batch}`)}</span></div>`;
    }).join('');
    function responses(first: string, second: string) {
      return (site + state.day) % 2 ? first + second : second + first;
    }
    const employer = t('Majikan', 'Employer');
    let body = '';
    switch (stage) {
      case 'map':
        body = `${heading(t('Pilih lokasi lawatan', 'Choose a visit'))}
          ${valley(site, false, t('Peta rekaan Keningau', 'Fictional Keningau map'))}
          <div class="insp-file" aria-live="polite"><div class="insp-kicker">0${site + 1} / 08 · ${p.workers} ${t('pekerja', 'workers')}</div>
          <strong>${p.name}</strong><p>${t(...p.hint)}</p></div>
          <div class="insp-pair"><b>${t('Adrian · Pilih pemeriksa', 'Adrian · Assign inspector')}</b></div>
          <div class="insp-row">${(Object.keys(inspectors) as Inspector[]).map(id =>
            `<button type="button" data-staff="${id}" ${bind({ type:'staff', staffId:id })} aria-pressed="${staffId === id}">${inspectors[id]}</button>`).join('')}</div>
          ${button('depart', t(`Hantar ${officer}`, `Send ${officer}`))}`;
        break;
      case 'meet':
        body = `${heading(p.name)}${valley(site, true, p.name, !matchMedia('(prefers-reduced-motion: reduce)').matches && !feedback)}
          ${quote(employer, t(...p.owner))}
          ${feedback ? note(t('Majikan teragak-agak. Dengar kebimbangannya dahulu.', 'The employer hesitates. Hear their concern first.')) : ''}
          ${responses(button('listen', t('Mari kita semak bersama. Apa yang berubah?', 'Let’s check together. What changed?'), false),
            button('rush', t('Saya perlu fail sahaja. Kita kesuntukan masa.', 'Just hand over the files. We’re short on time.'), false))}`;
        break;
      case 'compare':
        body = `${heading(t('Bandingkan dua fail', 'Compare both files'))}
          <p>${t('Padankan bilangan pekerja dan kod kelompok dengan daftar gaji bagi setiap fail.', 'Check both the headcount and the batch code against payroll for each file.')}</p>
          ${acts.map(a => {
            const { payroll, copy } = evidence(state, a);
            return `<div class="insp-file" role="group" aria-label="${actName(a)}">
              <div class="insp-kicker">${actName(a)}</div>
              <div class="insp-pair"><span>${t('Daftar gaji', 'Payroll')}</span><b>${payroll.count} · ${payroll.batch}</b></div>
              <div class="insp-pair"><span>${t('Salinan', 'Copy')}</span><b>${copy.count} · ${copy.batch}</b></div>
              <div class="insp-row">${[true, false].map(match => `<button type="button" data-act="${a}" data-match="${match ? 'yes' : 'no'}"
                 ${bind({ type:'mark', act:a, match })} aria-pressed="${findings[a] === match}">
                 ${match ? t('Sepadan', 'Match') : t('Berbeza', 'Different')}</button>`).join('')}</div>
            </div>`;
          }).join('')}
          ${feedback ? note(t('Semak lagi. Kedua-dua butiran mesti sama untuk dianggap sepadan.', 'Look again. Both fields must agree for a match.')) : ''}
          ${button('check', t('Semak dapatan', 'Check findings'), true, acts.some(a => findings[a] === undefined))}`;
        break;
      case 'correct':
        body = `${heading(t('Apa yang anda jelaskan?', 'What will you explain?'))}
          <div class="insp-file">${summary}</div>
          ${quote(employer, gaps ? t('Boleh saya bawa dokumen asal esok?', 'Can I bring the originals tomorrow?') :
            t('Adakah ini bermakna semua urusan saya selesai?', 'Does this mean everything is settled?'))}
          ${feedback ? note(t('Dua salinan ini sahaja tidak cukup untuk membuat kesimpulan menyeluruh.', 'These two copies alone cannot establish a wider conclusion.')) : ''}
          ${responses(button('assume', gaps ? t('Saya akan catat semua perbezaan sebagai tunggakan.', 'I’ll record every difference as arrears.') :
            t('Ya, semua rekod syarikat pasti betul.', 'Yes, all company records must be correct.'), false),
            button('explain', gaps ? t(`Ya. Mari semak ${gaps} dan betulkan jika perlu.`, `Yes. Let’s review ${gaps} and correct any errors.`) :
            t('Dua salinan ini sepadan. Saya boleh tunjuk cara menyemak fail seterusnya.', 'These two copies match. Let me show you how to check the next file.'), false))}`;
        break;
      case 'report':
        body = `${heading(t('Laporan lawatan', 'Visit report'))}
          <div class="insp-file"><strong>${p.name}</strong><p>${officer} · ${p.workers} ${t('pekerja', 'workers')}</p>${summary}</div>
          ${quote(employer, gaps ? t('Terima kasih. Saya akan sediakan dokumen asal untuk semakan.', 'Thank you. I’ll get the originals ready for review.') :
            t('Boleh saya cuba semak sendiri nanti?', 'Can I try checking a file on my own later?'))}
          ${button('report', t('Kembali dan serah kepada Adrian', 'Return and submit to Adrian'))}`;
        break;
      case 'chief':
        body = `${heading(t('Semakan ketua unit', 'Unit head review'))}
          ${quote('Adrian', gaps ? t(`Saya semak laporan ${officer}. Perbezaan pada ${gaps} perlu disahkan dengan dokumen asal.`,
            `I reviewed ${officer}’s report. The differences in ${gaps} need checking against the originals.`) :
            t('Kedua-dua salinan sepadan. Mari pastikan majikan boleh mengulangi semakan ini.', 'Both copies match. Let’s make sure the employer can repeat this check.'))}
          <div class="insp-file">${summary}</div>
          ${button('review', t('Hantar cadangan kepada Diana', 'Send recommendation to Diana'))}`;
        break;
      case 'manager':
        body = `${heading(t('Tindakan susulan', 'Follow-up'))}
          ${quote('Diana', t(`Saya sudah baca cadangan Adrian untuk ${p.name}. Bagaimana kita tahu mereka sudah dibantu?`,
            `I read Adrian’s recommendation for ${p.name}. How will we know they got the help they needed?`))}
          ${feedback ? note(t('Laporan diterima. Hasilnya masih belum disahkan dengan majikan.', 'Report received. The outcome still needs confirmation with the employer.')) : ''}
          ${responses(button('follow', gaps ? t('Hubungi majikan dan semak semula salinan dengan dokumen asal.', 'Contact the employer and recheck the copies against the originals.') :
            t('Minta majikan tunjuk cara menyemak fail.', 'Ask the employer to demonstrate the check.'), false),
            button('skip', t('Tutup fail sebaik laporan diterima.', 'Close the file as soon as the report arrives.'), false))}`;
        break;
    }
    const step = ['map','meet','compare','correct','report','chief','manager'].indexOf(stage) + 1;
    root.dataset.stage = stage;
    root.innerHTML = `<div class="insp-content"><div class="insp-pair insp-kicker"><span>Keningau · ${t('Lawatan', 'Field visit')} ${step}/7</span><span>${score}/100</span></div>
      <div class="insp-progress"><i style="width:${step * 100 / 7}%"></i></div>
      ${body}
      <small>${t('Peta, rekod dan tatacara rekaan untuk permainan.', 'Fictional map, records and procedures for play.')}</small></div>`;
    root.onclick = event => {
      const target = event.target instanceof Element ? event.target.closest('button') : null;
      if (!target || !root.contains(target)) return;
      const { click, site } = target.dataset;
      const action: InspectionAction = site !== undefined ? { type:'site', site:Number(site) } : actions[Number(click)];
      if (!action) return;
      const prev = state;
      state = inspect(state, action);
      if (prev === state) return;
      if (prev.stage === 'map' && state.stage === 'meet') travel?.(staffId, true);
      if (prev.stage === 'report' && state.stage === 'chief') travel?.(staffId, false);
      if (state.stage === 'done') {
        root.onclick = null;
        finish({ score: state.score, staffId, followUp, title: p.name });
        return;
      }
      const keepFocus = target.matches(':focus-visible');
      render();
      if (prev.stage !== state.stage) host.scrollTop = 0;
      if (keepFocus) {
        const selector = site !== undefined ? `[data-site="${site}"]` : `[data-click="${click}"]`;
        root.querySelector<HTMLElement>(prev.stage === state.stage ? selector : 'h3')?.focus();
      }
    };
  }
  render();
}
