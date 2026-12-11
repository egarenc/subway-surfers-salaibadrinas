// The DOM layer: title screen, HUD, pause, result screens, share action, and Info AFA modal. Plain elements, no framework.
import { t, getLang, setLang, LANGS, LANG_LABEL, type Key } from './i18n';
import type { PowerKind } from './sim/types';
import type { CharacterId } from './view/player';
import { POWER_TIME } from './config';

export type Screen = 'start' | 'play' | 'pause' | 'over';
export interface UIHandlers {
  play(): void;
  resume(): void;
  pause(): void;
  restart(): void;
  home(): void;
  toggleMute(): void;
  langChanged(): void;
  selectChar(c: CharacterId): void;
}

const SHARE_URL = 'https://egarenc.github.io/subway-surfers-salaibadrinas/';
const BUILDING_GOAL = 500;

const ICON = {
  pause: '<svg viewBox="0 0 24 24"><rect x="6" y="5" width="4" height="14" rx="1"/><rect x="14" y="5" width="4" height="14" rx="1"/></svg>',
  sound: '<svg viewBox="0 0 24 24"><path d="M4 9h4l5-4v14l-5-4H4z"/><path d="M16 8.5a5 5 0 0 1 0 7M18.5 6a8.5 8.5 0 0 1 0 12" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>',
  muted: '<svg viewBox="0 0 24 24"><path d="M4 9h4l5-4v14l-5-4H4z"/><path d="M16 9l5 6M21 9l-5 6" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>',
  coin: '<span class="coin-ico"></span>',
  share: '<svg viewBox="0 0 24 24"><path d="M18 16.08c-.76 0-1.44.3-1.96.77L8.91 12.7a3.3 3.3 0 0 0 0-1.39l7.05-4.11A3 3 0 1 0 15 5a2.9 2.9 0 0 0 .04.49L8 9.6a3 3 0 1 0 0 4.8l7.12 4.16A2.9 2.9 0 1 0 18 16.08z"/></svg>',
  info: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="9" fill="none" stroke="currentColor" stroke-width="2"/><rect x="11" y="10" width="2" height="7" rx="1"/><circle cx="12" cy="7" r="1.2"/></svg>',
};
const POWER_ICON: Record<PowerKind, string> = { magnet: '♥', shoes: '⇧', double: '×2' };

export class UI {
  root: HTMLElement;
  private el: Record<string, HTMLElement> = {};
  screen: Screen = 'start';
  private hintTimer = 0;
  private toastTimer = 0;
  touch = matchMedia('(pointer: coarse)').matches;
  private muted = false;
  private zoneKey: Key = 'zoneBarracones';
  private zoneStep = 1;
  private zoneTotal = 6;
  private zoneGoal = false;
  private overKey: Key = 'over';
  private lastResult = { score: 0, coins: 0, distance: 0, best: 0, bank: 0, newBest: false };
  private last = { score: -1, coins: -1, mult: -1, power: '' };

