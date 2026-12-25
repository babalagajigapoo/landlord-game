// Screens and panels around the two canvases. Each tab is an object: Real Estate is a clipboard,
// Messages a phone, Crew a corkboard, Me an ID card and wallet, the paper a folded newspaper.
import * as G from './game.js';
import { D, S } from './game.js';
import * as store from './store.js';
import * as audio from './audio.js';
import * as MIX from './mix.js';
import * as CODES from './codes.js';   // (Fern)
import * as uk from './uikit.js';
import { portraitCanvas, readSecs, setBubbleAvoid, bubbleAt } from './pixel.js';
import { spritePortrait, SP } from './sprites.js';
import * as ME from './me.js';
import * as R from './rep.js';
import * as N from './newcomers.js';
import * as F from './folk.js';
import * as WS from './wants.js';
import * as C from './clock.js';
import * as SPK from './speech.js';
import * as SO from './social.js';
import * as LV from './levels.js';
import * as JB from './jobs.js';
import { install as installLife, loadTown, hasTown } from './ui_life.js';
import { install as installShelter } from './shelter.js';
import { install as installFix } from './ui_fix.js';
import { install as installScreens } from './screens.js';   // the screen rework: My Houses, Next day, the phone, the face (Kip)
import * as DPX from './daypass.js';   // Next day: the rest of the day going by fast (Kip)
import * as FX from './fix/fixup.js';
import * as LK from './fix/looks.js';
import { atWork, placeName, owns } from './biz/own.js';
// an answer that's an action ("*thumbs up*") shows without its stars, in the action style
const SHELTER_LOT = 'shop_shelter';
const btnLabel = l => { const t = String(l == null ? '' : l), m = t.match(/^\s*\*([^*]+)\*\s*$/); return m ? `<span class="act">${esc(m[1])}</span>` : esc(t.replace(/\*([^*]+)\*/g, '$1')); };
import { W, say } from './words.js';
import { nudity, cussing } from './edition.js';
import { sweep } from './blur.js';
import { homeId, homeDef } from './decorate.js';

const $ = id => document.getElementById(id);
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const money = n => G.fmtMoney(n);
const signed = n => (n < 0 ? '−' : '+') + money(Math.abs(n));
const NICK = { elm_1: "Grandma's bungalow", elm_2: 'The wreck', elm_3: "Gerald's duplex", elm_4: 'Foreclosure', elm_5: "Dot's place", elm_6: 'The Late Fees HQ', chestnut_1: "Grandma's house" };
const DOING = { bed: 'Asleep', shower: 'In the shower', toilet: 'On the toilet', stove: 'Cooking', sink: 'At the sink', fridge: 'Raiding the fridge', table: 'At the table', couch: 'On the couch', tv: 'Watching TV', window: 'Looking out the window', door: 'By the door', away: 'Out', desk: 'At the desk', drums: 'Drumming', tarot: 'Reading the cards' };
const TABS = ['houses', 'estate', 'crew', 'business', 'todo', 'messages', 'me'];   // (the order menus slide in from)
// the menus (the screen rework, Kip): each opens over where you were (the map, or a house) and its own button closes it again
const MENU_OF = { houses: 'houses', estate: 'estate', crew: 'crew', business: 'business', messages: 'messages', thread: 'messages', me: 'me', creator: 'me', todo: 'todo' };   // todo: calm.js (Basil)
const ME_DOING = { couch: 'On the couch', tv: 'Watching TV', bed: 'Asleep', shower: 'In the shower', toilet: 'On the toilet', stove: 'Cooking on the hot plate', fridge: 'Raiding the fridge', washer: 'Doing laundry', dryer: 'Doing laundry', mirror: 'At the mirror', stairs: 'By the stairs', coffee: 'Making coffee', heater: 'Warming up by the heater', plant: 'Watering the plant', sink: 'At the sink', drums: 'Drumming (sorry, Grandma)', window: 'Looking out the window' };
const pick = a => a[Math.floor(Math.random() * a.length)];
const SLEEPY = ['You sleep like a landlord.', 'You dream about gutters.', 'Grandma\'s basement creaks. You sleep anyway.', 'You count tenants instead of sheep.', 'Somewhere, a faucet drips. Not your problem till morning.'];

export class UI {
  constructor() {
    this.screen = 'map'; this.houseId = null; this.thread = null; this.estateTab = 'mine'; this.estateSel = null; this.chat = null;
    this.app = $('app'); this.fx = $('fxLayer');
    this.hp = {}; this.mood = {}; this.textQueue = []; this.quiet = false; this.cashLag = 0; this.enterKind = null; this.dealNext = false;
    this.test = !!new URLSearchParams(location.search).get('test');
    uk.installPress();
    this.applyPrefs();
    document.querySelectorAll('#bottombar .tab[data-tab]').forEach(b => b.addEventListener('click', () => { uk.bump(b); this.toggleMenu(b.dataset.tab); }));
    $('phoneBtn').addEventListener('click', () => this.toggleMenu('messages')); $('noteBtn').classList.toggle('off', !(window.claude || window.__notesTo || /claude|localhost|127\.0\.0\.1/.test(location.hostname)));   /* only where a note has somewhere to go: not on any other site */ $('noteBtn').addEventListener('click', () => { uk.sfx('flip', { vol: .5 }); this.showNotes(); });
    $('meBtn').addEventListener('click', () => this.toggleMenu('me'));
    $('btnNextDay').addEventListener('click', () => this.nextDayTap());
    $('btnCollect').addEventListener('click', () => this.collectAll());
    $('btnHome').addEventListener('click', () => this.goHome());
    $('btnNextProblem').addEventListener('click', () => this.openTodo());   // "To do: N" (Basil, calm.js)
    $('zoomIn').addEventListener('click', () => { const v = this.map.v; v.zoomAt(1.4, v.W / 2, v.H / 2); });
    $('zoomOut').addEventListener('click', () => { const v = this.map.v; v.zoomAt(1 / 1.4, v.W / 2, v.H / 2); });
    $('housePrev').addEventListener('click', () => this.cycleHouse(-1));
    $('houseNext').addEventListener('click', () => this.cycleHouse(1));
    // (pulling the phone up from the bottom bar is gone: the phone floats on the right now, and Next day sits in the bar)

    $('btnWait').addEventListener('click', () => this.waitAWhile());
    loadTown().then(() => { if (this.screen === 'crew') this.renderCrew(); });
    G.on((what, arg) => this.onGame(what, arg));
  }
  attach(map, house) {
    this.map = map; this.house = house;
    // spoken lines stay up long enough to read (1.7 s + 0.05 s a character, no cap)
    if (house && house.say && !house.say._read) { const say0 = house.say.bind(house); house.say = (p, text, secs) => say0(p, text, Math.max(secs || 0, readSecs(text))); house.say._read = true; }
    F.guardHouse(house);   // Phil and the Baileys: never picked up, never in a shower or toilet scene, always dressed
    this.bubbleGuard();
  }
  // speech bubbles keep off the buttons over each canvas, and a tap on a bubble skips to the next line
  bubbleGuard() {
    const keepOff = (canvas, ids) => {
      if (!canvas) return;
      const c = canvas.getBoundingClientRect();
      setBubbleAvoid(canvas, ids.map(id => $(id)).filter(e => e && e.offsetParent && !e.classList.contains('hidden')).map(e => { const r = e.getBoundingClientRect(); return { x: r.left - c.left - 4, y: r.top - c.top - 4, w: r.width + 8, h: r.height + 8 }; }).filter(r => r.w > 8 && r.h > 8));
    };
    const tick = () => {
      if (this.screen === 'map') keepOff($('mapCanvas'), ['mapHud', 'rentTray', 'hood', 'phoneBtn', 'noteBtn', 'tingle', 'tingleLab']);
      if (this.screen === 'house') keepOff($('houseCanvas'), ['housePrev', 'houseNext', 'houseZoom', 'houseHint', 'phoneBtn', 'noteBtn', 'houseBack', 'houseArrow']);
    };
    setInterval(tick, 400); tick();
    const skipper = (host, canvas, skip) => {
      if (!host || !canvas) return;
      let eat = false;
      const hit = e => { const c = canvas.getBoundingClientRect(), k = canvas.width / (c.width || 1); return e.target === canvas && bubbleAt(canvas, (e.clientX - c.left) * k, (e.clientY - c.top) * k); };
      host.addEventListener('pointerdown', e => { const b = hit(e); eat = !!(b && skip(b.text)); if (eat) { e.stopPropagation(); e.preventDefault(); } }, true);
      for (const ev of ['pointermove', 'pointerup', 'click']) host.addEventListener(ev, e => { if (eat) { e.stopPropagation(); if (ev !== 'pointermove') setTimeout(() => { eat = false; }, 0); } }, true);
    };
    skipper($('mapwrap'), $('mapCanvas'), text => this.map && this.map.skipBubble ? this.map.skipBubble(text) : false);
    skipper($('houseTop'), $('houseCanvas'), text => {
      const p = this.house && (this.house.people || []).find(q => q.bubble && q.bubble.text === text);
      if (!p || (p.bit && p.bit.five && p.bit.five.phase === 'ask')) return false;   // a hand up for a high five: the tap is for the hand, not the bubble (Kip)
      p.bubble.secs = 0; return true;
    });
  }
  // optional pieces: each loads only if its file is there, and the game runs fine without it
  initExtras(o = {}) {
    const css = href => { const l = document.createElement('link'); l.rel = 'stylesheet'; l.href = href; document.head.appendChild(l); };
    this.diner = null; this.deco = null;
    import('./diner.js').then(m => { this.diner = m; }).catch(() => {});   // the diner loads its own css
    import('./decorate.js').then(m => {
      this.deco = m; css('css/decorate.css');
      try { if (m.init) m.init({ G, S: () => S, D, ui: this, house: this.house, uk, ME, test: !!o.test }); } catch (e) { console.warn('decorate', e); }
    }).catch(() => {});
  }
  // the sound sliders (Kip, Kelly's ask 2026-12-23): js/mix.js keeps them; they work while you slide, a short sample when you let go
  volRows() {
    const v = MIX.vols(), row = (k, name, sub) => `<div class="setrow volrow" data-volrow="${k}"><div class="vtop"><div>${esc(name)}</div><span class="vnum" id="vn_${k}">${v[k] ? v[k] : esc(W.volOff)}</span></div>
      <input type="range" min="0" max="100" step="5" value="${v[k]}" id="v_${k}" data-vol="${k}" aria-label="${esc(name)}" style="--p:${v[k]}%">${sub ? `<div class="sub">${esc(sub)}</div>` : ''}</div>`;
    return `<div class="sub" style="margin-top:4px"><b>${esc(W.volTitle)}</b></div>` + row('all', W.volAll) + row('music', W.volMusic) + row('sfx', W.volSfx, W.sfxSub)
      + (D.voice ? row('voices', W.volVoices, W.voicesSub) : '') + row('amb', W.volAmb, W.volAmbSub)
      + `<div class="setrow"><div class="grow sub">${esc(W.volBackSub)}</div><button class="btn small plain" id="bVolBack" style="min-height:44px">${esc(W.volBack)}</button></div>`;
  }
  volWire() {
    MIX.style(); this.volHeld = 0;
    for (const el of document.querySelectorAll('[data-vol]')) {
      const k = el.dataset.vol, num = $('vn_' + k); let was = el.value;
      // hold the page still under your thumb, and if it turns out you were only scrolling past, the slider goes back
      el.addEventListener('pointerdown', () => { was = MIX.vols()[k]; this.volHeld = 1; }); el.addEventListener('pointerup', () => { this.volHeld = 0; });
      el.addEventListener('pointercancel', () => { this.volHeld = 0; el.value = was; el.oninput(); G.save(); });
      el.oninput = () => { MIX.set(k, el.value); el.style.setProperty('--p', el.value + '%'); if (num) num.textContent = +el.value ? el.value : W.volOff; this.applyPrefs(); };
      el.onchange = () => { this.volHeld = 0; el.oninput(); G.save(); this.volSample(k); };
    }
    $('bVolBack').onclick = () => {
      MIX.reset(); this.applyPrefs(); G.save();
      for (const el of document.querySelectorAll('[data-vol]')) { el.value = 100; el.style.setProperty('--p', '100%'); $('vn_' + el.dataset.vol).textContent = 100; }
      this.volSample('all');
    };
  }
  volSample(k) {
    if (k === 'all' && MIX.level('sfx') <= 0) k = MIX.level('voices') > 0 ? 'voices' : 'amb';      // Everything, with the effects off: something you can still hear
    if (k === 'all' || k === 'sfx') uk.sfx(k === 'all' ? 'pop' : 'coin');
    else if (k === 'voices') { try { if (D.voice && MIX.level('voices') > 0) D.voice.speak('grandma', 'Can you hear me now?'); } catch (e) { /* no voices */ } }
    else if (k === 'amb') { const N = uk.SND; N.need(['bird_call']).then(() => N.play('bird_call')); }
    // music: the song itself is the sample, already playing at the new level
  }
  applyPrefs() {
    const st = S.settings || {};
    const osStill = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
    uk.setPrefs({ motion: st.motion != null ? st.motion !== false : !osStill, sounds: st.sfx !== false, buzz: st.buzz !== false, spark: st.spark || uk.SPARKS[0], test: this.test });
  }

  // ---------------------------------------------------------- game events
  onGame(what, arg) {
    // Clem: the house you just bought already has somebody in it
    if (what === 'cameWith' && arg && arg.hh) { const h = arg.hh; setTimeout(() => { uk.sting(); this.toast(`${G.names(h.people.map(p => p.id))} already lives here. Came with the house.`, 'good', 'house'); }, 900); }
    if (what === 'texts') {
      if (this.quiet) this.textQueue.push(...arg); else this.showTexts(arg);
      this.refresh();
    }
    if (what === 'energy') {
      if (S.energy <= 0 && !this.toldNight) { this.toldNight = true; this.toast(W.nightFalls, '', 'moon'); }
      this.refresh();
    }
    if (what === 'cash') {
      this.ensureTally();
      if (arg > 0) S.tally.in += arg; else if (arg < 0) S.tally.out -= arg;
      if (!this.cashLag) uk.bump($('chipCash'));
      this.renderTop();
    }
    if (what === 'change') this.refresh();
    if (what === 'level') { if (this.quiet || this.sleeping) setTimeout(() => this.levelUp(arg, LV.levelLine(arg)), 1500); else this.levelUp(arg, LV.levelLine(arg)); }
  }
  refresh() {
    this.renderTop();
    if (this.screen === 'house') this.renderHousePanel();
    if (this.screen === 'estate') this.renderEstate();
    if (this.screen === 'messages') this.renderMessages();
    if (this.screen === 'thread') this.renderThread();
    if (this.screen === 'crew') this.renderCrew();
    if (this.screen === 'houses') this.renderHouses();
    if (this.screen === 'todo') this.renderTodo();
    if (this.screen === 'me' && !this.volHeld) this.renderMe();
  }
  ensureTally() {
    if (!S.tally || S.tally.day !== S.day) S.tally = { day: S.day, in: 0, out: 0, hearts: this.heartSum(), houses: S.owned.length };
    return S.tally;
  }
  heartSum() { let n = 0; for (const t in S.tenants) if (G.owned(S.tenants[t].house)) n += Math.floor(((S.tenants[t].pts || 0) + 5) / 20); return n; }

