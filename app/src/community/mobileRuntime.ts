import { t, type Lang } from '../i18n';
import './mobileRuntime.css';

/** Keep device state separate from the player's pause switch and from career saves. */
export function createMobileRuntime(language: () => Lang, community: () => void) {
  let lost = false;
  let recovery: HTMLDialogElement | undefined;
  let status: HTMLElement | undefined;
  let statusTimer = 0;
  const copy = (ms: string, en: string) => language() === 'ms' ? ms : en;
  function installHint() {
    const ios = /iPhone|iPad|iPod/.test(navigator.userAgent) ||
      (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
    return ios ? t(language(), 'homeScreen') : copy(
      'Dalam menu pelayar, pilih Tambah ke skrin utama. Buka melalui ikon permainan.',
      'Choose Add to Home screen in the browser menu, then launch from the game icon.',
    );
  }
  const fullscreenDenied = () => t(language(), 'screenDenied') + ' ' + installHint();
  function fullscreenHelp(help: HTMLElement, available: boolean, installed: boolean) {
    help.hidden = available || installed;
    help.textContent = installHint();
  }

  function panel(id: string) {
    const dialog = document.createElement('dialog');
    dialog.className = 'mobile-runtime';
    dialog.id = id;
    dialog.setAttribute('aria-labelledby', id + '-title');
    dialog.addEventListener('cancel', e => e.preventDefault());
    dialog.addEventListener('keydown', e => e.stopPropagation());
    document.body.append(dialog);
    return dialog;
  }

  function contextChanged(value: boolean) {
    if (lost === value) return;
    lost = value;
    window.clearTimeout(statusTimer);
    status?.remove();
    if (lost) {
      // Three.js rebuilds its resources on webglcontextrestored. Keep actions inert
      // and skip simulation ticks until then. A 2D mission may remain playable.
      recovery = panel('gpu-recovery');
      recovery.innerHTML = `
        <strong>PERKESO Keningau</strong>
        <h2 id="gpu-recovery-title">${copy('Memulihkan grafik…', 'Restoring graphics…')}</h2>
        <p role="status">${copy('Permainan dijeda sementara WebGL pulih.', 'Play is paused while WebGL recovers.')}</p>
        <div hidden>
          <p>${copy('Muat semula akan menamatkan syif semasa.', 'Reloading will end the current shift.')}</p>
          <button type="button">${copy('Muat semula permainan', 'Reload game')}</button>
        </div>`;
      const current = recovery;
      current.querySelector('button')!.onclick = () => location.reload();
      window.setTimeout(() => {
        if (recovery === current) current.querySelector('div')!.hidden = false;
      }, 12000);
      const mission = document.querySelector<HTMLDialogElement>('#community[open]');
      if (mission) {
        mission.addEventListener('close', () => {
          if (recovery === current && !current.open) current.showModal();
        }, { once: true });
      } else current.showModal();
      return;
    }
    recovery?.close();
    recovery?.remove();
    recovery = undefined;
    status = document.createElement('div');
    status.id = 'gpu-resumed';
    status.setAttribute('role', 'status');
    status.textContent = copy('Grafik pulih', 'Graphics restored');
    document.body.append(status);
    statusTimer = window.setTimeout(() => status?.remove(), 2500);
  }

  /** A local 2D route without loading the GLBs when WebGL 2 is unavailable. */
  function fallback() {
    if (document.getElementById('mobile-lite')) return;
    document.getElementById('loading')?.remove();
    const dialog = panel('mobile-lite');
    dialog.innerHTML = `
      <strong>PERKESO Keningau</strong>
      <h1 id="mobile-lite-title">Protect the Community</h1>
      <p></p>
      <button id="lite-play" type="button"></button>
      <div class="lite-tools">
        <button id="lite-lang" type="button">BM · EN</button>
        <button id="lite-fullscreen" type="button"></button>
        <button id="lite-retry" type="button"></button>
      </div>
      <small role="status"></small>`;
    const full = dialog.querySelector<HTMLButtonElement>('#lite-fullscreen')!;
    const note = dialog.querySelector('small')!;
    const play = dialog.querySelector<HTMLButtonElement>('#lite-play')!;
    const retry = dialog.querySelector<HTMLButtonElement>('#lite-retry')!;
    function update() {
      dialog.querySelector('p')!.textContent = copy(
        'Mod ringan · WebGL 2 tidak tersedia. Main misi komuniti dalam 2D atau cuba buka semula pejabat 3D.',
        'Light mode · WebGL 2 unavailable. Play community missions in 2D or try reopening the 3D office.',
      );
      play.textContent = copy('Misi komuniti →', 'Community missions →');
      retry.textContent = copy('Cuba 3D', 'Retry 3D');
      const installed = matchMedia('(display-mode: standalone)').matches ||
        (navigator as Navigator & { standalone?: boolean }).standalone;
      const enabled = !!(document.fullscreenEnabled || document.fullscreenElement);
      full.hidden = !enabled || !!installed;
      full.textContent = t(language(), document.fullscreenElement ? 'exitFullscreen' : 'fullscreen');
      fullscreenHelp(note, enabled, !!installed);
    }
    retry.onclick = () => location.reload();
    play.onclick = community;
    dialog.querySelector<HTMLButtonElement>('#lite-lang')!.onclick = () => {
      document.getElementById('intro-lang-btn')?.click();
      update();
    };
    full.onclick = async () => {
      try {
        if (document.fullscreenElement) await document.exitFullscreen();
        else await document.documentElement.requestFullscreen({ navigationUI: 'hide' });
      } catch {
        note.hidden = false;
        note.textContent = fullscreenDenied();
      }
    };
    document.addEventListener('fullscreenchange', update);
    update();
    dialog.showModal();
  }
  return { blocked: () => lost, contextChanged, fallback, fullscreenHelp, fullscreenDenied };
}