  constructor(root: HTMLElement, h: UIHandlers, muted: boolean, character: CharacterId = 'boy') {
    this.root = root;
    root.innerHTML = `
      <div class="hud" id="hud">
        <div class="hud-left">
          <button class="icon-btn" id="btn-pause" aria-label="pause">${ICON.pause}</button>
          <button class="icon-btn" id="btn-mute" aria-label="mute"></button>
        </div>
        <div class="zone-pill" id="zone-pill"></div>
        <div class="hud-right">
          <div class="score" id="score">0</div>
          <div class="hud-row"><span class="mult" id="mult">×1</span><span class="coins">${ICON.coin}<b id="coins">0</b></span></div>
          <div class="powers" id="powers"></div>
        </div>
        <div class="hint" id="hint"></div>
        <div class="toast" id="toast"></div>
      </div>
      <div class="flash" id="flash"></div>
      <section class="screen start" id="s-start">
        <div class="panel">
          <div class="brand-badge"><img src="./assets/logo-afa.png" alt="AFA Sala &amp; Badrinas" /></div>
          <h1 class="game-title"><span data-k="titleLine1"></span><span data-k="titleLine2"></span></h1>
          <p class="tag" data-k="tagline"></p>
          <div class="stats"><div><small data-k="best"></small><b id="best">0</b></div><div><small data-k="coinsTotal"></small><b id="bank">0</b></div></div>
          <div class="char-row" role="group" aria-label="character">
            <button class="char-btn" id="btn-boy" type="button"><span class="dot boy"></span><span data-k="boy"></span></button>
            <button class="char-btn" id="btn-girl" type="button"><span class="dot girl"></span><span data-k="girl"></span></button>
          </div>
          <button class="big" id="btn-play" data-k="play"></button>
          <p class="ctrl" id="ctrl"></p>
          <div class="row">
            <button class="chip" id="btn-lang"></button>
            <button class="chip" id="btn-mute2"></button>
            <button class="chip" id="btn-info">${ICON.info}<span data-k="infoBtn"></span></button>
          </div>
        </div>
      </section>
      <section class="screen pause" id="s-pause">
        <div class="panel">
          <h2 data-k="paused"></h2>
          <button class="big" id="btn-resume" data-k="resume"></button>
          <button class="ghost" id="btn-restart" data-k="restart"></button>
          <button class="ghost" id="btn-home" data-k="home"></button>
          <div class="row">
            <button class="chip" id="btn-lang-pause"></button>
          </div>
        </div>
      </section>
      <section class="screen over" id="s-over">
        <div class="panel">
          <h2 id="over-title"></h2>
          <div class="badge" id="newbest" data-k="newBest"></div>
          <p class="bricks-msg" id="bricks-msg"></p>
          <div class="bprog">
            <div class="bprog-head"><span data-k="buildingProgress"></span><span id="bprog-pct">0%</span></div>
            <div class="bprog-bar"><i id="bprog-fill"></i></div>
          </div>
          <div class="result">
            <div><small data-k="score"></small><b id="r-score">0</b></div>
            <div><small data-k="coins"></small><b id="r-coins">0</b></div>
            <div><small data-k="distance"></small><b id="r-dist">0</b></div>
            <div><small data-k="best"></small><b id="r-best">0</b></div>
            <div class="wide"><small data-k="zoneReached"></small><b id="r-zone"></b></div>
          </div>
          <button class="share-btn" id="btn-share" type="button">${ICON.share}<span id="share-lbl" data-k="shareBtn"></span></button>
          <button class="big" id="btn-again" data-k="again"></button>
          <div class="row">
            <button class="chip" id="btn-home2" data-k="home"></button>
            <button class="chip" id="btn-info2">${ICON.info}<span data-k="infoBtn"></span></button>
          </div>
        </div>
      </section>
      <section class="screen info" id="s-info">
        <div class="panel info-panel">
          <div class="brand-badge"><img src="./assets/logo-afa.png" alt="AFA Sala &amp; Badrinas" /></div>
          <h2 data-k="infoTitle"></h2>
          <p class="info-lead" data-k="infoLead"></p>
          <ul class="info-list">
            <li data-k="infoP1"></li>
            <li data-k="infoP2"></li>
            <li data-k="infoP3"></li>
          </ul>
          <p class="info-foot" data-k="infoFoot"></p>
          <button class="big" id="btn-info-close" data-k="close"></button>
        </div>
      </section>`;
    root.querySelectorAll<HTMLElement>('[id]').forEach((e) => (this.el[e.id] = e));
    const tap = (id: string, fn: () => void) => this.el[id].addEventListener('click', (e) => { e.stopPropagation(); fn(); });
    tap('btn-play', () => h.play());
    tap('btn-pause', () => h.pause());
    tap('btn-resume', () => h.resume());
    tap('btn-restart', () => h.restart());
    tap('btn-home', () => h.home());
    tap('btn-home2', () => h.home());
    tap('btn-again', () => h.restart());
    tap('btn-mute', () => h.toggleMute());
    tap('btn-mute2', () => h.toggleMute());
    tap('btn-share', () => this.shareResult());
    tap('btn-info', () => this.showInfo(true));
    tap('btn-info2', () => this.showInfo(true));
    tap('btn-info-close', () => this.showInfo(false));
    this.el['s-info'].addEventListener('click', (e) => { if (e.target === this.el['s-info']) this.showInfo(false); });
    const toggleLang = () => {
      const i = LANGS.indexOf(getLang());
      setLang(LANGS[(i + 1) % LANGS.length]);
      this.texts();
      h.langChanged();
    };
    tap('btn-lang', toggleLang);
    tap('btn-lang-pause', toggleLang);
    tap('btn-boy', () => h.selectChar('boy'));
    tap('btn-girl', () => h.selectChar('girl'));
    // tap anywhere on the title screen panel background starts too
    this.el['s-start'].addEventListener('click', (e) => { if (e.target === this.el['s-start']) h.play(); });
    for (const b of root.querySelectorAll('button')) b.addEventListener('pointerdown', (e) => e.stopPropagation());
    this.setMuted(muted);
    this.setCharacter(character);
    this.texts();
  }