  // ---------------------------------------------------------- top bar
  renderTop() {
    $('dayText').textContent = 'Day ' + S.day;
    if (!this.cashLag) uk.odometer($('cashText'), S.cash, { fmt: money });
    $('energyText').textContent = S.energy + '/' + S.maxEnergy;
    // the sun sinks toward the moon as energy is spent
    const k = Math.max(0, Math.min(1, 1 - S.energy / S.maxEnergy));
    // the sun slides down toward the horizon; at night it is gone and the moon drops in
    $('sunIco').style.transform = `translateY(${S.energy <= 0 ? 22 : Math.round(k * 13)}px)`;
    $('moonIco').style.transform = `translateY(${S.energy <= 0 ? 0 : -22}px)`;
    $('chipEnergy').classList.toggle('out', S.energy <= 0);
    this.renderSky();
    const n = G.unreadCount();
    const b = $('msgBadge'); b.textContent = n > 9 ? '9+' : n; b.classList.toggle('hidden', !n);
    if (n !== this.lastUnread) { if (n > (this.lastUnread || 0)) this.ringPhone(); this.lastUnread = n; }
    this.renderRentTray();
    const nd = $('btnNextDay');
    const night = S.energy <= 0, ndKey = night ? 'n' : 'd';
    if (nd.dataset.k !== ndKey) { nd.dataset.k = ndKey; nd.innerHTML = night ? '<span>Go to<br>bed</span>' : '<span>Next<br>day</span>'; }
    nd.classList.toggle('night', night); nd.classList.toggle('breathe', night);
  }
  renderSky() {
    const h = G.hour();
    // phase 0 dawn, 1 day, 2 dusk, 3 night; later layers sit on top so a fraction cross-fades
    const keys = [[7, 0], [9, 1], [16, 1], [18.5, 2], [20, 2], [22, 3]];
    let p = 3;
    for (let i = 0; i < keys.length - 1; i++) { const [h0, p0] = keys[i], [h1, p1] = keys[i + 1]; if (h <= h1) { p = h <= h0 ? p0 : p0 + (p1 - p0) * (h - h0) / (h1 - h0); break; } }
    if (S.energy <= 0) p = 3;
    const L = document.querySelectorAll('#sky .sky');
    L.forEach((el, i) => { el.style.opacity = i <= Math.floor(p) ? 1 : i === Math.floor(p) + 1 ? (p % 1).toFixed(2) : 0; });
    document.querySelector('#sky .stars').style.opacity = Math.max(0, p - 2).toFixed(2);
    document.querySelectorAll('#sky .cloud').forEach(c => c.style.opacity = (p >= 0.5 && p <= 1.6 ? 1 : 0));
  }

  // ---------------------------------------------------------- rent envelopes: swipe them into the wallet (a tap works too)
  renderRentTray() {
    const tray = $('envs'), bc = $('btnCollect');
    const lots = this.screen === 'map' ? S.owned.concat(G.ROW.ids()).filter(id => G.rentReadyAt(id) > 0) : [];   // (Commerce Row's buildings too)
    const rent = lots.filter(id => !G.bearOn(id)).reduce((a, id) => a + G.rentReadyAt(id), 0);
    bc.textContent = 'Collect all ' + money(rent); bc.classList.toggle('hidden', lots.filter(id => !G.bearOn(id)).length < 2);
    const key = lots.map(id => id + G.rentReadyAt(id) + (G.bearOn(id) ? 'b' : '')).join();
    if (key === this.trayKey) return;
    this.trayKey = key;
    const show = lots.slice(0, 3);
    tray.innerHTML = show.map((id, i) => {
      const who = G.tenantsIn(id).filter(t => S.tenants[t].due).map(t => G.cast(t).name).join(' & ') || G.lot(id).address;
      const bear = G.bearOn(id);
      return `<div class="env idle${bear ? ' bear' : ''}" data-env="${id}" style="--i:${i}"><span class="seal"></span><span class="amt">${money(G.rentReadyAt(id))}</span><span class="who">${esc(bear ? "Bear's on it" : who)}</span>${bear ? '<i class="paw"></i>' : ''}</div>`;
    }).join('') + (lots.length > 3 ? `<div class="env more">+${lots.length - 3}</div>` : '');
    tray.querySelectorAll('[data-env]').forEach(env => {
      uk.enter(env, 'pop');
      uk.draggable(env, {
        onTap: () => this.collectEnv(env.dataset.env, env),
        onDrop: (dx, dy, vx, vy) => { if (dy < -36 || vy < -0.45) { this.collectEnv(env.dataset.env, env); return true; } return false; }
      });
    });
    const hint = $('rentHint');
    S.seen = S.seen || {};
    if (show.length && !S.seen.envHint) { if (!hint) $('rentTray').insertAdjacentHTML('beforeend', '<div id="rentHint">' + esc(W.rentHint) + '</div>'); }
    else if (hint) hint.remove();
  }
  // the envelope flies into the wallet, the wallet opens, the money rolls up
  collectEnv(id, env) {
    if (G.bearOn(id)) return this.bearOnRent(id, env);
    S.seen = S.seen || {}; S.seen.envHint = 1;
    const app = this.app.getBoundingClientRect(), r = env.getBoundingClientRect();
    const ghost = env.cloneNode(true); ghost.classList.remove('idle', 'dragging', 'in-pop');
    ghost.style.cssText = `position:absolute;left:${r.left - app.left}px;top:${r.top - app.top}px;margin:0;transform:none`;
    this.fx.appendChild(ghost); env.style.visibility = 'hidden';
    const w = $('walletIco').getBoundingClientRect();
    const dx = w.left + w.width / 2 - (r.left + r.width / 2), dy = w.top + w.height / 2 - (r.top + r.height / 2);
    this.cashLag++;
    const sum = G.collectAt(id);
    if (!sum) { this.cashLag--; ghost.remove(); return; }
    uk.sfx('flip');
    const dur = uk.still() ? 1 : 380;
    const from = 'translate(0,0)';  // r already includes how far it was dragged
    ghost.animate([{ transform: from }, { transform: `translate(${dx * .5}px, ${dy * .5 - 30}px) rotate(-14deg) scale(.8)`, offset: .45 }, { transform: `translate(${dx}px, ${dy}px) rotate(8deg) scale(.22)`, opacity: .6 }], { duration: dur, easing: 'cubic-bezier(.4,0,.8,.6)', fill: 'forwards' });
    setTimeout(() => {
      ghost.remove(); this.walletGulp(sum);
    }, dur);
  }
  // Bear is sitting on the Baileys' rent: tap a Bailey and he gets up. Then it's a normal envelope
  bearOnRent(id, env) {
    if (env) { env.style.transform = ''; uk.bump(env); }
    uk.sfx('nope', { vol: .5 });
    const bs = G.baileysAt(id);
    this.modal(`<h2>Bear is sitting on the rent</h2><div class="sub">Tap a Bailey to call him off.</div>
      <div class="row wrap bearcall" style="gap:8px;justify-content:center;margin:10px 0">${bs.map(t => `<button class="btn small cream" data-calloff="${t}" style="min-width:72px;min-height:44px;display:flex;flex-direction:column;align-items:center"><span data-portrait="${t}"></span><span>${esc(G.cast(t).name)}</span></button>`).join('')}</div>
      <button class="btn small gray wide" id="mBack">Leave it</button>`);
    this.faces($('overlay'), 40, 36);
    $('mBack').onclick = () => this.closeModal();
    $('overlay').querySelectorAll('[data-calloff]').forEach(b => b.onclick = () => {
      G.bearOff(id); this.closeModal(); uk.sfx('pop');
      this.toast(`${G.cast(b.dataset.calloff).name} called him off.`, 'good');
      this.trayKey = null; this.renderRentTray();
    });
  }
  walletGulp(sum) {
    const chip = $('chipCash');
    chip.classList.add('open'); uk.bump(chip);
    for (let i = 0; i < 3; i++) uk.sfx('coin', { rate: 1 + i * 0.12, delay: i * 70 });
    uk.buzz([10, 30, 10]);
    this.floatText(chip, '+' + money(sum));
    this.cashLag = Math.max(0, this.cashLag - 1);
    this.renderTop();
    setTimeout(() => chip.classList.remove('open'), 650);
    this.toast(say('collected') + ' ' + money(sum), 'good', 'coin');
  }
  floatText(nearEl, text) {
    const app = this.app.getBoundingClientRect(), r = nearEl.getBoundingClientRect();
    const t = document.createElement('div'); t.className = 'flyer'; t.style.cssText = `left:${r.left - app.left}px;top:${r.bottom - app.top + 2}px;width:auto;color:#2f8a3a;font-size:var(--f3);text-shadow:0 2px 0 #fff,0 -2px 0 #fff,2px 0 0 #fff,-2px 0 0 #fff;white-space:nowrap`;
    t.textContent = text; this.fx.appendChild(t);
    t.animate([{ transform: 'translateY(6px)', opacity: 0 }, { transform: 'translateY(0)', opacity: 1, offset: .2 }, { transform: 'translateY(12px)', opacity: 0 }], { duration: uk.still() ? 600 : 1100, easing: 'ease-out', fill: 'forwards' });
    setTimeout(() => t.remove(), 1150);
  }
  pullPhone(d, v, release) {
    let ph = this.pullEl;
    if (!ph && !release) {
      ph = this.pullEl = document.createElement('div'); ph.className = 'obj phone pullphone';
      ph.style.cssText = 'position:absolute;left:50%;width:150px;height:220px;margin-left:-75px;top:100%;inset:auto;z-index:90;pointer-events:none';
      ph.innerHTML = '<div class="bar"><span>' + this.clock() + '</span></div><div class="scroll" style="display:flex;align-items:center;justify-content:center;font-size:var(--f2)">Messages</div>';
      ph.style.top = this.app.clientHeight + 'px'; ph.style.left = '50%';
      this.app.appendChild(ph);
    }
    if (!ph) return false;
    if (!release) { ph.style.transform = `translateY(${-Math.min(d, 240)}px) rotate(${Math.max(-6, 6 - d / 20)}deg)`; return false; }
    this.pullEl = null;
    const open = d > 60 || v > 0.5;
    const from = ph.style.transform;
    ph.animate([{ transform: from }, { transform: open ? 'translateY(-420px)' : 'translateY(0)', opacity: open ? 0 : 1 }], { duration: uk.still() ? 1 : 200, fill: 'forwards' });
    setTimeout(() => ph.remove(), uk.still() ? 5 : 210);
    if (open) { uk.sfx('flip'); this.enterKind = 'up'; this.tab('messages'); }
    return open;
  }

  // ---------------------------------------------------------- navigation
  setScreen(s) {
    if (s === 'me' && this.screen !== 'me') this.lastScreen = this.screen;
    if (s !== 'creator') this.stopPreview();
    // a menu opens over where you were: the map, or a house (left open underneath, as it was). For Sale always shows the map.
    const menu = MENU_OF[s], wasMenu = !!MENU_OF[this.screen];
    if (menu && !wasMenu) this.base = this.screen === 'house' ? { s: 'house', home: !!this.atHome } : { s: 'map' };
    if (!menu) this.base = null;
    if (s === 'estate' && this.base && this.base.s === 'house') this.base = { s: 'map' };
    const overHouse = !!(menu && this.base && this.base.s === 'house');
    if (s !== 'house' && !overHouse) { this.atHome = false; $('housewrap').classList.remove('home'); }
    if (wasMenu !== !!menu || (menu && MENU_OF[this.screen] !== menu)) this._slideUntil = performance.now() + 450;   // Next day waits while a menu slides
    this.screen = s;
    this.app.className = 'screen-' + s + (s === 'estate' ? ' app-split' : '') + (menu ? ' menu-open' : '') + (overHouse ? ' over-house' : '');
    $('mapwrap').classList.toggle('hidden', !(s === 'map' || s === 'estate'));
    $('housewrap').classList.toggle('hidden', !(s === 'house' || overHouse));
    $('listwrap').classList.toggle('hidden', !['estate', 'messages', 'thread', 'crew', 'me', 'creator', 'houses', 'business', 'todo'].includes(s));
    $('btnHome').classList.toggle('hidden', true);
    $('zoomBtns').classList.toggle('hidden', true);
    // the open menu's own button is a red X that closes it; the phone tucks away under any other menu
    document.querySelectorAll('#bottombar .tab[data-tab]').forEach(b => this.markTab(b, b.dataset.tab === menu));
    this.markTab($('phoneBtn'), menu === 'messages'); this.markTab($('meBtn'), menu === 'me');
    $('phoneBtn').classList.toggle('tucked', !!menu && menu !== 'messages');
    this.closeNdPick();
    if (s !== 'house' && !overHouse && this.house) this.house.close();
    if (!overHouse) audio.play(s === 'house' ? 'jazz' : s === 'estate' ? 'rag' : 'funk');
    requestAnimationFrame(() => { this.map.resize(); if (s === 'house') this.house.resize(); });
    this.trayKey = null;
    this.renderTop();
    if ($('notifs').children.length) requestAnimationFrame(() => this.placeNotifs());      // a text that's still up makes room for the new screen's back arrow
  }
  // a menu's button while its menu is open: a red X that says Close
  markTab(b, on) {
    if (!b) return; const was = b.classList.contains('xon'); if (was === on) return;
    b.classList.toggle('xon', on); b.classList.toggle('active', on);
    const tl = b.querySelector('.tl'); if (tl) { if (on) { tl.dataset.was = tl.textContent; tl.textContent = 'Close'; } else if (tl.dataset.was) tl.textContent = tl.dataset.was; }
    let x = b.querySelector(':scope > .xmark'); if (on && !x) { x = document.createElement('img'); x.className = 'xmark'; x.src = 'assets/ui/r7/red_x.png'; x.alt = ''; b.insertBefore(x, b.firstChild); }
    if (on) uk.bump(b);
  }
  // tap a menu's button: open it, or close it when it's the one open
  toggleMenu(t) {
    if (MENU_OF[this.screen] === t) return this.closeMenu();
    this.tab(t);
  }
  // back where you were before the menu: the map, or the house still open underneath
  closeMenu() {
    if (!MENU_OF[this.screen]) return;
    const b = this.base || { s: 'map' };
    this.enterKind = null; uk.sfx('flip', { vol: .5 });
    if (b.s === 'house' && this.houseId) {
      this.setScreen('house'); this.atHome = b.home; $('housewrap').classList.toggle('home', !!b.home);
      if (this.atHome && this.renderHomePanel) this.renderHomePanel(); else this.renderHousePanel();
      audio.play('jazz'); return;
    }
    this.setScreen('map');
  }
  tab(t) {
    const from = MENU_OF[this.screen] || this.screen;
    if (!this.enterKind) this.enterKind = MENU_OF[from] ? (TABS.indexOf(t) >= TABS.indexOf(from) ? 'right' : 'left') : 'up';
    if (from === t && t !== 'messages') this.enterKind = null;
    if (t === 'map') { this.enterKind = null; this.setScreen('map'); return; }
    if (t === 'houses') { this.setScreen('houses'); this.renderHouses(); return; }
    if (t === 'estate') { this.estateTab = 'sale'; this.setScreen('estate'); this.renderEstate(); return; }
    if (t === 'messages') { this.setScreen('messages'); this.renderMessages(); return; }
    if (t === 'crew') { this.setScreen('crew'); this.renderCrew(); return; }
    if (t === 'me') { this.mePage = null; this.setScreen('me'); this.renderMe(); return; }
    if (t === 'business') { this.setScreen('business'); if (this.renderBusiness) this.renderBusiness(); return; }
  }
  // put an object into the list area; animate it in when a tab was just switched
  putObj(html) {
    const el = $('listPanel');
    const keep = el.querySelector('.scroll'); const top = keep ? keep.scrollTop : 0;
    el.classList.add('objp'); el.innerHTML = html;
    const o = el.querySelector('.obj'), sc = el.querySelector('.scroll');
    if (this.enterKind) {
      const k = this.enterKind; this.enterKind = null;
      if (k.startsWith('scroll-')) uk.enter(sc, k.slice(7)); else uk.enter(o, k);
      uk.deal(sc, ':scope > .lrow, :scope > .trow, :scope > .bcard, :scope > .card, :scope > .idcard, :scope > .wallet, :scope > .sticky');
      if (k !== 'up') uk.sfx('flip', { vol: .6 });
    } else if (sc) sc.scrollTop = top;
    return sc;
  }
  tapLot(l) {
    if (l.id === 'shop_diner') return this.dinerCard(l);
    if (l.id === SHELTER_LOT && this.openShelter) return this.openShelter();                    // free to walk in; night and having a pet are Olive's
    if (l.id === SO.SHOPS.baek.lot) return this.openShop('baek');
    if (l.id === SO.SHOPS.vinny.lot) return this.openShop('vinny');
    if (l.id === 'shop_1889_bldg' && FX.on) return this.openClasses();                          // Fix It Up: night class (Kip)
    if (l.id === 'shop_hardware' && FX.on) return this.openTools();                             // Fix It Up: Okoro Hardware's kits
    if (l.kind === 'shop') return this.toast(W.shopLocked(), '', 'lock');
    if (l.street && !LV.streetOpen(l.street) && !G.owned(l.id)) return this.toast(`${(D.map.streets.find(x => x.name === l.street) || {}).label || l.street} opens at Level ${LV.streetLevel(l.street)}.`, '', 'lock');
    if (l.id === D.game.story_lots.grandma) return this.grandmaChoice();
    if (!G.owned(l.id) && S.sale[l.id] != null && !(S.seen || {})['tour_' + l.id + '_' + S.day] && this.saleCard) return this.saleCard(l);      // looking inside costs energy: the list shows it first (Rook 2026-12-24)
    if (G.owned(l.id) || S.sale[l.id] != null) { this.map.focus(l.id, 4); setTimeout(() => this.openHouse(l.id), 380); return; }
    this.toast(W.notForSale(l.address));
  }
  openHouse(id) {
    if (!G.owned(id)) {
      S.seen = S.seen || {};
      const key = 'tour_' + id + '_' + S.day;
      if (!S.seen[key]) {
        if (S.energy < 1) { uk.sfx('nope'); this.toast(W.tooTiredTour, 'bad'); return; }
        G.spendEnergy(1); S.seen[key] = 1; this.toast('Toured ' + G.lot(id).address + ' · −1 energy', '', 'bolt');
      }
    }
    this.houseId = id; this.chat = null; this.dealNext = true; this.atHome = false;
    this.setScreen('house'); $('housewrap').classList.remove('home');
    this.house.open(id);
    this.renderHousePanel();
    if (!S.seen.hint) { S.seen.hint = 1; $('houseHint').classList.remove('hidden'); setTimeout(() => $('houseHint').classList.add('hidden'), 5000); }
    G.save();
  }
  cycleHouse(d) {
    if (this.atHome) return;
    const list = S.owned.slice();
    if (!list.includes(this.houseId)) list.push(this.houseId);
    const i = list.indexOf(this.houseId);
    const next = list[(i + d + list.length) % list.length];
    if (next !== this.houseId) { this.houseId = next; this.chat = null; this.dealNext = true; this.house.open(next); this.renderHousePanel(); uk.sfx('flip', { vol: .6 }); }
  }

  // ---------------------------------------------------------- the night: dim, Zzz, a sleepy tally, then the paper
  beat(ms) { return new Promise(r => { this._skip = r; uk.pause(ms).then(r); }); }
  async nextDay() {
    if (this.sleeping) return;
    this.sleeping = true; this.quiet = true;
    const t = this.ensureTally();
    const sum = { day: S.day, in: t.in, out: t.out, hearts: this.heartSum() - t.hearts, houses: S.owned.length - t.houses };
    // the rest of the day goes by fast on whatever you're looking at, people walking home and going to bed (daypass.js).
    // Only for show: the save is put back as it was, then nextDay() works the night out exactly as before
    await DPX.pass(this);
    G.nextDay(); this.toldNight = false; this.ensureTally(); if (this.atHome) this.house.wake(); this.refresh();
    this.sleeping = false;
    this.showSummary(sum); DPX.nightTally();
  }
  showSummary(s) {
    const ov = $('overlay');
    const rows = [['Money in', s.in, 'good', 'coin'], ['Money out', -s.out, 'bad', 'wallet']];
    rows.push(['Hearts', s.hearts, 'pink', 'heart']);
    if (s.houses) rows.push(['Houses', s.houses, s.houses > 0 ? 'good' : 'bad', 'house']);
    const net = s.in - s.out;
    ov.className = 'dark';
    ov.innerHTML = `<div class="sum in-pop"><h2>${uk.icon('moon', 1)}${esc(W.dayDone(s.day))}</h2><div class="sleepy">${esc(say(homeId() === 'basement' ? 'sleepy' : 'sleepyAway'))}</div>
      ${rows.map((r, i) => `<div class="srow"><span>${uk.icon(r[3], 1)} ${r[0]}</span><span class="slot ${r[2]}" data-slot="${i}"></span></div>`).join('')}
      <div class="srow net"><span>Net</span><span class="slot ${net >= 0 ? 'good' : 'bad'}" data-slot="net"></span></div>
      <button class="btn green wide" id="sumGo" style="margin-top:8px">Read the paper &#9654;</button></div>`;
    ov.classList.remove('hidden');
    const fmts = [v => signed(v), v => v ? '−' + money(Math.abs(v)) : '$0', v => (v < 0 ? '−' : '+') + Math.abs(v) + ' ♥', v => '+' + v];
    const slots = [];
    rows.forEach((r, i) => slots.push([ov.querySelector(`[data-slot="${i}"]`), r[1], fmts[i]]));
    slots.push([ov.querySelector('[data-slot="net"]'), net, v => signed(v)]);
    slots.forEach(([el, v, fmt], i) => {
      const last = i === slots.length - 1, li = fmt(v).search(/\d(?!.*\d)/);
      uk.odometer(el, v, { fmt, spin: true, delay: 200 + i * 380, stagger: 70, dur: 420, lh: el.closest('.net') ? 30 : 26,
        onLand: j => { if (j !== li) return; uk.bump(el, 'landed'); uk.sfx(last ? (v >= 0 ? 'coin' : 'wah') : 'tick'); if (last) uk.buzz(v >= 0 ? [15, 30, 15] : 40); } });
    });
    ov.onpointerdown = e => { if (e.target.id === 'sumGo') return; for (const [el, v, fmt] of slots) { el._odo = null; uk.setPrefs({ motion: false }); uk.odometer(el, v, { fmt }); this.applyPrefs(); } };
    $('sumGo').onclick = () => { this.showPaper({ thwack: true }); DPX.dawn(); };   // dawn comes up behind the paper
  }
  showPaper(o = {}) {
    const p = G.paper();
    const season = C.seasonOf(S.day)[0].toUpperCase() + C.seasonOf(S.day).slice(1);
    const wx = { clear: 'Clear', overcast: 'Overcast', rain: 'Rain', wind: 'Windy', fog: 'Fog', snow: 'Snow' }[p.weather] || '';
    const hol = p.holidayToday ? C.HOLIDAY_NAMES[p.holidayToday] : p.holiday ? C.HOLIDAY_NAMES[p.holiday] + ' tomorrow' : '';
    const news = p.news.length ? p.news.map(n => `<li>${esc(n.text)}</li>`).join('') : '<li>A quiet night on Dogwood Street. Suspiciously quiet.</li>';
    const pend = G.pendingCount();
    const sale = Object.keys(S.sale).filter(id => !G.owned(id)).sort((a, b) => G.priceOf(a) - G.priceOf(b))[0];
    const ahead = (p.ahead || []).slice(0, 6);
    const ad = sale ? `<div class="ad">FOR SALE: ${esc(G.lot(sale).address)}. ${G.lot(sale).beds} bed. ${money(G.priceOf(sale))}${S.today[sale] != null ? ', TODAY ONLY' : ''}. Call the bank.</div>` : '';
    const ov = $('overlay');
    ov.className = '';
    ov.innerHTML = `<div class="paper ${o.thwack && !uk.still() ? 'thwack unfold' : 'in-pop'}">
      <div class="mast">The Midtown Morning</div>
      <div class="dateline"><span>Day ${S.day} · ${G.weekday(S.day)}</span><span>${season} · 25¢</span></div>
      <div class="fold">
        <div class="pages"><div class="track">
          <div class="page"><div class="head1">${esc(p.heads[0])}</div>${p.subs[0] ? `<div class="hsub">${esc(p.subs[0])}</div>` : ''}<div class="pic" data-pic="1"></div><div class="head2">${esc(p.heads[1])}</div>${p.subs[1] ? `<div class="hsub">${esc(p.subs[1])}</div>` : ''}
            <div class="wxbox"><span class="wxi wx-${p.weather}"></span><span class="grow"><b>Weather: ${esc(wx)}</b>${hol ? ' · ' + esc(hol) : ''}<br>${esc(p.weatherLine || '')}</span></div></div>
          <div class="page"><div class="box" style="margin-top:0"><h3>Your news</h3><ul>${news}${pend ? `<li>${pend} text${pend > 1 ? 's' : ''} waiting for a reply.</li>` : ''}</ul></div>
            ${ahead.length ? `<div class="box ahead"><h3>Coming up</h3><ul>${ahead.map(a => `<li class="k-${a.k}">${esc(a.text)}</li>`).join('')}</ul></div>` : ''}</div>
          <div class="page"><div class="box" style="margin-top:0"><h3>Want ads</h3>${p.jobs.length ? p.jobs.map(j => `<div class="wa"><b>${esc(j.name.toUpperCase())}.</b> ${esc((j.say || [''])[0])} Pays ${money(j.pays[0])}–${money(j.pays[1])}. ${j.energy || 1}⚡.</div>`).join('') : `<div class="wa">${esc(W.jobsNone)}</div>`}
            <div class="sub" style="margin-top:4px">Take them from the cork board in the Crew tab.</div></div>${ad}</div>
          <div class="page">${p.heads.slice(2).map((x, i) => `<div class="head2" style="margin-top:${i ? 8 : 0}px">${esc(x)}</div>${p.subs[i + 2] ? `<div class="hsub">${esc(p.subs[i + 2])}</div>` : ''}`).join('')/* (all the rest: a fourth when a milestone's on top, Fern) */}<div class="box"${p.heads[2] ? '' : ' style="margin-top:0"'}><h3>${esc(p.longRead.split(':')[0])}</h3><div style="font-size:var(--f2);line-height:19px">${esc(p.longRead.split(':').slice(1).join(':'))}</div></div></div>
        </div></div>
        <div class="pnav"><button data-pg="-1">&#9664;</button><i class="dot on"></i><i class="dot"></i><i class="dot"></i><i class="dot"></i><button data-pg="1">&#9654;</button></div>
        <button class="btn green wide" style="margin-top:6px" id="paperGo">Start the day &#9654;</button>
      </div></div>`;
    ov.classList.remove('hidden');
    ov.onpointerdown = null;
    const pic = ov.querySelector('[data-pic]');
    if (pic) { let ids = D.map.lots.filter(l => l.kind !== 'shop').map(l => l.id); if (!ids.length) ids = D.map.lots.map(l => l.id); /* Commerce Row: only buildings */ const c = this.thumb(p.pic || ids[(S.day * 7) % ids.length], 150, 37); c.style.cssText = 'width:100%;height:100%;display:block'; pic.appendChild(c); }
    const paper = ov.querySelector('.paper'), track = ov.querySelector('.track'), dots = ov.querySelectorAll('.pnav .dot');
    let pg = 0;
    const PAGES = 4; const go = n => { n = Math.max(0, Math.min(PAGES - 1, n)); if (n === pg) { uk.shake(track, 3, 200); return; } pg = n; track.style.transform = `translateX(${-pg * 100}%)`; dots.forEach((d, i) => d.classList.toggle('on', i === pg)); uk.sfx('flip'); };
    this.paperPage = go;
    ov.querySelectorAll('[data-pg]').forEach(b => b.onclick = () => go(pg + +b.dataset.pg));
    uk.swipe(ov.querySelector('.pages'), { axis: 'x', onMove: dx => { track.style.transition = 'none'; track.style.transform = `translateX(calc(${-pg * 100}% + ${dx}px))`; },
      onEnd: (dx, dy, vx) => { track.style.transition = ''; const n = dx < -50 || vx < -0.4 ? pg + 1 : dx > 50 || vx > 0.4 ? pg - 1 : pg; if (n === pg || n < 0 || n > PAGES - 1) track.style.transform = `translateX(${-pg * 100}%)`; go(n); return true; } });
    if (o.thwack && !uk.still()) setTimeout(() => { uk.sfx('thwack'); uk.buzz(25); uk.shake(this.app, 5, 240); }, 260);
    audio.play('jazz');
    $('paperGo').onclick = () => {
      DPX.morning();   // a fresh morning, the buttons back
      ov.classList.add('hidden'); ov.className = 'hidden'; this.quiet = false;
      audio.play(this.screen === 'house' ? 'jazz' : this.screen === 'estate' ? 'rag' : 'funk');
      const q = this.textQueue.splice(0); if (q.length) setTimeout(() => this.showTexts(q), 350);
    };
  }
  collectAll() {
    const r = G.collectAll();
    if (!r.sum) return;
    this.cashLag++;
    r.from.forEach((f, i) => this.flyCoins(this.map.lotScreen(f.lot), f.amt, i === r.from.length - 1 ? () => this.walletGulp(r.sum) : null));
  }
  flyCoins(from, amt, done) {
    uk.flyTo(this.fx, from, $('walletIco'), { n: 5, onEach: i => { if (i % 2 === 0) uk.sfx('coin', { rate: 1 + i * 0.06, vol: .6 }); }, onDone: done });
  }

  // ---------------------------------------------------------- portraits that blink and react
  kitLook(id) {
    if (id === 'you') return this.myLook();
    if (id === 'grandma') return ME.GRANDMA_LOOK;
    const lk = G.FACES[id] || (D.game.cast[id] && D.game.cast[id].look) || this.appLook(id);
    if (!lk) return null;
    this._lk = this._lk || {};
    if (!this._lk[id] || this._lk[id].src !== lk) this._lk[id] = { src: lk, look: ME.fixLook(lk) };
    return this._lk[id].look;
  }
  appLook(id) { for (const h of N.households()) for (const p of h.people) if (p.id === id) return p.look; return null; }
  portrait(id, size = 56) { const lg = this.legendCrop(id, size); if (lg) return lg; const lk = ME.ready() && this.kitLook(id); if (lk) return ME.lookPortrait(lk, size); return spritePortrait(id, size) || portraitCanvas(Object.assign({ id }, G.cast(id)), size); }
  // a legend's face from Mabel's legends.png, moved in or not (the same set houseview walks them in; Dez/Kelly/Dani: their first look)
  legendSet(id) {
    if (!/^lg_/.test(id) || !SP.legends) return null;
    const per = F.legendPerson(id); if (!per) return null;
    const first = String(per.name || '').toLowerCase().split(' ')[0].replace(/[^a-z]/g, ''), bare = String(per.name || '').toLowerCase().replace(/^(mr|mrs|ms|miss|dr)\.?\s+/, '').split(' ')[0].replace(/[^a-z]/g, '');
    const tail = id.replace(/^lg_[a-z0-9]+_?/, ''), by = ((SP.legends.notes || {}).by_legend || {})[per.legend] || {};
    let v = by[first] || by[bare] || by[tail] || by[per.legend] || null; if (Array.isArray(v)) v = v[0];
    return v && SP.legends.frames[v + '_idle_0'] ? v : null;
  }
  legendCrop(id, size, blink = false) {
    const set = this.legendSet(id), r = set && (SP.legends.frames[set + (blink ? '_blink_0' : '_idle_0')]); if (!r) return null;
    const c = document.createElement('canvas'); c.width = size; c.height = size;
    const ctx = c.getContext('2d'); ctx.imageSmoothingEnabled = false;
    ctx.fillStyle = '#bfe0f2'; ctx.fillRect(0, 0, size, size);
    const s = Math.max(1, Math.floor(size / 12));
    ctx.drawImage(SP.legends.img, r[0] + (r[2] - 24) / 2 + 5, r[1] + 7, 14, 14, Math.round((size - 14 * s) / 2), Math.round(size - 14 * s + s), 14 * s, 14 * s);
    return c;
  }
  portraitBlink(id, size) {
    if (this.legendSet(id)) return this.legendCrop(id, size, true);
    const lk = ME.ready() && this.kitLook(id); if (lk) return ME.lookPortrait(lk, size, true);
    const r = SP.people && SP.people.frames[id + '_blink_0'];
    if (r) {
      const c = document.createElement('canvas'); c.width = size; c.height = size;
      const ctx = c.getContext('2d'); ctx.imageSmoothingEnabled = false;
      ctx.fillStyle = '#bfe0f2'; ctx.fillRect(0, 0, size, size);
      const s = Math.max(1, Math.floor(size / 12));
      ctx.drawImage(SP.people.img, r[0] + (r[2] - 24) / 2 + 5, r[1] + 7, 14, 14, Math.round((size - 14 * s) / 2), Math.round(size - 14 * s + s), 14 * s, 14 * s);
      return c;
    }
    if (spritePortrait(id, 8)) return null;
    return portraitCanvas(Object.assign({ id }, G.cast(id)), size, 'closed');
  }
  moodOf(t) {
    const m = this.mood[t];
    if (m && m.until > performance.now()) return m.k;
    const st = S.tenants[t];
    if (st && G.owned(st.house) && G.problemsAt(st.house).some(p => p.stage >= 2)) return 'grumpy';
    return null;
  }
  setMood(t, k, secs = 20) { this.mood[t] = { k, until: performance.now() + secs * 1000 }; }
  face(id, size = 56, css = 52, mood = true) {
    const w = document.createElement('span'); w.className = 'face';
    if (!G.FACES[id] && (G.phoneOnly(id) || (/^lg_/.test(id) && !(S.tenants || {})[id] && !this.legendSet(id))) && !hasTown(id)) { w.classList.add('nopic'); w.textContent = G.senderName(id).charAt(0); w.style.width = w.style.height = css + 'px'; return w; }   // a letter only where nobody's been drawn
    const a = this.portrait(id, size); a.style.width = a.style.height = css + 'px'; w.appendChild(a);
    const b = this.portraitBlink(id, size);
    if (b) { b.className = 'blink'; b.style.width = b.style.height = css + 'px'; w.appendChild(b); w.style.setProperty('--bd', (-Math.random() * 4).toFixed(2) + 's'); }
    const m = mood && this.moodOf(id);
    if (m) { w.classList.add(m); const i = document.createElement('span'); i.className = 'mood is is-' + (m === 'happy' ? 'heart' : 'anger'); w.appendChild(i); }
    return w;
  }
  faces(root, size, css) { root.querySelectorAll('[data-portrait]').forEach(s => s.replaceWith(this.face(s.dataset.portrait, size, css))); }
  // points gained or lost, without a number (20 points are one heart): the heart being filled goes up or down a little (Basil)
  heartMove(t, pts, big) {
    const now = ((S.tenants[t] || {}).pts || 0) / 20, was = Math.max(0, Math.min(5, now - pts / 20)), at = pts >= 0 ? Math.min(4, Math.floor(was)) : Math.min(4, Math.max(0, Math.ceil(was) - 1)), f = v => Math.round(Math.max(0, Math.min(1, v - at)) * 100);
    return `<span class="hmove${big ? ' big' : ''}${pts < 0 ? ' down' : pts > 0 ? ' up' : ''}" style="--a:${f(was)};--b:${f(now)}"><i class="is is-heart_off"></i><i class="is is-heart"></i></span>`;
  }
  likes(t, pts) { return G.senderName(t) + (pts > 0 ? ' likes that' : " didn't like that"); }
  likeToast(t, pts) {
    this.toast(this.likes(t, pts), pts > 0 ? 'good' : 'bad', 'heart');
    const l = $('toasts').lastElementChild, i = l && l.querySelector('.is-heart'); if (i) i.outerHTML = this.heartMove(t, pts);
  }
  // pixel hearts; the ones that just filled pop
  heartsHtml(t) {
    const h = Math.floor(((S.tenants[t].pts || 0) + 5) / 20);
    const was = this.hp[t]; this.hp[t] = h;
    if (was != null && h > was) { this.setMood(t, 'happy'); setTimeout(() => uk.sfx('pop', { rate: 1.1 }), 250); uk.buzz(12); }
    if (was != null && h < was) this.setMood(t, 'grumpy', 12);
    let s = '';
    for (let i = 0; i < 5; i++) s += `<span class="is ${i < h ? 'is-heart' : 'is-heart_off'}${was != null && i >= was && i < h ? ' pop' : ''}"></span>`;
    return `<span class="hearts">${s}</span>`;
  }