  get infoOpen() {
    return this.el['s-info'].classList.contains('on');
  }

  showInfo(open: boolean) {
    this.el['s-info'].classList.toggle('on', open);
    if (open) this.el['btn-info-close'].focus({ preventScroll: true });
  }

  private async shareResult() {
    const r = this.lastResult;
    const text = t('shareText')
      .replace('{zone}', t(this.zoneKey))
      .replace('{score}', String(r.score))
      .replace('{bricks}', String(r.coins));
    try {
      if (navigator.share) {
        await navigator.share({ title: t('title'), text, url: SHARE_URL });
        return;
      }
    } catch {
      // user cancelled or share unavailable; fall through to clipboard if unsupported
      if (typeof navigator.share === 'function') return;
    }
    try {
      await navigator.clipboard.writeText(`${text} ${SHARE_URL}`);
      const lbl = this.el['share-lbl'];
      lbl.textContent = t('shareCopied');
      window.setTimeout(() => { lbl.textContent = t('shareBtn'); }, 2200);
    } catch {
      window.prompt(t('shareBtn'), `${text} ${SHARE_URL}`);
    }
  }

  texts() {
    document.documentElement.lang = getLang();
    document.title = t('title');
    this.root.querySelectorAll<HTMLElement>('[data-k]').forEach((e) => (e.textContent = t(e.dataset.k as Key)));
    this.el.ctrl.textContent = this.touch ? t('ctrlTouch') : t('ctrlKeys');
    const langLabel = t('lang') + ' · ' + LANG_LABEL[getLang()];
    this.el['btn-lang'].textContent = langLabel;
    this.el['btn-lang-pause'].textContent = langLabel;
    this.el['btn-pause'].setAttribute('aria-label', t('paused'));
    this.el['over-title'].textContent = t(this.overKey);
    this.el['bricks-msg'].textContent = t('bricksSummary').replace('{n}', String(this.lastResult.coins));
    this.setMuted(this.muted);
    this.renderZone();
    this.last.power = '';
  }

  private renderZone() {
    const label = `${this.zoneStep}/${this.zoneTotal} · ${t(this.zoneKey)}`;
    this.el['zone-pill'].textContent = label;
    this.el['zone-pill'].classList.toggle('goal', this.zoneGoal);
    this.el['r-zone'].textContent = t(this.zoneKey);
  }

  setZone(key: Key, step: number, total: number, isGoal = false) {
    this.zoneKey = key;
    this.zoneStep = step;
    this.zoneTotal = total;
    this.zoneGoal = isGoal;
    this.renderZone();
  }

  setCharacter(c: CharacterId) {
    this.el['btn-boy'].classList.toggle('on', c === 'boy');
    this.el['btn-boy'].setAttribute('aria-pressed', String(c === 'boy'));
    this.el['btn-girl'].classList.toggle('on', c === 'girl');
    this.el['btn-girl'].setAttribute('aria-pressed', String(c === 'girl'));
  }

  setMuted(m: boolean) {
    this.muted = m;
    this.el['btn-mute'].innerHTML = m ? ICON.muted : ICON.sound;
    this.el['btn-mute'].setAttribute('aria-label', t(m ? 'mute' : 'sound'));
    this.el['btn-mute2'].innerHTML = (m ? ICON.muted : ICON.sound) + `<span>${t(m ? 'mute' : 'sound')}</span>`;
  }