  // ---------------------------------------------------------- house panel
  renderHousePanel() {
    const id = this.houseId; if (!id) return;
    if (this.atHome) return this.renderHomePanel();
    if (this.holdingBuy) { this.panelDirty = true; return; }
    const l = G.lot(id), own = G.owned(id);
    const el = $('housePanel');
    const ts = G.tenantsIn(id);
    const cond = G.condition(id), gr = FX.on && own && FX.rec(id) ? FX.avgGrade(id) : G.grade(cond);     // Fix It Up: an owned house shows its parts' grade
    const probs = G.problemsAt(id);
    let h = `<div class="hp-head"><button class="backbtn" id="hpBack">&#9664;</button>
      <div class="sign grow"><div class="addr">${esc(l.address)}</div><div class="nick">${esc((G.NOTICE.ok(NICK[id] || '') && NICK[id]) || (l.hood === 'cedarvale' && l.type === 'rowhouse' ? 'townhome' : { capecod: 'cape cod', splitlevel: 'split-level', rowhouse: 'row house' }[l.type] || l.type || 'house'))} · ${l.beds} bed · ${l.baths} bath</div></div>
      <div class="gradebox"><span class="grade g${String(gr).replace('+', 'p')}">${gr}</span></div></div>`;
    const justSold = !own && S.sale[id] == null && S.today[id] == null && S.honor && S.honor.sold && S.honor.sold[id];      // no offer to buy it straight back behind the Sold window
    if (!own && !justSold) {
      const price = G.priceOf(id);
      const today = S.today[id] != null;
      const poor = S.cash < price;
      h += `<div class="card sale"><div class="row"><div class="grow"><div class="name">${today ? '<span class="circled">TODAY ONLY</span> ' : ''}For sale</div>
        <div class="sub">${ts.length ? 'Comes with ' + ts.map(t => G.cast(t).name).join(' & ') + ' · rent ' + money(G.rentFor(id)) + '/wk' : esc(W.emptyComes)}</div></div>
        <div class="price">${money(price)}</div></div>
        ${G.MONEY.stop() ? `<button class="btn green wide" id="hpBuy" style="margin-top:6px" disabled>${esc(G.MONEY.stop())}</button>` : poor ? `<button class="btn green wide" id="hpBuy" style="margin-top:6px" disabled>Need ${money(price - S.cash)} more</button>`
          : `<button class="btn green wide holdbtn" id="hpBuy" style="margin-top:6px"><span class="ringhost">${uk.icon('coin', 1)}</span><span>Hold to buy · ${money(price)}</span><span class="fillbar"></span></button>`}</div>`;
    }
    if (this.chat) h += this.chatHtml();
    for (const t of ts) {
      const st = S.tenants[t], td = G.tdef(t);
      const p = this.house.people.find(q => q.id === t);
      const doing = p ? (p.state === 'held' ? 'Being held. Hates it.' : p.state === 'walk' ? 'Walking' : DOING[this.house.useOf(p)] || W.existing) : atWork(t) ? `At work, ${placeName(atWork(t))}` : 'Out';
      h += `<div class="card tcard"><div class="row"><span data-portrait="${t}"></span>
        <div class="grow"><div class="row wrap"><span class="name">${esc(G.cast(t).name)}</span>${this.heartsHtml(t)}</div>
        <div class="tags">${(td.traits || []).map(x => `<span class="tag">${esc(x)}</span>`).join('')}${this.petTags([t])}</div>
        <div class="doing"><span class="say">${esc(doing)}</span></div>
        <div class="rentl">${uk.icon('coin', 1)}${money(G.rentOf(t))}/wk · ${G.weekday(td.rent_day).slice(0, 3)}${own ? ' · paid ' + st.paid + '×' : ''}</div>${own ? this.tenantStatus(t) + this.bookLines(t) : ''}</div>
        </div>${own ? `<div class="tbtns"><button class="btn small plain" data-chat="${t}" ${G.canChat(t) && !this.chat ? '' : 'disabled'}>${G.canChat(t) ? 'Chat <span class="cost">1</span>' + uk.icon('bolt', 1) : 'Chatted'}</button>
          <button class="btn small plain" data-hang="${t}" ${SO.canHang(t) ? '' : 'disabled'}>${SO.canHang(t) ? 'Hang out' : atWork(t) ? 'At work' : 'Hung out'}</button><button class="btn small plain" data-gift="${t}">Gift</button></div>` : ''}</div>`;
    }
    if (!ts.length && own && l.kind !== 'shop') h += this.listingHtml(id);
    for (const p of probs) {
      const def = D.game.problems[p.type];
      h += `<div class="card problem"><div class="name" style="color:#c0362f">${esc(def.title)}</div>${p.fixAt ? '' : `<div class="sub ${G.worsensIn(p) === 1 ? 'warnline' : ''}">${esc(this.worseLine(p))}</div>`}
        ${p.fixAt ? `<div class="sub" style="color:#2f7f3a">${p.crew || 'Steve'} is booked for ${p.fixAt - S.day <= 1 ? 'tomorrow' : 'in ' + (p.fixAt - S.day) + ' days'}.</div>` : own ? this.fixButtons(p) : ''}</div>`;
    }
    if (own) {
      const rent = G.rentReadyAt(id);
      h += `<div class="btns"><button class="btn green" id="hpCollect" ${rent ? '' : 'disabled'}>${rent ? uk.icon('env', 1) + 'Collect ' + money(rent) : esc(W.noRent)}</button>
        </div>` + this.fixMenuHtml(id);
    }
    el.innerHTML = h;
    this.faces(el, 56, 52);
    if (this.dealNext) { this.dealNext = false; uk.deal(el, ':scope > .card, :scope > .btns'); }
    $('hpBack').onclick = () => { this.setScreen('map'); this.map.v.flyTo(this.map.v.cx, this.map.v.cy, 2.4, 350); };
    const bb = $('hpBuy');
    if (bb && !bb.disabled) uk.hold(bb, 750, () => this.doBuy(id), {
      ringAt: bb.querySelector('.ringhost'),
      onStart: () => { this.holdingBuy = true; },
      onStop: () => { this.holdingBuy = false; if (this.panelDirty) { this.panelDirty = false; setTimeout(() => this.renderHousePanel(), 0); } },
      onTap: () => { uk.bump(bb, 'wig'); uk.sfx('nope'); this.toast(W.holdToBuy); }
    });
    if ($('hpCollect')) $('hpCollect').onclick = () => { const b = $('hpCollect'); this.cashLag++; const s = G.collectAt(id); if (!s) { this.cashLag--; return; } uk.flyTo(this.fx, b, $('walletIco'), { n: 5, onEach: i => { if (i % 2 === 0) uk.sfx('coin', { rate: 1 + i * .06, vol: .6 }); }, onDone: () => this.walletGulp(s) }); };
    this.fixMenuWire(id);
    el.querySelectorAll('[data-chat]').forEach(b => b.onclick = () => this.startChat(b.dataset.chat));
    this.fixWire(el, () => this.renderHousePanel());
    el.querySelectorAll('[data-hang]').forEach(b => b.onclick = () => this.openHangouts(b.dataset.hang));
    el.querySelectorAll('[data-gift]').forEach(b => b.onclick = () => this.openGift(b.dataset.gift));
    el.querySelectorAll('[data-reply]').forEach(b => b.onclick = () => this.chatReply(+b.dataset.reply));
    if (this.chat && this.chat.done && el.querySelector('#chatDone')) this.chatBye(this.chat.t);   // the leave button works after any redraw
    el.querySelectorAll('[data-list]').forEach(b => b.onclick = () => { uk.bump(b); if (N.list(id, b.dataset.list) === false) { uk.sfx('nope'); return this.toast(W.oneListing, 'bad'); } uk.sfx('pop'); const n = N.appsFor(id).length; this.toast(n ? `Listed. ${n} applicant${n > 1 ? 's' : ''} already!` : 'Listed. Applicants come in the morning.', 'good'); this.renderHousePanel(); });
    el.querySelectorAll('[data-unlist]').forEach(b => b.onclick = () => { N.unlist(id); this.renderHousePanel(); });
    el.querySelectorAll('[data-app]').forEach(b => b.onclick = () => this.openApplicant(b.dataset.app));
  }
  tenantStatus(t) {
    const st = S.tenants[t], bits = [];
    if (st.late) bits.push(`<span class="tag bad">Rent late</span>`);
    if (st.leaving) bits.push(`<span class="tag alarm">Moving out</span>`);
    else if (st.warn >= 2) bits.push(`<span class="tag bad">Warned you twice</span>`);
    else if (st.warn === 1) bits.push(`<span class="tag warn">Unhappy</span>`);
    const info = st.hh && S.hh[st.hh];
    if (info && info.until >= 900000) bits.push(`<span class="tag">${info.came === 'house' ? 'No lease' : 'Here to stay'}</span>`); else if (info) { const left = Math.ceil((info.until - S.day) / 7); bits.push(`<span class="tag">Lease: ${info.renew ? 'renewed' : left <= 1 ? Math.max(0, info.until - S.day) + ' days left' : left + ' wks left'}</span>`); }
    return bits.length ? `<div class="tags">${bits.join(' ')}</div>` : '';
  }
  // an empty house: pick a rent, then applicants turn up
  listingHtml(id) {
    const li = (S.listed || {})[id];
    if (!li && !N.canList(id)) return `<div class="card warm"><div class="name">${esc(W.emptyList)}</div><div class="sub">${esc(W.listCap(LV.listSlots(), LV.listSlotsNext() ? `A ${['', '', '', 'third', 'fourth'][LV.listSlotsNext()[1]]} opens at Level ${LV.listSlotsNext()[0]}.` : ''))}</div></div>`;
    if (!li) {
      const opt = (k, c) => `<button class="btn ${c}" data-list="${k}">${N.LEVELS[k].name}<br><small>${money(N.asking(id, k))}/wk</small></button>`;
      return `<div class="card warm"><div class="name">${esc(W.emptyList)}</div><div class="sub">${esc(W.pickRent)}</div>
        <div class="btns3">${opt('low', 'plain')}${opt('fair', 'plain')}${opt('greedy', 'plain')}</div></div>`;
    }
    const apps = N.appsFor(id);
    let h = `<div class="card warm"><div class="row"><div class="grow"><div class="name">Listed · ${N.LEVELS[li.level].name} rent</div><div class="sub">${esc(apps.length ? W.tapApps : W.noApps)}</div></div><button class="btn small gray" data-unlist="1">Unlist</button></div>`;
    for (const a of apps) {
      const hh = N.hhDef(a.hh); if (!hh) continue;
      const left = a.until - S.day;
      h += `<button class="lrow appl${hh.legend ? ' legend' : ''}" data-app="${a.id}" style="width:100%;text-align:left;margin-top:6px">${hh.people.map(p => `<span data-portrait="${p.id}"></span>`).join('')}
        <div class="grow"><div class="name">${esc(G.names(hh.people.map(p => p.id)))}</div><div class="sub">${esc(hh.people.map(p => p.job).filter(Boolean).join(' · '))}</div>
        ${a.ref ? `<div class="tags"><span class="tag good">${a.sent ? 'Sent by' : 'Friend of'} ${esc(a.sent ? a.sent.name : G.cast(a.ref).name)}</span></div>` : ''}${hh.legend || this.petTags(hh.people.map(p => p.id), hh) ? `<div class="tags">${hh.legend ? `<span class="tag gold">${hh.friend ? 'OLD FRIEND' : 'Legend'}</span>` : ''}${this.petTags(hh.people.map(p => p.id), hh)}</div>` : ''}<div class="sub"><span class="price">${money(a.rent)}/wk</span> · ${left <= 0 ? 'leaving today' : left === 1 ? 'here till tomorrow' : 'here ' + left + ' more days'}</div></div></button>`;
    }
    return h + '</div>';
  }
  openApplicant(aid) {
    const a = S.apps.find(x => x.id === aid); if (!a) return;
    const hh = N.hhDef(a.hh); if (!hh) return;
    const pw = hh.pitch_who || [];
    const pitch = (hh.pitch || []).map((t, i) => { const pp = hh.people.find(p => p.id === pw[i]) || hh.people[0]; return `<div class="bub"><b>${esc(pp.name)}:</b> ${esc(SPK.fill(t))}</div>`; }).join('');
    const ppl = hh.people.map(p => `<div class="row" style="gap:6px;margin:4px 0"><span data-portrait="${p.id}"></span><div class="grow"><div class="name">${esc(p.full || p.name)}</div><div class="sub">${esc(p.job || '')}</div>
      <div class="tags">${(p.traits || []).map(x => `<span class="tag">${esc(x)}</span>`).join(' ')}${this.petTags([p.id], null, p)}</div></div></div><div class="sub" style="margin-bottom:4px">${esc(p.bio || '')}</div>${this.madeLines(p)}`).join('');
    const stay = hh.stay || [6, 12];
    this.modal(`${hh.legend ? `<div class="legendband">${hh.friend ? 'OLD FRIEND' : 'Legend'}</div>` : ''}<h2>${esc(W.applicants)} · ${esc(G.lot(a.lot).address)}</h2>${ppl}
      <div class="chat" style="margin:6px 0">${a.sent ? `<div class="bub"><b>${esc(hh.people[0].name)}:</b> ${esc(a.sent.line)}</div>` : ''}${pitch}</div>
${this.petCardLine(hh)}
      ${hh.good ? `<div class="card" style="background:#eaffea"><b style="color:#2f7f3a">${esc(W.goodNews)}</b> ${esc(hh.good)}</div>` : ''}
      ${hh.red_flag ? `<div class="card" style="background:#fff0ee"><b style="color:#c0362f">${esc(W.redFlag)}</b> ${esc(hh.red_flag)}</div>` : ''}
      <div class="sub">Offers ${money(a.rent)}/wk · ${hh.friend || (hh.open_ended && !hh.leave_by) ? 'wants to stay for good' : `wants ${stay[0]} to ${stay[1]} weeks`} · ${hh.beds || 1} bed${(hh.beds || 1) > 1 ? 's' : ''}</div>
      <div class="btns"><button class="btn gray" id="mNo">Pass</button><button class="btn green" id="mYes">Pick ${esc(hh.people.length > 1 ? 'them' : hh.people[0].name)}</button></div>
      <button class="btn small gray wide" id="mBack" style="margin-top:6px">Back</button>`);
    this.faces($('overlay'), 56, 48);
    if (hh.legend) { $('overlay').querySelector('.modal').classList.add('legend'); if (!this._stung || this._stung !== aid) { this._stung = aid; uk.sting(); uk.buzz([10, 40, 10]); } }
    $('mBack').onclick = () => this.closeModal();
    $('mNo').onclick = () => { N.pass(aid); this.closeModal(); this.toast(W.passed(hh.people[0].name)); this.renderHousePanel(); };
    $('mYes').onclick = () => {
      const got = N.pick(aid); this.closeModal();
      if (!got) return this.toast(W.tooSlow, 'bad');
      uk.sfx('level'); uk.confetti(this.fx, { n: 24 });
      this.toast(`${G.names(got.people.map(p => p.id))} moved in!` + (this.fixMovingNote ? this.fixMovingNote((S.hh[got.id] || {}).lot) : ''), 'good', 'house');   // round 9: Moving Day, if it came up
      if (this.screen === 'house') this.house.open(this.houseId);
      this.renderHousePanel();
    };
  }
  // cats and dogs live with their people now: a paw and the name on the cards (Patty's PM.petOf / petsOf decides; fish and birds stay talk only)
  petsOf(ids, hh, person) {
    const PMm = F.PM || {}, out = [], seen = new Set(), add = x => { if (x && !x.denied && (x.kind === 'cat' || x.kind === 'dog') && x.name && !seen.has(x.id || x.name)) { seen.add(x.id || x.name); out.push(x); } };
    try {
      if (hh && PMm.petsOf) { for (const x of [].concat(PMm.petsOf(hh, { day: S.day }) || [])) add(x); return out; }
      for (const id of ids) add(PMm.petOf ? PMm.petOf(person && person.id === id ? person : (F.person(id) || id)) : null);
    } catch (e) { console.warn('pets', e); }
    return out;
  }
  // the applicant card: one line from the owner about the pet (pets.json "card"), if there's one that fits
  petCardLine(hh) {
    if (!this.petsOf([], hh).length) return '';
    for (const p of hh.people) { const x = G.petLine(p.id, 'card'); if (x && x.line) { const by = (x.who && hh.people.find(q => q.id === x.who)) || p; return `<div class="chat" style="margin:4px 0"><div class="bub"><b>${esc(by.name)}:</b> ${esc(x.line)}</div></div>`; } }
    return '';
  }
  petTags(ids, hh, person) { return this.petsOf(ids, hh, person).map(x => `<span class="tag pet"><i class="paw"></i>${esc(x.name)}</span>`).join(''); }
  // a made person's card lines: the habits you can see coming, and how they text
  // what you've found out: their want once they've brought it up, their secret once it's out (Patty's wants.js)
  bookLines(t) {
    let b = []; try { b = WS.book(t) || []; } catch (e) { b = []; }
    return b.map(x => `<div class="sub quirkline"><b>${x.about === 'secrets' ? 'Secret' : 'Wants'}:</b> ${esc(x.text)}${x.about === 'wants' && x.end ? ` <span class="muted">(${esc({ good: 'it worked out', bad: "it didn't work out", mid: 'sort of worked out' }[x.end] || 'over now')})</span>` : ''}</div>`).join('');
  }
  madeLines(p) {
    if (!p || !p.made) return '';
    const q = (p.quirks || []).filter(x => x.known && x.card).map(x => `<div class="sub quirkline"><b>${esc(x.name)}.</b> ${esc(x.card)}</div>`).join('');
    const t = F.textingLine(p);
    return q + (t ? `<div class="sub textline">${uk.icon('phone', 1)}<b>Texts:</b> ${esc(t[0])}. ${esc(t[1] || '')}</div>` : '');
  }
  // ---------------------------------------------------------- you: your look, your home, Grandma's basement
  myLook() {
    if (!ME.ready()) return null;
    const saved = S.me && S.me.look;
    if (!this._look || this._lookSrc !== saved) { this._lookSrc = saved; this._look = ME.fixLook(saved || { spark: ME.rgb(uk.prefs.spark) }); }
    return this._look;
  }
  setMyLook(look) {
    S.me = Object.assign(S.me || {}, { look: ME.fixLook(look), made: true });
    S.settings.spark = ME.hex(S.me.look.spark); this.applyPrefs();
    this._look = null; this.myLook();
    if (this.house) this.house.setLook(this.myLook());
    G.save();
  }
  grandmaChoice() {
    uk.sfx('flip', { vol: .6 });
    this.modal(`<h2>${esc(G.lot(D.game.story_lots.grandma).address)}</h2><div class="sub">Grandma's house. You live downstairs.</div>
      <div class="pick2"><button class="btn purple" id="mGran"><span data-portrait="grandma"></span>Grandma's</button><button class="btn teal" id="mBase">${uk.icon('house', 1)}Your basement</button></div>
      <button class="btn small gray wide" id="mNo" style="margin-top:8px">Close</button>`);
    this.faces($('overlay'), 48, 40);
    $('mNo').onclick = () => this.closeModal();
    $('mGran').onclick = () => { this.closeModal(); this.peek('grandma', pick(['Eat something. Love, Grandma', 'Did you wear a coat?', 'Your tenants called me. Twice.', 'Come up for pie later.'])); };
    $('mBase').onclick = () => { this.closeModal(); this.goHome(); };
  }
  goHome(o = {}) {
    if (!ME.ready()) return this.toast(W.homeLoading);
    if (!S.me || !S.me.made) { this.openCreator({ first: true }); return; }
    this.enterHome({ spark: o.spark !== false });
  }
  enterHome(o = {}) {
    this.houseId = homeId(); this.chat = null; this.dealNext = true; this.atHome = true;
    this.setScreen('house'); $('housewrap').classList.add('home');
    this.house.openHome(this.myLook(), o);
    this.renderHousePanel();
    if (!o.spark) this.onArrived();
  }
  leaveHome() {
    const ok = this.house.leave(() => { if (this.atHome) { this.setScreen('map'); this.map.v.flyTo(this.map.v.cx, this.map.v.cy, 2.4, 350); } });
    if (ok) { const b = $('hmLeave'); if (b) b.disabled = true; }
  }
  onHomeDoor() { this.leaveHome(); }
  onArrived() {
    S.seen = S.seen || {};
    if (!S.seen.homeHint) { S.seen.homeHint = 1; G.save(); setTimeout(() => { if (this.atHome) this.toast('Tap the floor to walk. Tap your things to use them.', '', 'house'); }, 400); }
  }
  onMeDoing() { const el = $('meDoing'); if (el && this.atHome) el.textContent = this.meDoing(); }
  meDoing() {
    const p = this.house.me; if (!p) return 'Home';
    if (p.state === 'held') return W.heldYourself;
    if (p.state === 'spawn') return 'Arriving in a flash';
    if (p.state === 'walk') return 'Walking';
    return (homeDef().doing || {})[this.house.useOf(p)] || ME_DOING[this.house.useOf(p)] || (p.snack ? 'Snacking' : 'Hanging around');
  }
  renderHomePanel() {
    const el = $('housePanel'), look = this.myLook();
    let h = `<div class="hp-head"><button class="backbtn" id="hpBack">&#9664;</button>
      <div class="sign home grow"><div class="addr">${esc(homeDef().yours || 'Your basement')}</div><div class="nick">${homeId() === 'basement' ? `Under ${esc(G.lot(D.game.story_lots.grandma).address)} · Grandma's rules` : esc(homeDef().nick)}</div></div></div>
      <div class="card warm mecard"><div class="row"><span data-portrait="you"></span><div class="grow"><div class="name">${esc(look ? look.name : 'You')}</div>
        <div class="doing"><span class="say" id="meDoing">${esc(this.meDoing())}</span></div>
        <div class="sub">${esc(W.holdHint)}</div></div></div></div>
      ${S.step && S.step.length ? `<button class="card stepcard" id="hmStep"><div class="row"><span class="is is-heart"></span><div class="grow"><div class="name">Something on your step</div><div class="sub">${esc(S.step.some(g => g.who) ? 'From ' + G.names([...new Set(S.step.map(g => g.who).filter(Boolean))]) : [...new Set(S.step.map(g => g.item))].join(', '))}</div></div><span class="btn small green">Take it</span></div></button>` : ''}
      <div class="btns3"><button class="btn purple" id="hmLook">${uk.icon('hanger', 1)}Look</button><button class="btn night" id="hmBed">${uk.icon('bed', 1)}Bed</button><button class="btn teal" id="hmLeave">${uk.icon('door', 1)}Leave</button></div>${this.house.decor ? this.house.decor.panelHtml() : ''}`;
    el.innerHTML = h;
    this.faces(el, 56, 52);
    if (this.dealNext) { this.dealNext = false; uk.deal(el, ':scope > .card, :scope > .btns3'); }
    $('hpBack').onclick = () => this.leaveHome();
    $('hmLeave').onclick = () => this.leaveHome();
    $('hmBed').onclick = () => this.askBed();
    if ($('hmStep')) $('hmStep').onclick = () => { this.openStep(); };
    $('hmLook').onclick = () => { const s = this.house.spots.find(q => q.use === 'mirror'); if (s && this.house.me && this.house.me.state !== 'held') this.house.useSpot(s); else this.openCreator({ from: 'home' }); };
    if (this.house.decor) this.house.decor.bindPanel(el);
  }
  // decorating shops: which stock tier your level has opened (1 to 4; Levels 2, 4 and 7 add one each)
  decoTier() { return LV.decoTier(); }
  askBed() {
    if (this.sleeping || this.house.sleepCb) return;
    uk.sfx('flip', { vol: .5 });
    this.modal(`<h2>${esc(W.bedTitle)}</h2><div>${esc(W.bedSub)}</div>
      <div class="btns"><button class="btn gray" id="mNo">Not yet</button><button class="btn night" id="mYes">${uk.icon('moon', 1)}Sleep</button></div>`);
    $('mNo').onclick = () => this.closeModal();
    $('mYes').onclick = () => { this.closeModal(); this.house.goSleep(() => this.nextDay()); this.onMeDoing(); };
  }

  // ---------------------------------------------------------- make your little you (Mabel's paper-doll kit)
  openCreator(o = {}) {
    if (!ME.ready()) return this.toast(W.kitLoading);
    const base = S.me && S.me.look ? S.me.look : Object.assign(ME.defaultLook(), { spark: ME.rgb(uk.prefs.spark) });
    this.cr = { o, look: ME.fixLook(JSON.parse(JSON.stringify(base))), tab: o.tab || 'hair', facing: 0, hop: 0 };
    this.enterKind = o.first || o.from === 'home' ? 'up' : 'right';
    this.setScreen('creator');
    this.renderCreator();
  }
  crSections(tab) {
    const M = SP.me, parts = n => Object.keys(M.layers[n].parts);
    const T = {
      body: [{ k: 'body', label: 'Body', opts: Object.keys(M.bodies), view: 'full', names: Object.fromEntries(Object.entries(M.bodies).map(([k, v]) => [k, v.name])) }, { sw: 'skin', label: 'Skin', pal: 'skin' }, { k: 'bits', label: W.afterShower, opts: ['a', 'b'], view: 'towel', names: { a: 'Chest towel', b: 'Waist towel' } }],
      face: [{ k: 'eyes', label: 'Eyes', opts: parts('eyes'), view: 'head' }, { k: 'face', label: 'Cheeks', opts: parts('face'), view: 'head' }, { k: 'brows', label: 'Brows', opts: ['none', ...parts('brows')], view: 'head', names: { uni: 'Unibrow' } }, { k: 'beard', label: 'Beard', opts: ['none', ...parts('beard')], view: 'head', names: { stache: 'Mustache', chops: 'Mutton chops' } }, { note: W.browNote }],
      hair: [{ k: 'hair', label: 'Hair style', opts: parts('hair'), view: 'head' }, { sw: 'hair_color', label: 'Hair color', pal: 'hair' }],
      top: [{ k: 'top', label: 'Top', opts: parts('top'), view: 'body', names: { tee: 'T-shirt', aloha: 'Aloha shirt' } }, { sw: 'top_color', label: 'Top color', pal: 'cloth' }],
      bottom: [{ k: 'bottom', label: 'Bottom', opts: parts('bottom'), view: 'legs', names: { long_skirt: 'Long skirt' } }, { sw: 'bottom_color', label: 'Bottom color', pal: 'cloth' }],
      shoes: [{ k: 'shoes', label: 'Shoes', opts: ['none', ...parts('shoes')], view: 'feet', names: { none: 'Barefoot' } }, { sw: 'shoes_color', label: 'Shoe color', pal: 'cloth' }],
      hat: [{ k: 'hat', label: 'Hat', opts: ['none', ...parts('hat')], view: 'head', names: { tophat: 'Top hat' } }, { sw: 'hat_color', label: 'Hat color', pal: 'cloth' }],
      extras: [{ k: 'glasses', label: 'Glasses', opts: ['none', ...parts('glasses')], view: 'head', names: { thick: 'Thick frames' } }, { sw: 'glasses_color', label: 'Glasses color', pal: 'cloth' }, { k: 'scarf', label: 'Neck', opts: ['none', ...parts('scarf')], view: 'body', names: { bowtie: 'Bow tie' } }, { sw: 'scarf_color', label: 'Neck color', pal: 'cloth' }, ...(M.layers.extra ? [{ k: 'extra', label: 'Extras', opts: ['none', ...parts('extra')], view: 'head' }, { sw: 'extra_color', label: 'Extras color', pal: 'cloth' }] : []), { k: 'tattoo', label: 'Tattoo', opts: ['none', ...parts('tattoo')], view: 'body' }]
    };
    return T[tab];
  }
  optName(sec, v) { if (sec.names && sec.names[v]) return sec.names[v]; if (v === 'none') return 'None'; const pn = sec.k && SP.me && SP.me.layers[sec.k] && SP.me.layers[sec.k].parts[v] && SP.me.layers[sec.k].parts[v].name; if (pn) return pn; const t = String(v).replace(/_/g, ' '); return t[0].toUpperCase() + t.slice(1); }
  crBoxHtml() {
    const { look, tab } = this.cr, P = SP.me.palettes;
    let h = '';
    for (const sec of this.crSections(tab)) {
      if (sec.note) { h += `<div class="crnote">${esc(sec.note)}</div>`; continue; }
      if (sec.sw) {
        const cols = P[sec.pal].map(c => ME.hex(c[1])), sel = ME.hex(look[sec.sw]);
        h += `<div class="crl">${esc(sec.label)}</div>${uk.swatches('cs_' + sec.sw, cols, sel).replace('class="swatches"', `class="swatches crsw" style="--n:${cols.length > 13 ? 8 : cols.length}"`)}`;
        continue;
      }
      h += `<div class="crl">${esc(sec.label)}: <b id="cv_${sec.k}">${esc(this.optName(sec, look[sec.k]))}</b></div><div class="crgrid">`;
      for (const v of sec.opts) h += `<button class="crt ${look[sec.k] === v ? 'on' : ''}" data-opt="${sec.k}:${v}" aria-label="${esc(this.optName(sec, v))}"><canvas width="${sec.view === 'head' ? 56 : 48}" height="${sec.view === 'head' ? 56 : 48}" data-view="${sec.view}"></canvas></button>`;
      h += '</div>';
    }
    return h;
  }
  drawTiles() {
    const box = $('crBox'); if (!box) return;
    const look = this.cr.look;
    box.querySelectorAll('.crt').forEach(b => {
      const [k, v] = b.dataset.opt.split(':'), c = b.querySelector('canvas'), view = c.dataset.view;
      const lk = Object.assign({}, look, { [k]: v });
      const fr = ME.oneFrame(lk, view === 'towel' ? 'wet_shiver_0' : 'idle_0', false); if (!fr) return;
      const ctx = c.getContext('2d'); ctx.imageSmoothingEnabled = false; ctx.clearRect(0, 0, c.width, c.height);
      const crop = { head: [5, 4, 14, 14, 4], full: [0, 0, 24, 24, 2], towel: [0, 0, 24, 24, 2], body: [4, 6, 16, 16, 3], legs: [4, 8, 16, 16, 3], feet: [4, 12, 16, 12, 3] }[view] || [0, 0, 24, 24, 2];
      const [sx, sy, sw, sh, z] = crop;
      ctx.drawImage(fr, sx, sy, sw, sh, Math.round((c.width - sw * z) / 2), Math.round((c.height - sh * z) / 2), sw * z, sh * z);
    });
  }
  sparkName(col) { const i = uk.SPARKS.indexOf(ME.hex(col)); return i >= 0 ? uk.SPARK_NAMES[i] : 'Custom'; }
  renderCreator() {
    const { look, o } = this.cr;
    const tabs = [['body', 'Body'], ['face', 'Face'], ['hair', 'Hair'], ['top', 'Top'], ['bottom', 'Bottom'], ['shoes', 'Shoes'], ['hat', 'Hat'], ['extras', 'Extras']];
    const sp = ME.hex(look.spark);
    const h = `<div class="obj creator"><div class="crhead"><button class="backbtn" id="crBack">&#9664;</button><div class="crtitle">${esc(W.makeYou)}</div></div>
      <div class="scroll">
        ${o.first ? '<div class="crfirst">' + esc(W.firstHome) + '</div>' : ''}
        <div class="crstage"><canvas id="crCanvas"></canvas><span class="spkchip" id="crSpk">${uk.icon('spark', 1)}Spark: ${esc(this.sparkName(look.spark))}</span>
          <button class="arrow left" id="crL" aria-label="Turn left">&#9664;</button><button class="arrow right" id="crR" aria-label="Turn right">&#9654;</button></div>
        <label class="crname"><span class="crnl">Name</span><input id="crName" maxlength="14" autocomplete="off" spellcheck="false" value="${esc(look.name === 'You' ? '' : look.name)}" placeholder="You"></label>
        <div class="crtabs">${tabs.map(([k, n]) => `<button class="crtab ${k === this.cr.tab ? 'on' : ''}" data-ct="${k}">${n}</button>`).join('')}</div>
        <div class="crbox" id="crBox">${this.crBoxHtml()}</div>
        <div class="crl">${uk.icon('spark', 1)}Spark color <span class="sub">${esc(W.sparkSub)}</span></div>
        <div class="swatches spks" id="crSpark">${uk.SPARKS.map((c, i) => `<button class="sw spk ${c === sp ? 'on' : ''}" data-sw="${c}" style="--c:${c}" aria-label="${uk.SPARK_NAMES[i]}"></button>`).join('')}</div>
        <div class="crbtns"><button class="btn orange" id="crRand">${uk.icon('dice', 1)}Random</button>${/*[full*/ `<button class="btn purple" id="crMod">Nudity: ${nudity() ? 'on' : 'off'}</button>` || /*full]*/ ''}<button class="btn green" id="crDone">Done!</button></div>
      </div></div>`;
    this.putObj(h);
    this.wireCreator();
    this.drawTiles();
    this.startPreview();
  }
  wireCreator() {
    const c = this.cr;
    const changed = (hop = true) => { if (hop) { c.hop = 0.001; uk.sfx('pop', { rate: 0.9 + Math.random() * 0.3, vol: .7 }); } this.drawPreview(); };
    const wireBox = () => {
      const box = $('crBox');
      box.querySelectorAll('[data-opt]').forEach(b => b.onclick = () => {
        const [k, v] = b.dataset.opt.split(':'); c.look[k] = v;
        box.querySelectorAll(`[data-opt^="${k}:"]`).forEach(x => x.classList.toggle('on', x === b)); uk.bump(b);
        const sec = this.crSections(c.tab).find(q => q.k === k), lab = $('cv_' + k); if (lab && sec) lab.textContent = this.optName(sec, v);
        if (k === 'hat' || k === 'body') this.drawTiles();
        changed();
      });
      box.querySelectorAll('.crsw').forEach(sw => uk.pickIn(sw, 'data-sw', col => { c.look[sw.id.slice(3)] = ME.rgb(col); this.drawTiles(); changed(); }));
    };
    wireBox();
    document.querySelectorAll('[data-ct]').forEach(b => b.onclick = () => {
      c.tab = b.dataset.ct; document.querySelectorAll('[data-ct]').forEach(x => x.classList.toggle('on', x === b));
      const box = $('crBox'); box.innerHTML = this.crBoxHtml(); wireBox(); this.drawTiles(); uk.enter(box, 'pop'); uk.sfx('flip', { vol: .5 });
    });
    uk.pickIn($('crSpark'), 'data-sw', col => {
      c.look.spark = ME.rgb(col); $('crSpk').innerHTML = uk.icon('spark', 1) + 'Spark: ' + esc(this.sparkName(c.look.spark));
      const r = $('crCanvas').getBoundingClientRect(), a = this.app.getBoundingClientRect();
      uk.confetti(this.fx, { n: 16, color: col, at: [r.left - a.left + r.width / 2, r.top - a.top + r.height * 0.6] }); changed();
    });
    $('crName').addEventListener('input', e => { c.look.name = e.target.value.trim().slice(0, 14) || 'You'; });
    $('crName').addEventListener('pointerdown', e => e.stopPropagation());
    $('crL').onclick = () => { c.facing = (c.facing + 3) % 4; changed(false); };
    $('crR').onclick = () => { c.facing = (c.facing + 1) % 4; changed(false); };
    $('crRand').onclick = () => { c.look = ME.randomLook({ name: c.look.name, spark: c.look.spark }); $('crBox').innerHTML = this.crBoxHtml(); wireBox(); this.drawTiles(); uk.shake($('crCanvas'), 3, 260); changed(); };
    /*[full*/ $('crMod').onclick = () => { S.settings.nudity = !nudity(); $('crMod').textContent = 'Nudity: ' + (nudity() ? 'on' : 'off'); G.save(); }; /*full]*/
    $('crDone').onclick = () => this.creatorDone(true);
    $('crBack').onclick = () => this.creatorDone(false);
  }
  creatorDone(save) {
    const { o, look } = this.cr;
    if (save) {
      this.setMyLook(look);
      uk.sfx('level', { vol: .6 }); uk.buzz([15, 30, 15]);
      const r = $('crCanvas').getBoundingClientRect(), a = this.app.getBoundingClientRect();
      uk.confetti(this.fx, { n: 40, color: ME.hex(look.spark), at: [r.left - a.left + r.width / 2, r.top - a.top + r.height * 0.5] });
    }
    this.stopPreview();
    if (o.first) { if (save) this.enterHome({ spark: true }); else this.setScreen('map'); return; }
    if (o.from === 'home') { this.enterHome({ at: 'mirror' }); if (save) setTimeout(() => this.house.me && this.house.say(this.house.me, say('lookingGood'), 2.4), 300); return; }
    this.enterKind = 'left'; this.tab('me');
  }
  startPreview() {
    this.stopPreview();
    this.cr.t0 = performance.now();
    this.cr.tw = [];
    this.drawPreview();
    this.prevTimer = setInterval(() => this.drawPreview(), 100);
  }
  stopPreview() { if (this.prevTimer) { clearInterval(this.prevTimer); this.prevTimer = null; } }
  // the big preview: you on the front step, a glow and twinkles in your spark colour
  drawPreview() {
    const c = $('crCanvas'); if (!c || !this.cr) return;
    const cw = c.parentElement.clientWidth || 360, Z = 4, W = Math.max(60, Math.floor(cw / Z)), H = 54;
    if (c.width !== W) { c.width = W; c.height = H; c.style.width = W * Z + 'px'; c.style.height = H * Z + 'px'; }
    const ctx = c.getContext('2d'); ctx.imageSmoothingEnabled = false;
    const R = (x, y, w, h, col) => { ctx.fillStyle = col; ctx.fillRect(x, y, w, h); };
    const t = (performance.now() - this.cr.t0) / 1000, mx = Math.floor(W / 2);
    // inside (shag carpet), the front wall with the doorway, the yard, the step and the path
    R(0, 0, W, 24, '#c48a46');
    let sd = 11; const rnd = () => ((sd = (sd * 1103515245 + 12345) >>> 0) / 4294967296);
    for (let i = 0; i < W * 2; i++) R(Math.floor(rnd() * W), Math.floor(rnd() * 24), 1, 1, rnd() < .5 ? '#a86f34' : '#dba560');
    R(0, 24, W, 5, '#2b2340'); R(0, 25, W, 3, '#c99a62'); R(0, 25, W, 1, '#e2b67c');
    R(mx - 9, 24, 18, 5, '#c48a46'); R(mx - 10, 23, 2, 7, '#2b2340'); R(mx + 8, 23, 2, 7, '#2b2340');
    R(0, 29, W, H - 29, '#7cc35e'); for (let i = 0; i < W * 1.2; i++) R(Math.floor(rnd() * W), 30 + Math.floor(rnd() * (H - 31)), 1, 2, '#6aae50');
    R(mx - 7, 40, 14, H - 40, '#d8d0bc'); R(mx - 7, 40, 1, H - 40, '#c4bba4');
    R(mx - 11, 33, 22, 7, '#2b2340'); R(mx - 10, 33, 20, 5, '#b9b7c0'); R(mx - 10, 33, 20, 1, '#dcdae2');
    const col = this.cr.look.spark;
    ctx.globalAlpha = 0.35 + 0.1 * Math.sin(t * 3); ctx.fillStyle = ME.hex(col);
    ctx.beginPath(); ctx.ellipse(mx, 36, 12, 3.5, 0, 0, 7); ctx.fill(); ctx.globalAlpha = 1;
    // twinkles
    const tw = this.cr.tw;
    while (tw.length < 3) tw.push({ x: 6 + Math.random() * (W - 12), y: 4 + Math.random() * 40, t0: t + Math.random() * 1.2 });
    for (const w of tw) { const tt = t - w.t0; if (tt >= 0 && tt < ME.sparkLen('twinkle')) ME.drawSpark(ctx, col, ME.sparkFrame('twinkle', tt), w.x, w.y); }
    this.cr.tw = tw.filter(w => t - w.t0 < ME.sparkLen('twinkle'));
    // you
    const look = this.cr.look, f = this.cr.facing;
    let fname = ['idle_0', 'walk_right_0', 'walk_up_0', 'walk_right_0'][f], flip = f === 3;
    if (f === 0) fname = (t % 3.6) > 3.45 ? 'blink_0' : (Math.floor(t * 2) % 2 ? 'idle_1' : 'idle_0');
    if (this.cr.hop) { const ht = t - (this.cr.hopAt || (this.cr.hopAt = t)); if (ht < 0.25) fname = ht < 0.12 ? 'land_0' : 'land_1'; else { this.cr.hop = 0; this.cr.hopAt = 0; } }
    const fr = ME.oneFrame(look, fname, false);
    ME.drawMeFrame(ctx, fr, 0, flip, mx, 36);
  }

  // bought: SOLD slams down on the house
  doBuy(id) {
    const l = G.lot(id);
    if (!G.buy(id)) { uk.sfx('nope'); return; }
    uk.sfx('sold'); uk.buzz([30, 40, 60]);
    const box = $('houseTop');
    const s = uk.stamp(box, 'SOLD');
    setTimeout(() => { s.style.transition = 'opacity .4s'; s.style.opacity = '0'; setTimeout(() => s.remove(), 450); }, uk.still() ? 1200 : 1800);
    uk.confetti(this.fx, { n: 26, at: [this.app.clientWidth / 2, box.getBoundingClientRect().bottom - this.app.getBoundingClientRect().top - 40], colors: ['#d8332c', '#f5c542', '#ffffff', '#4fb35a'] });
    this.toast(W.bought(l.address), 'good', 'env');
    this.dealNext = true; this.renderHousePanel();
  }
  // kept for anything that still wants the old confirm box
  buy(id) {
    const l = G.lot(id), price = G.priceOf(id), ts = G.tenantsIn(id);
    this.modal(`<h2>Buy ${esc(l.address)}?</h2><div>${money(price)}${ts.length ? '. ' + ts.map(t => G.cast(t).name).join(' and ') + ' come' + (ts.length > 1 ? '' : 's') + ' with the house.' : '. It\'s empty.'}</div>
      <div class="btns"><button class="btn gray" id="mNo">Not yet</button><button class="btn green" id="mYes">Buy it</button></div>`);
    $('mNo').onclick = () => this.closeModal();
    $('mYes').onclick = () => { this.closeModal(); this.doBuy(id); };
  }
  startChat(t) {
    const r = G.doChat(t);
    if (!r.ok) { uk.sfx('nope'); return this.toast(r.why, 'bad'); }
    if (!r.chat) return this.toast(G.cast(t).name + ' nods at you.');
    this.chat = { t, c: r.chat, done: false, said: [] };
    const p = this.house.people.find(q => q.id === t);
    if (p) for (const s of r.chat.say) this.house.say(p, s);
    this.renderHousePanel();
    $('housePanel').scrollTop = 0;
    const card = $('housePanel').querySelector('.chatcard'); uk.enter(card, 'pop');
    uk.sfx('text', { vol: .6 });
  }
  chatHtml() {
    const { t, c, done, said } = this.chat;
    let h = `<div class="card warm chatcard"><div class="row"><span class="name">${esc(G.cast(t).name)}</span>${this.heartsHtml(t)}</div><div class="chat">`;
    for (const s of c.say) h += `<div class="bub">${esc(s)}</div>`;
    said.forEach((s, i) => { h += `<div class="bub ${s.me ? 'me' : ''} ${i >= (this.chat.seen || 0) ? 'in' : ''}" style="animation-delay:${(i - (this.chat.seen || 0)) * 0.35}s">${esc(s.t)}</div>`; });
    h += '</div>';
    if (!done) { h += `<div class="replies"><span class="label">You say...</span>` + c.replies.map((r, i) => `<button class="reply" data-reply="${i}"><span class="n">${i + 1}</span>${btnLabel(r.label)}</button>`).join('') + '</div>'; }
    else { const ch = this.chat; if (ch.more == null) { ch.more = G.moreThings(t); if (ch.more) ch.bye = G.goodbyeLabel(t) || 'Bye'; }
      h += `<button class="btn small gray" id="chatDone" style="margin-top:4px">${esc(ch.bye || 'Done')}</button>`; }
    this.chat.seen = said.length;
    return h + '</div>';
  }
  chatReply(i) {
    const { t, c } = this.chat; const r = c.replies[i];
    G.chatGain(t, (r.pts || 0) + (r.pts > 0 ? G.PERK.on(S.tenants[t].house, 'knob') : 0));      // (a really good doorknob, Basil)
    for (const f of r.flags || []) G.setFlag(f);
    G.passTime(8);
    this.chat.said.push({ me: true, t: r.label });
    for (const s of r.then) this.chat.said.push({ t: s });
    this.chat.done = true;
    if (r.pts > 0) this.setMood(t, 'happy'); else if (r.pts < 0) { this.setMood(t, 'grumpy', 15); uk.sfx('wah', { vol: .7 }); }
    const p = this.house.people.find(q => q.id === t);
    if (p) { p.bubbles = []; p.bubble = null; for (const s of r.then) this.house.say(p, s); if (r.pts) this.house.floaters.push({ x: p.x, y: p.y - 28, good: true, life: 1.6 }); }
    G.save();
    this.renderHousePanel();
  }
  // leaving a chat. With Alexis there's always one more thing (1 to 3 times), the button says goodbye his way, and leaving always
  // works in the end: no energy, no hearts, no time
  chatBye(t) {
    const ch = this.chat; if (!ch) return;
    const d = $('chatDone'); if (!d) return;
    d.onclick = () => {
      if (this.chat !== ch) return;
      const more = ch.more > 0 ? G.oneMoreThing(t) : null;
      if (!more) { this.chat = null; if (ch.more != null && G.chattyOf(t)) G.followUp(t); return this.renderHousePanel(); }
      ch.more--; ch.said.push({ me: true, t: ch.bye });
      for (const s of more) ch.said.push({ t: s });
      const p = this.house.people.find(q => q.id === t);
      if (p) { p.bubbles = []; p.bubble = null; for (const s of more) this.house.say(p, s); }
      ch.bye = ch.more > 0 ? (G.goodbyeLabel(t, ch.bye) || ch.bye) : (G.goodbyeLabel(t, ch.bye) || 'Bye');
      uk.sfx('text', { vol: .4 });
      this.renderHousePanel();
    };
  }

  // ---------------------------------------------------------- real estate: a clipboard of listings
  thumb(id, w = 54, h = 44) {
    const c = document.createElement('canvas'); c.width = w; c.height = h;
    const ctx = c.getContext('2d'); ctx.imageSmoothingEnabled = false;
    ctx.fillStyle = '#8cc46a'; ctx.fillRect(0, 0, w, h);
    const hs = LK.houseArtNow(id) || (D.map.houses && D.map.houses.houses[id]);       // Fix It Up: the look it has now
    if (hs && D.map.housesImg) { const s = Math.min((w - 4) / hs.w, (h - 4) / hs.h); ctx.drawImage(hs.img || D.map.housesImg, hs.sx, hs.sy, hs.w, hs.h, Math.round((w - hs.w * s) / 2), Math.round(h - hs.h * s - 2), Math.round(hs.w * s), Math.round(hs.h * s)); }
    else { const l = G.lot(id); const s = Math.min((w - 4) / l.w, (h - 4) / l.h, 1.4); ctx.drawImage(D.map.img, l.x, l.y, l.w, l.h, Math.round((w - l.w * s) / 2), Math.round((h - l.h * s) / 2), Math.round(l.w * s), Math.round(l.h * s)); }
    return c;
  }
  renderEstate() {
    const mine = S.owned.slice();
    const sale = Object.keys(S.sale).filter(id => !G.owned(id)).sort((a, b) => (S.today[b] != null) - (S.today[a] != null) || G.priceOf(a) - G.priceOf(b));
    const list = this.estateTab === 'mine' ? mine : sale;
    let rows = '';
    for (const id of list) {
      const l = G.lot(id), gr = FX.on && G.owned(id) && FX.rec(id) ? FX.avgGrade(id) : G.grade(G.condition(id)), ts = G.tenantsIn(id);
      const rent = G.rentReadyAt(id), probs = G.problemsAt(id).length;
      const icons = (rent ? uk.icon('env', 1) : '') + (probs ? `<span style="color:#e0453f">! ${probs}</span>` : '');
      rows += `<div class="lrow ${this.estateSel === id ? 'sel' : ''}" data-lot="${id}"><span data-thumb="${id}"></span>
        <div class="grow"><div class="name">${esc(l.address)} ${S.today[id] != null ? '<span class="circled">today only</span>' : ''}</div>
        <div class="sub">${l.beds} bed · ${l.baths} bath · <span class="grade g${String(gr).replace('+', 'p')}" style="font-size:var(--f1);line-height:16px;min-width:20px">${gr}</span> · ${ts.length ? ts.map(t => G.cast(t).name).join(' & ') : 'empty'}</div>
        <div>${this.estateTab === 'mine' ? `<span class="price">${money(G.rentFor(id))}/wk</span> ${icons}` : `<span class="price">${money(G.priceOf(id))}</span>`}</div></div>
        ${this.estateSel === id ? '<button class="btn small navy" data-open="' + id + '">Open ' + (this.estateTab !== 'mine' && !(S.seen || {})['tour_' + id + '_' + S.day] ? '<span class="cost">1</span>' + uk.icon('bolt', 1) : '&#9654;') + '</button>' : ''}</div>`;
    }
    if (!list.length) rows += '<div class="sub hand" style="padding:8px">' + esc(this.estateTab === 'mine' ? W.ownNothing : 'Nothing for sale today. The bank\'s on a coffee break.') + '</div>';
    const sc = this.putObj(`<div class="obj clipb"><div class="sheet"><div class="ptabs"><button class="${this.estateTab === 'mine' ? 'on' : ''}" data-et="mine">Mine (${mine.length})</button><button class="${this.estateTab === 'sale' ? 'on' : ''}" data-et="sale">For sale (${sale.length})</button></div>
      <div class="scroll">${rows}</div></div></div>`);
    const el = $('listPanel');
    el.querySelectorAll('[data-thumb]').forEach(s => s.replaceWith(this.thumb(s.dataset.thumb)));
    el.querySelectorAll('[data-et]').forEach(b => b.onclick = () => { if (this.estateTab === b.dataset.et) return; this.estateTab = b.dataset.et; this.estateSel = null; this.enterKind = 'scroll-' + (b.dataset.et === 'sale' ? 'right' : 'left'); this.renderEstate(); });
    el.querySelectorAll('[data-lot]').forEach(r => r.onclick = e => {
      if (e.target.dataset.open) return;
      const id = r.dataset.lot;
      if (this.estateSel === id) { this.openHouse(id); return; }
      this.estateSel = id; this.map.focus(id, 3); this.renderEstate();
      const row = $('listPanel').querySelector(`[data-lot="${id}"] [data-open]`); uk.enter(row, 'pop');
    });
    el.querySelectorAll('[data-open]').forEach(b => b.onclick = () => this.openHouse(b.dataset.open));
    return sc;
  }

  // ---------------------------------------------------------- messages: a phone
  clock() { const h = G.hour(), hh = Math.floor(h), mm = Math.floor((h % 1) * 60); return `${((hh + 11) % 12) + 1}:${String(mm).padStart(2, '0')}${hh < 12 ? 'am' : 'pm'}`; }
  phoneBar() {
    const bars = Math.max(0, Math.min(5, Math.ceil(S.energy / S.maxEnergy * 5)));
    return `<div class="bar"><span>${this.clock()}</span><span>SlumNet</span><span class="batt">${[0, 1, 2, 3, 4].map(i => `<i class="${i < bars ? '' : 'off'}"></i>`).join('')}</span></div>`;
  }
  renderMessages() {
    let rows = '';
    if (!S.msgs.order.length) rows += '<div class="sub" style="padding:8px">' + esc(W.noTexts) + '</div>';
    for (const who of S.msgs.order) {
      const th = S.msgs.threads[who]; const last = th.filter(m => m.s !== 'sys').slice(-1)[0];
      const pend = G.pendingList(who).length;
      rows += `<div class="trow" data-who="${who}"><span data-portrait="${who}"></span><div class="grow">
        <div class="row"><span class="name grow">${esc(G.senderName(who))}</span>${pend ? `<span class="tag" style="border-color:#e0453f;color:#e0453f;background:#fff0ee">Reply${pend > 1 ? ' ×' + pend : ''}</span>` : ''}</div>
        <div class="sub" style="white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${last ? (last.s === 'me' ? 'You: ' : '') + esc(last.t) : ''}</div></div>
        ${S.msgs.unread[who] ? '<span class="unread"></span>' : ''}</div>`;
    }
    this.putObj(`<div class="obj phone">${this.phoneBar()}<div class="scroll"><div class="obj-title" style="margin:0 2px 4px">Messages</div>${rows}</div></div>`);
    const el = $('listPanel');
    this.faces(el, 48, 44);
    el.querySelectorAll('[data-who]').forEach(r => r.onclick = () => this.openThread(r.dataset.who));
  }
  openThread(who) {
    const fromList = this.screen === 'messages';
    this.thread = who; S.msgs.unread[who] = 0;
    if (fromList) this.enterKind = 'scroll-right'; else if (this.screen !== 'thread') this.enterKind = 'up';
    this.setScreen('thread'); this.renderThread(); if ($('notifs').children.length) this.placeNotifs(); G.save(); this.renderTop();
  }
  // where a text's sender lives, if it's a place you can walk into: a house of yours, or Grandma's (you live there too)
  threadHouse(who) {
    if (who === 'grandma') return S.me && S.me.made ? (homeId() === 'basement' ? 'basement' : 'grandma') : null;
    if (G.FACES[who]) return G.MONEY.at(who);      // where they are today (Fern)
    const h = (S.tenants[who] || {}).house;
    return h && G.owned(h) ? h : null;
  }
  renderThread(reveal) {
    const who = this.thread;
    const th = S.msgs.threads[who] || [];
    const e = G.pendingEvent(who);
    let h = `<div class="obj phone">${this.phoneBar()}<div class="head"><button class="backbtn" id="thBack">&#9664;</button><span data-portrait="${who}"></span><span class="title grow">${esc(G.senderName(who))}</span>${this.threadHouse(who) ? '<button class="btn white small" id="thHouse">Go to house</button>' : ''}</div><div class="scroll"><div class="chat">`;
    const shown = reveal != null ? th.slice(0, reveal) : th;
    shown.forEach((m, i) => {
      const narr = m.s === 'them' && /^\(.*\)$/.test(m.t.trim());
      const fresh = reveal != null && i === shown.length - 1;
      h += `<div class="bub ${m.s === 'me' ? 'me' : m.s === 'sys' || narr ? 'sys' : ''} ${fresh ? 'in' : ''}">${esc(m.t)}</div>`;
    });
    if (reveal != null && reveal < th.length) h += '<div class="typing-b"><i></i><i></i><i></i></div>';
    h += '</div>';
    if (e && reveal == null) {
      const waiting = G.pendingList(who).length;
      const about = waiting > 1 ? SPK.fill((e.bubbles || [])[0] || '', SPK.textDay(e)) : '';
      h += `<div class="replies"><span class="label">${waiting > 1 ? `Answering 1 of ${waiting}: “${esc(about.length > 46 ? about.slice(0, 44) + '…' : about)}”` : 'You say...'}</span>`;
      e.replies.forEach((r, i) => {
        const fx = r.effects || {}; const bits = [];
        if (fx.cash) bits.push((fx.cash > 0 ? '+' : '−') + money(Math.abs(fx.cash)));
        else if (r.shows) bits.push('−' + money(r.shows));      // (only the price on the button: a letter's own on() takes the money)
        if (fx.energy) bits.push((fx.energy > 0 ? '+' : '−') + Math.abs(fx.energy) + '⚡');
        const poor = fx.cash < 0 && S.cash < -fx.cash;
        h += `<button class="reply" data-r="${i}" ${poor ? 'disabled' : ''}><span class="n">${i + 1}</span>${btnLabel(SPK.fill(r.label, SPK.textDay(e)))}${bits.length ? ' <span class="muted" style="font-size:var(--f1)">' + bits.join(' ') + '</span>' : ''}</button>`;
      });
      h += '</div>';
    }
    h += '</div></div>';
    const sc = this.putObj(h);
    const el = $('listPanel');
    this.faces(el, 40, 36);
    if ($('thHouse')) $('thHouse').onclick = () => { const h = this.threadHouse(who); if (h === 'basement') this.goHome(); else if (h === 'grandma') this.visitGrandma(); else if (h) this.openHouse(h); };
    $('thBack').onclick = () => { this.enterKind = 'scroll-left'; this.setScreen('messages'); this.renderMessages(); };
    el.querySelectorAll('[data-r]').forEach(b => b.onclick = () => {
      const before = th.length;
      const res = G.reply(who, +b.dataset.r);
      if (!res) return;
      // reveal the answer bubble by bubble, with typing dots in between
      let n = before + 1;
      const step = () => {
        if (this.screen !== 'thread' || this.thread !== who) return;
        this.renderThread(n < th.length ? n : null);
        const s = $('listPanel').querySelector('.scroll'); if (s) s.scrollTop = s.scrollHeight;
        if (n > before + 1 || n < th.length) uk.sfx(n === before + 1 ? 'pop' : 'text', { vol: .45, rate: 1 + (n % 3) * .05 });
        if (n < th.length) { n++; setTimeout(step, 750); } else this.renderThread();
      };
      step();
      for (const f of res.fx) if (f.pts) { this.setMood(f.t, f.pts > 0 ? 'happy' : 'grumpy', 20); this.likeToast(f.t, f.pts); if (f.pts < 0) uk.sfx('wah', { vol: .7 }); }
    });
    if (sc) sc.scrollTop = sc.scrollHeight;
  }
  // a text arrives: a phone banner with typing dots, then the words, with a little shake (Grandma peeks in instead)
  // one thing at a time (Basil): one banner for however many came (the phone's number shows the rest), and it waits for scenes, windows and toasts
  showTexts(list) { this.banQ = (this.banQ || []).concat(list); if (!this._banT) this.banNext(); }
  bannerUp() { return !!($('notifs').children.length || $('peek').classList.contains('on')); }
  stageFree() {
    if (this.quiet || this.sleeping || this.inShift || this._scene || $('toasts').children.length || document.querySelector('.opintro, .slotov, .lvl, #fixroot, #hoodPick')) return false;
    return $('overlay').classList.contains('hidden');
  }
  banNext() {
    this._banT = null; if (!(this.banQ || []).length) { this._banW = 0; return; }
    const again = ms => { this._banT = setTimeout(() => this.banNext(), ms); }, bubs = this.screen === 'map' && this.map && this.map.bubs && this.map.bubs.length;
    if (this.bannerUp() || !this.stageFree()) return again(300);
    if (bubs && (this._banW = (this._banW || 0) + 1) < 27) return again(300);      // somebody on the street finishes first (8 seconds at most)
    if (bubs) this.map.bubs = [];
    this._banW = 0; const L = this.banQ.splice(0).filter(e => S.msgs.unread[e.from]);
    if (!L.length) return;
    this.textIn(L.find(e => e.opens || D.game.event_problems[e.id]) || L.find(e => (e.replies || []).length) || L[0]);      // what's broken first
    again(4800);
  }
  textIn(e) {
    if (e.from === 'grandma') return this.peek('grandma', 'Grandma texted!');
    const box = $('notifs');
    box.innerHTML = ''; this.placeNotifs();
    const n = document.createElement('div'); n.className = 'notif';
    n.innerHTML = `<span data-portrait="${e.from}"></span><div class="t"><div class="nm">${esc(G.senderName(e.from))}</div><div class="msg"><span class="tdots"><i></i><i></i><i></i></span></div></div>`;
    box.appendChild(n); this.faces(n, 40, 34);
    n.onclick = () => { n.remove(); this.openThread(e.from); };
    uk.sfx('tick', { vol: .5 });
    setTimeout(() => {
      const first = (e.bubbles || [])[0] || 'New text';
      n.querySelector('.msg').textContent = first;
      uk.bump(n, 'shake'); uk.sfx('text'); uk.buzz([15, 40, 15]);
      if (this.screen === 'messages' || this.screen === 'thread') uk.bump($('listPanel').querySelector('.phone'), 'shake');
    }, uk.still() ? 10 : 750);
    setTimeout(() => { n.classList.add('out'); setTimeout(() => n.remove(), 230); }, 4200);
  }
  // on the map: under the To do button and beside the phone, so it covers neither. In the phone or a menu with a back arrow: under the arrow
  placeNotifs() {
    const box = $('notifs'), app = this.app.getBoundingClientRect(), on = ['map', 'house'].includes(this.screen), hud = on && (this.screen === 'map' ? [...$('mapHud').children] : [$('houseBack')]).filter(b => b && b.offsetHeight), ph = $('phoneBtn').getBoundingClientRect();
    if (!on) { const b = [...document.querySelectorAll('#listPanel .backbtn')].filter(q => q.offsetHeight)[0]; box.style.right = ''; let y = 42; if (b) { let e = b.closest('.head, .crhead, .hp-head') || b; y = e.offsetHeight; for (let q = 0; e && e !== this.app; e = e.offsetParent, q = 1) y += e.offsetTop + (q ? e.clientTop : 0); } box.style.top = y + 6 + 'px'; return; }      // (added up, not measured: the page may still be sliding in)
    const top = hud && hud.length ? Math.max(...hud.map(b => b.getBoundingClientRect().bottom)) - app.top + 8 : 48;
    box.style.top = Math.round(top) + 'px'; box.style.right = ph.width && ph.bottom - app.top > top && !$('phoneBtn').classList.contains('tucked') ? Math.round(app.right - ph.left + 6) + 'px' : '';
  }
  peek(who, text) {
    const p = $('peek');
    p.innerHTML = `<span data-portrait="${who}"></span><div class="say${text.length > 30 ? ' long' : ''}">${esc(text)}</div>`;
    this.faces(p, 64, 64);
    p.onclick = () => { p.classList.remove('on'); this.openThread(who); };
    setTimeout(() => p.classList.add('on'), 30);
    uk.sfx('text', { rate: .9 }); uk.buzz([15, 40, 15]);
    clearTimeout(this.peekT); this.peekT = setTimeout(() => p.classList.remove('on'), 3400);
  }