  show(s: Screen) {
    this.screen = s;
    this.root.dataset.screen = s;
    this.showInfo(false);
    for (const k of ['start', 'pause', 'over'] as const) this.el['s-' + k].classList.toggle('on', s === k);
    this.el.hud.classList.toggle('on', s === 'play' || s === 'pause');
    if (s !== 'play') this.hint('');
    if (s === 'start') this.el['btn-play'].focus({ preventScroll: true });
    if (s === 'over') this.el['btn-again'].focus({ preventScroll: true });
    if (s === 'pause') this.el['btn-resume'].focus({ preventScroll: true });
  }

  setStart(best: number, bank: number) {
    this.el.best.textContent = String(best);
    this.el.bank.textContent = String(bank);
  }

  hud(score: number, coins: number, mult: number, power: Record<PowerKind, number>) {
    if (score !== this.last.score) {
      this.el.score.textContent = String(score).padStart(6, '0');
      this.last.score = score;
    }
    if (coins !== this.last.coins) {
      this.el.coins.textContent = String(coins);
      this.last.coins = coins;
      this.el.coins.parentElement!.classList.remove('pop');
      void this.el.coins.offsetWidth;
      this.el.coins.parentElement!.classList.add('pop');
    }
    if (mult !== this.last.mult) {
      this.el.mult.textContent = '×' + mult;
      this.el.mult.classList.toggle('hot', mult > 1);
      this.last.mult = mult;
    }
    const key = (Object.keys(power) as PowerKind[]).map((k) => (power[k] > 0 ? k + Math.ceil(power[k] * 10) : '')).join();
    if (key !== this.last.power) {
      this.last.power = key;
      this.el.powers.innerHTML = (Object.keys(power) as PowerKind[])
        .filter((k) => power[k] > 0)
        .map((k) => `<div class="pw ${k}"><i>${POWER_ICON[k]}</i><span>${t(k)}</span><em style="transform:scaleX(${(power[k] / POWER_TIME[k]).toFixed(3)})"></em></div>`)
        .join('');
    }
  }

  hint(text: string, ms = 2200) {
    const e = this.el.hint;
    window.clearTimeout(this.hintTimer);
    e.textContent = text;
    e.classList.toggle('on', !!text);
    if (text) this.hintTimer = window.setTimeout(() => e.classList.remove('on'), ms);
  }

  toast(text: string, ms = 1400) {
    const e = this.el.toast;
    window.clearTimeout(this.toastTimer);
    e.textContent = text;
    e.classList.add('on');
    this.toastTimer = window.setTimeout(() => e.classList.remove('on'), ms);
  }

  flash(kind: 'hit' | 'crash' | 'power') {
    const e = this.el.flash;
    e.className = 'flash';
    void e.offsetWidth;
    e.className = 'flash ' + kind;
  }

  result(r: { score: number; coins: number; distance: number; best: number; bank: number; newBest: boolean; zoneKey?: Key; overKey?: Key }) {
    this.lastResult = r;
    this.overKey = r.overKey || 'over';
    this.el['over-title'].textContent = t(this.overKey);
    this.el['bricks-msg'].textContent = t('bricksSummary').replace('{n}', String(r.coins));
    const pct = Math.min(100, Math.round((r.bank / BUILDING_GOAL) * 100));
    this.el['bprog-pct'].textContent = `${pct}% (${r.bank}/${BUILDING_GOAL})`;
    this.el['bprog-fill'].style.width = `${pct}%`;
    this.el['r-score'].textContent = String(r.score);
    this.el['r-coins'].textContent = String(r.coins);
    this.el['r-dist'].textContent = r.distance + ' ' + t('meters');
    this.el['r-best'].textContent = String(r.best);
    if (r.zoneKey) this.zoneKey = r.zoneKey;
    this.el['r-zone'].textContent = t(this.zoneKey);
    this.el.newbest.classList.toggle('on', r.newBest);
  }
}