  // ---------------------------------------------------------- me: the license, home, and one short list (Basil 12-24, Kelly's picture). Settings is a page of its own
  renderMe() {
    if (this.mePage === 'settings') return this.renderSettings();
    const look = this.myLook(), made = !!(S.me && S.me.made), bag = SO.bagList().reduce((a, i) => a + i.n, 0);
    const row = (id, t, n) => `<button class="cl-row" id="${id}"><span class="t">${esc(t)}${n ? ` <span class="sub">${esc(n)}</span>` : ''}</span><span class="go">&#9654;</span></button>`;
    this.putObj(`<div class="obj desk"><div class="scroll"><button class="idcard" id="bLevel"><span class="top">LANDLORD LICENSE</span><span class="body"><span class="photo">${look ? '<span data-portrait="you"></span>' : '<span class="who"></span>'}</span>
        <span class="grow">${made ? `<span class="name">${esc(look.name)}</span>` : ''}${this.levelCard(made)}</span></span><span class="barcode"></span></button>
      <button class="btn green wide gohome" id="bHome">${uk.icon('house', 1)}Go home</button>
      <div class="cl-paper mebtns">${row('bLook', 'Your look')}${row('bBag', 'Your bag', bag ? '(' + bag + ')' : '')}${row('bRap', 'Your Rap Sheet')}${row('bSettings', 'Settings')}</div></div></div>`);
    $('bLevel').onclick = () => this.openLevels();
    $('bHome').onclick = () => this.goHome();
    $('bLook').onclick = () => this.openCreator({ from: 'me' });
    $('bBag').onclick = () => this.openBag();
    $('bRap').onclick = () => this.showRapSheet();
    $('bSettings').onclick = () => { this.enterKind = 'right'; this.openSettings(); };
    this.faces($('listPanel'), 72, 66);
  }
  openSettings() { if (this.screen !== 'me') this.tab('me'); this.mePage = 'settings'; this.renderMe(); }
  renderSettings() {
    const notes = store.getNotes(), st = S.settings;
    const h = `<div class="pghead"><button class="btn small gray" id="bMeBack">&#9664; Back</button><h2 class="grow">Settings</h2></div>
      <div class="card">
        ${this.volRows()}
        ${uk.toggle('tBuzz', st.buzz !== false, 'Buzz', W.buzzSub)}
        ${uk.toggle('tMotion', !uk.prefs.motion, 'Reduce motion', W.motionSub)}
        ${/*[full*/ uk.toggle('tNudity', nudity(), 'Nudity: ' + (nudity() ? 'on' : 'off'), W.nuditySub) || /*full]*/ ''}
        ${uk.toggle('tCussing', cussing(), 'Cussing: ' + (cussing() ? 'on' : 'off'), W.cussingSub)}
        <div class="setrow" style="display:block"><div>Spark color</div><div class="sub">${esc(W.sparkSet)}</div><div class="swatches spks" id="swSpark">${uk.SPARKS.map((c, i) => `<button class="sw spk ${c === uk.prefs.spark ? 'on' : ''}" data-sw="${c}" style="--c:${c}" aria-label="${uk.SPARK_NAMES[i]}"></button>`).join('')}</div></div></div>
      <div class="card"><div class="row"><div class="grow"><div class="name">${esc(W.notesTitle)}</div><div class="sub">${esc(W.notesSub)}</div></div><button class="btn small plain" id="bNotes">${esc(W.notesButton)}</button></div>
      ${notes.slice(-3).reverse().map(n => `<div class="sub" style="margin-top:4px">Day ${n.day} · ${esc(n.screen)}: ${esc(n.text)}</div>`).join('')}</div>
      <div class="card"><div class="sub">${esc(store.status())}</div></div>
      <div class="card"><div class="sub">${esc(W.aboutLine)} Music and voices: real recorded instruments. Sound effects: real recordings. Who made them: Credits, below. Font: SlumPixel, drawn for this game.</div>
      <button class="btn small red" id="bReset" style="margin-top:6px">Start over</button></div>
      <div class="card">${CODES.html()/* (Fern) */}</div>`;
    this.putObj(`<div class="obj desk"><div class="scroll">${h}</div></div>`);
    const flip = (id, fn) => { const b = $(id); b.onclick = () => { const on = !b.classList.contains('on'); b.classList.toggle('on', on); b.setAttribute('aria-checked', on); fn(on); G.save(); }; };
    this.volWire(); CODES.wire();
    $('bMeBack').onclick = () => { this.mePage = null; this.enterKind = 'left'; this.renderMe(); };
    flip('tBuzz', on => { S.settings.buzz = on; this.applyPrefs(); uk.buzz(30); });
    flip('tMotion', on => { S.settings.motion = !on; this.applyPrefs(); });
    const named = (id, w, on) => { $(id).closest('.setrow').querySelector('.grow div').textContent = w + ': ' + (on ? 'on' : 'off'); };
    /*[full*/ flip('tNudity', on => { S.settings.nudity = on; named('tNudity', 'Nudity', on); }); /*full]*/
    flip('tCussing', on => { S.settings.cussing = on; named('tCussing', 'Cussing', on); sweep(); });
    uk.pickIn($('swSpark'), 'data-sw', c => {
      S.settings.spark = c; this.applyPrefs();
      if (S.me && S.me.look) { S.me.look.spark = ME.rgb(c); this._look = null; }
      G.save();
      const r = $('swSpark').getBoundingClientRect(), a = this.app.getBoundingClientRect();
      uk.confetti(this.fx, { n: 18, at: [r.left - a.left + r.width / 2, r.top - a.top] }); uk.sfx('pop');
    });
    $('bNotes').onclick = () => this.showNotes();
    $('bReset').onclick = () => {
      this.modal(`<h2>${esc(W.resetTitle)}</h2><div>${esc(W.resetSub)}</div><div class="btns"><button class="btn gray" id="mNo">Keep playing</button><button class="btn red" id="mYes">Start over</button></div>`);
      $('mNo').onclick = () => this.closeModal();
      $('mYes').onclick = async () => { $('mYes').disabled = true; await store.wipe(); location.reload(); };
    };
  }
  // ---------------------------------------------------------- the Rap Sheet: what the town thinks of you
  showRapSheet() {
    const r = R.rep(), sc = Math.round(r.score), pct = (sc + 100) / 2;
    const marks = R.topMarks();
    const log = r.log.slice(-8).reverse();
    this.modal(`<div class="rapsheet"><div class="raphead">MIDTOWN TENANTS' UNION · FILE ON YOU</div>
      <div class="row" style="gap:8px;align-items:center"><span data-portrait="you"></span><div class="grow"><div class="name" style="font-size:var(--f3)">${esc(R.title())}</div><div class="sub">Score ${sc > 0 ? '+' : ''}${sc} · from Slumlord (−100) to Saint (+100)</div></div></div>
      <div class="rapbar"><i style="left:${pct}%"></i></div><div class="row sub" style="justify-content:space-between"><span>Slumlord</span><span>Saint</span></div>
      <div class="sub">Day ${S.day} · ${S.owned.length} houses · ${Object.keys(S.tenants).filter(t => G.owned(S.tenants[t].house)).length} tenants · Tenants picked up: ${S.stats.picks || 0}</div><div class="sub">${esc(homeDef().lives || "Lives in Grandma's basement")}</div>
      <div class="name" style="margin-top:6px">Known for</div>
      <div class="tags">${marks.length ? marks.map(m => `<span class="tag ${m.good ? 'good' : 'bad'}">${esc(m.name)}${m.n > 1 ? ' ×' + m.n : ''}</span>`).join(' ') : '<span class="sub">' + esc(W.noMarks) + '</span>'}</div>
      <div class="name" style="margin-top:6px">Lately</div>
      ${log.length ? log.map(([d, t, n]) => `<div class="sub">Day ${d}: ${esc(t)} <b style="color:${n >= 0 ? '#2f7f3a' : '#c0362f'}">${n >= 0 ? '+' : ''}${n}</b></div>`).join('') : '<div class="sub">A clean sheet. For now.</div>'}
      <div class="sub" style="margin-top:6px">${sc <= -20 ? 'Fair-minded folk stay away. Tougher tenants show up, expect less, and complain less.' : sc >= 20 ? 'Steady, fussy tenants want in. They expect things fixed.' : W.deciding}</div>
      <button class="btn gray wide" id="mNo" style="margin-top:6px">Close</button></div>`);
    this.faces($('overlay'), 56, 48);
    $('mNo').onclick = () => this.closeModal();
  }
  // Hal's Diner: work a shift for tips
  dinerCard(l) {
    const d = S.diner || { shifts: 0, level: 1, best: 0 };
    const ok = !!this.diner, tired = S.energy < 3;
    this.modal(`<h2>${esc(l.name || "Hal's Diner")}</h2><div class="sub">Hal's short a person today. He says it's mostly carrying plates, and you'd have to watch the toast.</div>
      <div class="sub" style="margin-top:4px">Shifts worked: ${d.shifts} · Level ${d.level}${d.best ? ' · Best tips ' + money(d.best) : ''}</div><div class="sub">Get two stars or better and Hal moves you up a level. It's busier and faster, and the tips are bigger.</div>
      <div class="btns"><button class="btn gray" id="mNo">Not now</button><button class="btn gold" id="mYes" ${ok && !tired ? '' : 'disabled'}>${ok ? (tired ? 'Too tired (3⚡)' : 'Work a shift · 3⚡') : esc(W.dinerClosed)}</button></div>`);
    $('mNo').onclick = () => this.closeModal();
    $('mYes').onclick = () => this.workShift(l);
  }
  async workShift(l) {
    if (!this.diner || this.inShift || !G.spendEnergy(3)) return;
    this.closeModal();
    S.diner = S.diner || { shifts: 0, level: 1, best: 0 };
    this.inShift = true; this.quiet = true;
    $('notifs').innerHTML = ''; $('peek').classList.remove('on');
    let res = null;
    try {
      res = await this.diner.startShift({ root: $('app'), name: (S.me && S.me.look && S.me.look.name) || 'You', level: S.diner.level, neighbors: ['dot', 'gerald', 'roni', 'feather', 'grandma'].filter(n => !atWork(n) && !G.NOTICE.away(n)), retired: owns('diner'), sound: uk.sfx, buzz: uk.buzz, weekday: G.weekday(S.day),
        reduceMotion: uk.still(), test: this.test });
    } catch (e) { console.error('diner', e); }
    this.inShift = false; this.quiet = false;
    res = res || { stars: 0, tips: 0, served: 0, quit: true, quitAt: 'start' };
    // backed out at the start card: the energy comes back (walking out mid-shift doesn't)
    if (res.quitAt === 'start') { G.spendEnergy(-3); G.save(); this.refresh(); this.toast('Maybe another time. Hal shrugs.'); return; }
    const tips = Math.max(0, Math.round(res.tips || 0));
    S.diner.shifts++; S.diner.best = Math.max(S.diner.best || 0, tips);
    if ((res.stars || 0) >= 2 && !res.quit) { S.diner.level++; this.toast(`Hal says you're getting good: diner level ${S.diner.level}.`, 'good'); }
    if (tips) G.addCash(tips);
    for (const n of res.neighbors || []) if (S.tenants[n.id] && n.mood === 'happy') G.addPts(n.id, 4);
    G.did('worked_diner', { stars: res.stars || 0, tips, quit: !!res.quit }); LV.addXP(5 + 5 * (res.stars || 0), 'shifts'); G.passTime(120);
    G.save(); this.refresh();
    this.toast(res.quit ? `You walked out early. Kept ${money(tips)} in tips.` : `Shift done: ${'★'.repeat(res.stars || 0)}${'☆'.repeat(3 - (res.stars || 0))} · ${money(tips)} in tips`, tips ? 'good' : '', 'coin');
    const q = this.textQueue.splice(0); if (q.length) setTimeout(() => this.showTexts(q), 600);
  }
  // the neighbors through the wall: muffled lines along the bottom of the house view
  wallTalk(tk) {
    const host = $('houseTop'); if (!host) return 0;
    const box = document.createElement('div'); box.className = 'wallTalk';
    host.appendChild(box);
    // one line at a time, each up long enough to read; a tap on the strip skips to the next line
    let i = 0, timer = 0;
    const next = () => {
      clearTimeout(timer);
      if (i >= tk.lines.length || !box.isConnected) { box.classList.remove('on'); setTimeout(() => box.remove(), 400); return; }
      const [who, text] = tk.lines[i++];
      box.innerHTML = `<span class="wt-lab">through the wall</span> ${esc(text)}`; box.classList.add('on'); G.emit('say', { who, text, where: 'wall' });
      timer = setTimeout(next, (readSecs(text) + 0.5) * 1000);
    };
    box.addEventListener('pointerdown', e => { e.stopPropagation(); next(); });
    next();
    return tk.lines.reduce((a, [, text]) => a + readSecs(text) + 0.5, 0);
  }
  // level up: big bouncy words + confetti in the player's spark colour
  levelUp(n = 2, line = 'New things to buy and new crews') {
    const l = document.createElement('div'); l.className = 'lvl';
    l.innerHTML = `<div class="big">LEVEL ${n}!</div><div class="small">${esc(line)}</div>`;
    this.fx.appendChild(l);
    uk.sfx('level'); uk.buzz([20, 40, 20, 40, 60]);
    const w = this.app.clientWidth, h = this.app.clientHeight;
    uk.confetti(this.fx, { at: [w / 2, h * 0.34] });
    setTimeout(() => uk.confetti(this.fx, { n: 30, at: [w * 0.25, h * 0.4] }), 220);
    setTimeout(() => uk.confetti(this.fx, { n: 30, at: [w * 0.75, h * 0.4] }), 380);
    setTimeout(() => { l.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 300, fill: 'forwards' }); setTimeout(() => l.remove(), 320); }, 2400);
  }
  // where you are, for a note: the screen, whose house, which business, which menu is up
  noteWhere() {
    const sc = this.screen === 'me' ? this.lastScreen || this.screen : this.screen, lot = sc === 'house' && this.house && this.house.lotId, bz = sc === 'biz' && this.biz && (this.biz.id || this.biz);
    const home = sc === 'house' && this.atHome, l = lot && G.lot(lot), who = lot && !home ? Object.values(S.tenants || {}).filter(t => t && t.lot === lot).map(t => G.senderName(t.id)).filter(Boolean) : [];
    return { screen: this.screen, where: home ? 'home' : l ? l.address || lot : typeof bz === 'string' ? bz : sc === 'map' ? 'the map' : sc || '', lot: lot || '', who: who.slice(0, 3).join(', ') };
  }
  showNotes() {
    const at = this.noteWhere(), old = store.getNotes().slice(-6).reverse();
    this.modal(`<h2>${esc(W.notesTitle)}</h2><div class="sub">Day ${S.day}${at.where ? ' · ' + esc(at.where) : ''}</div><textarea id="noteText" aria-label="${esc(W.notesTitle)}" placeholder="${esc(W.notesHint)}"></textarea>
      <div class="btns"><button class="btn gray" id="mNo">${esc(W.notesClose)}</button><button class="btn green" id="mYes">${esc(W.notesSave)}</button></div>${old.length ? `<div class="notelist">${old.map(n => `<div><span class="sub">Day ${n.day}${n.where ? ' · ' + esc(n.where) : ''}</span><br>${esc(n.text)}</div>`).join('')}</div>` : ''}`);
    const o = $('overlay'), t = $('noteText'), shut = () => { o.classList.remove('notes'); this.closeModal(); }; o.classList.add('notes'); t.value = this._noteDraft || '';
    t.addEventListener('pointerdown', e => e.stopPropagation()); t.oninput = () => { this._noteDraft = t.value; };      // (closed by mistake: what you typed is still there next time)
    $('mNo').onclick = shut;
    $('mYes').onclick = () => {
      const text = t.value.trim(); if (!text) return shut();
      store.addNote({ text, day: S.day, energy: S.energy, cash: Math.round(S.cash), ...at });
      this._noteDraft = ''; shut(); this.toast(W.notesSaved, 'good'); if (this.screen === 'me') this.renderMe();
    };
  }
  modal(html) { const o = $('overlay'); o.className = ''; o.onpointerdown = null; o.innerHTML = `<div class="modal">${html}</div>`; o.classList.remove('hidden'); }
  closeModal() { $('overlay').classList.add('hidden'); }
  toast(text, kind, ico, ms) {      // (ms: how long it stays, for something somebody says)
    const t = document.createElement('div'); t.className = 'toast ' + (kind || '');
    t.innerHTML = (ico ? uk.icon(ico, 1) : '') + `<span>${esc(text)}</span>`;
    $('toasts').appendChild(t);
    while ($('toasts').children.length > 3) $('toasts').firstChild.remove();
    if (kind === 'bad' && !this.wahT) { uk.sfx('wah', { vol: .6 }); this.wahT = setTimeout(() => this.wahT = null, 1500); }
    setTimeout(() => { t.classList.add('out'); setTimeout(() => t.remove(), 220); }, ms || 2600);
  }

  // house view callbacks
  onPickup(p) { $('houseHint').classList.add('hidden'); }
  onReact(p, e, n) { if (n < 0) this.setMood(p.id, 'grumpy', 10); else if (n > 0) this.setMood(p.id, 'happy', 10); this.renderHousePanel(); }
  onTapTenant() {}
  onTapProblem(pr) { $('housePanel').scrollTop = $('housePanel').scrollHeight; this.toast(D.game.problems[pr.type].title + ': see the card below'); }
}
installLife(UI);
installFix(UI);                                    // Fix It Up: the card, the paper, the rounds, the house report (ui_fix.js)
installScreens(UI);
installShelter(UI);                                // the animal shelter, treats and your own pet (Olive's shelter.js)
