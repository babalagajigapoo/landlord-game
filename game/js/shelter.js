// The animal shelter, the pet and treat menu, and your pet's card. Olive, 2026-12-21.
// Installed onto the UI class, like ui_life.js:  import * as shelter from './shelter.js'; shelter.install(UI);
//   ui.openShelter()                 the shelter (the building on the map calls this)
//   ui.onTapPet(pet, {owner})        somebody tapped a cat or a dog in a house (owner: a tenant's id, or nothing for your own)
// Nothing is bought, saved or changed until "Take her home" (or "Buy") is tapped, and then all of it happens at once.
import * as G from './game.js';
import { S } from './game.js';
import * as uk from './uikit.js';
import * as F from './folk.js';
import * as K from './petkit.js';
import { ShopFloor } from './shopfloor.js';
import { parts, loadTown, hasTown, townFrame, drawTown } from './ui_life.js';

const $ = id => document.getElementById(id);
const esc = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const money = n => G.fmtMoney(n);
const HIM = { f: 'her', m: 'him' };
const ROOM = { w: 96, h: 54, x: 48, floor: 46 };   // Mabel's picture of the inside, and where the animal stands in it
const LOWELL = 69;   // where he stands in the room
const TYPE = 48;   // letters a second
const spoken = s => parts(s).filter(p => !p.n).map(p => p.t).join(' ');
// *what happens* is told, everything else is said
const lineHtml = s => parts(s).map(p => (p.n ? `<div class="narr">${esc(p.t)}</div>` : `<div>${esc(p.t.replace(/^['"](.*)['"]$/, '$1'))}</div>`)).join('');
// Mabel's treat and bag, as big as they come out sharp
const icon = (name, z) => { const c = K.shelterArt(name); if (!c) return null; c.style.width = c.width * z + 'px'; c.style.height = c.height * z + 'px'; return c; };
export const togetherText = pet => { const n = Math.max(0, S.day - (pet.day || S.day)); return n < 1 ? 'Together since today' : n === 1 ? 'Together since yesterday' : `Together ${n} days`; };


export function install(UI) {
  const P = UI.prototype;

  // ---------------------------------------------------------- the shelter
  P.openShelter = async function (o = {}) {
    if (this._shOpening) return; this._shOpening = true;
    try { await Promise.all([K.load(), loadTown()]); } finally { this._shOpening = false; }
    if (G.isNight()) { uk.sfx('nope'); return this.toast(K.keeper().name + ': ' + spoken(K.speak('closed')), '', 'moon'); }
    this.closePetMenu();
    const full = !K.roomForPet();
    this.sh = { step: full ? 'visit' : 'hello', full, kind: 'cat', size: 'mid', look: null, looks: {}, sex: Math.random() < .5 ? 'f' : 'm', name: '', cards: {}, decks: {}, saidFor: null, busy: false };
    uk.sfx('flip', { vol: .6 });
    const ov = $('overlay'); ov.className = 'shelter-on'; ov.onpointerdown = null;
    ov.innerHTML = `<div class="shel" id="shel"><div class="crhead"><button class="backbtn shback" id="shBack" aria-label="Back">&#9664;</button><div class="crtitle">${esc(K.placeName())}</div><div class="shcash" id="shCash"></div></div>
      <div class="shstage" id="shStage"><canvas id="shCanvas"></canvas></div><div class="shbody" id="shBody"></div><div class="shfloor" id="shFloor" aria-hidden="true"></div><div class="shfoot" id="shFoot"></div></div>`;
    $('shBack').onclick = () => this.shBack();
    uk.swipe($('shStage'), { onTap: () => this.shPoke() });
    this.sh.live = new K.LivePet(this.shLook());
    this.sh.floor = new ShopFloor($('shFloor'), K.myPets().map(p => p.look).concat(this.shLook()));
    this.shWatch(); this.shStep(this.sh.step, 'up');
    if (o.to === 'treats') { const t = $('shTreats'); if (t) t.scrollIntoView({ block: 'nearest' }); }
  };
  P.closeShelter = function (bye) {
    const sh = this.sh; if (!sh) return; this.sh = null;
    if (sh.timer) clearInterval(sh.timer); if (sh.unwatch) sh.unwatch();
    if ($('shel')) { const ov = $('overlay'); ov.innerHTML = ''; ov.className = 'hidden'; }
    if (bye) this.toast(bye);
    this.refresh(); if (this.screen === 'me') this.renderMe();
  };
  P.shBack = function () {
    const s = this.sh.step;
    if (s === 'name') return this.shStep('look', 'left');
    if (s === 'look') return this.shStep('hello', 'left');
    this.shLeave();
  };
  P.shLeave = function () { const s = this.sh.step; this.closeShelter(s === 'home' ? null : K.keeper().name + ': ' + spoken(K.speak('bye'))); };
  // the look being shown: each kind and size remembers the color you had
  P.shLook = function () { const sh = this.sh, key = sh.kind === 'cat' ? 'cat' : sh.size, all = K.looksOf(sh.kind, sh.size); if (!all.includes(sh.looks[key])) sh.looks[key] = all[0]; return (sh.look = sh.looks[key]); };
  P.shPet = function () { const sh = this.sh; return { kind: sh.kind, look: this.shLook(), sex: sh.sex, name: K.cleanName(sh.name) }; };
  // every animal is dealt one card, and keeps it as long as you're in here
  P.shCard = function () {
    const sh = this.sh, look = this.shLook(); if (sh.cards[look]) return sh.cards[look];
    let d = sh.decks[sh.kind]; if (!d || !d.length) { d = sh.decks[sh.kind] = K.words('cards.' + sh.kind).filter(x => !/\{\w+\}/.test(x)); for (let i = d.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [d[i], d[j]] = [d[j], d[i]]; } }
    return (sh.cards[look] = d.pop() || `[cards.${sh.kind}]`);
  };
  P.shSay = function (path, pet, o) {
    const s = K.speak(path, pet, o), b = $('shSay'), k = K.keeper(); this.sh.said = s; if (!b) return;
    b.innerHTML = lineHtml(s); uk.enter(b, 'pop'); if (spoken(s)) G.emit('say', { who: k.id, text: spoken(s), where: 'shop' });
    // the line types itself out. The letters still to come are there but can't be seen, so nothing moves while it does; a tap shows it all
    this.sh.type = null; b.onclick = () => { if (this.sh && this.sh.type) { this.sh.type.t0 = -1e9; this.shTalk(); } };
    if (!uk.still()) this.sh.type = { t0: performance.now(), bits: [...b.children].map(e => { const t = e.textContent, rest = document.createElement('span'); rest.className = 'shrest'; e.textContent = ''; const node = e.appendChild(document.createTextNode('')); e.appendChild(rest); return { t, node, rest, told: e.classList.contains('narr') }; }) };
    this.shTalk();
  };
  // Lowell's face by the bubble: his mouth goes while a line is typing, and he blinks now and then
  P.shTalk = function () {
    const sh = this.sh, T = sh.type; let saying = false;
    if (T) { let n = Math.floor((performance.now() - T.t0) / 1000 * TYPE); for (const q of T.bits) { const m = Math.max(0, Math.min(q.t.length, n)); if (m < q.t.length && n >= 0 && !q.told) saying = true; if (q.node.data.length !== m) { q.node.data = q.t.slice(0, m); q.rest.textContent = q.t.slice(m); } else if (!m && !q.rest.textContent) q.rest.textContent = q.t; n -= q.t.length; } if (n >= 0) sh.type = null; }
    sh.saying = saying;
    const id = K.keeper().id, c = $('shBody') && $('shBody').querySelector('.shtalk .face canvas'); if (!c || !hasTown(id)) return;
    const t = performance.now() / 1000, f = townFrame(id + (saying ? '_talk' : !uk.still() && t % 4.3 < .16 ? '_blink' : '_idle'), saying ? t : 0); if (!f || (c._f === f)) return; c._f = f;
    const x = c.getContext('2d'), z = Math.max(1, Math.floor(c.width / 12)); x.imageSmoothingEnabled = false; x.fillStyle = '#bfe0f2'; x.fillRect(0, 0, c.width, c.height); x.save(); x.scale(z, z); drawTown(x, f, 6, 18); x.restore();   // his head, big enough to see the mouth move: columns 6-17, rows 5-16
  };

  P.shStep = function (step, from) {
    const sh = this.sh; if (!sh) return; sh.step = step;
    const k = K.keeper(), fee = K.dial('pet_fee');
    $('shel').dataset.step = step;
    const talk = `<div class="shtalk"><span data-portrait="${esc(k.id)}"></span><div class="grow"><div class="shwho">${esc(k.name)}</div><div class="bub" id="shSay"></div></div></div>`;
    const kinds = `<div class="shseg" id="shKind">${[['cat', 'Cats'], ['dog', 'Dogs']].map(([v, n]) => `<button class="btn ${sh.kind === v ? 'gold' : ''}" data-kind="${v}" aria-pressed="${sh.kind === v}">${n}</button>`).join('')}</div>`;
    let body = '', foot = '';
    if (step === 'hello') {
      body = talk + `<div class="shbig"><button class="btn orange" data-go="cat"><span data-pic="cat_calico"></span>A cat</button><button class="btn blue" data-go="dog"><span data-pic="dog_mid_gold"></span>A dog</button></div>
        <div class="shfee">Taking one home costs ${money(fee)}, once.</div>` + this.shTreatRow();
      foot = `<button class="btn gray" id="shLeave">Leave</button>`;
    } else if (step === 'look' || step === 'visit') {
      body = talk + (step === 'visit' ? this.shTreatRow() + kinds : '') + `<div id="shPick"></div>`;
      foot = step === 'visit' ? `<button class="btn gray" id="shLeave">Leave</button>` : `<button class="btn gray" id="shLeave">Not today</button><button class="btn green" id="shNext">This one</button>`;
    } else if (step === 'name') {
      body = talk + `<div class="shform"><div class="shseg" id="shSex">${[['f', 'Girl'], ['m', 'Boy']].map(([v, n]) => `<button class="btn ${sh.sex === v ? 'gold' : ''}" data-sex="${v}" aria-pressed="${sh.sex === v}">${n}</button>`).join('')}</div>
        <div class="shname"><label class="crname"><span class="crnl">Name</span><input id="shName" autocomplete="off" autocorrect="off" spellcheck="false" enterkeyhint="done" value="${esc(sh.name)}"></label><button class="btn orange" id="shDice" aria-label="Pick a name for me">${uk.icon('dice', 1)}</button></div>
        <div class="shideas" id="shIdeas"></div></div><div class="shfee" id="shFee"></div>`;
      foot = `<button class="btn gray" id="shLeave">Not today</button><button class="btn green" id="shTake"></button>`;
    } else if (step === 'home') {
      body = `<div class="shhome"><div class="shnew">${esc(sh.pet.name)}</div><div class="sub">is coming home with you</div></div>` + talk + this.shTreatRow();
      foot = `<button class="btn green" id="shLeave">Done</button>`;
    }
    $('shBody').innerHTML = body; $('shFoot').innerHTML = foot; $('shBody').scrollTop = 0;
    $('shBack').style.visibility = step === 'home' ? 'hidden' : '';
    if (from) uk.enter($('shBody'), from);
    this.faces($('shBody'), 48, 44);
    $('shBody').querySelectorAll('[data-pic]').forEach(e => e.appendChild(K.petPicture(e.dataset.pic, 84, 44)));
    this.shCashNow(); this.shWireTreats();
    $('shLeave').onclick = () => (step === 'home' ? this.closeShelter() : this.shLeave());
    sh.live.show(step === 'home' ? sh.pet.look : this.shLook());
    if (step === 'hello') {
      this.shSay('hello');
      $('shBody').querySelectorAll('[data-go]').forEach(b => b.onclick = () => { sh.kind = b.dataset.go; this.shStep('look', 'right'); });
    }
    if (step === 'visit') { this.shSay('visit', K.myPets()[0]); this.shWireKinds(); }
    if (step === 'look' || step === 'visit') this.shPick();
    if (step === 'look') this.shSay('pick_' + sh.kind, this.shPet());
    if (step === 'look') $('shNext').onclick = () => this.shStep('name', 'right');
    if (step === 'name') this.shWireName();
    if (step === 'home') this.shSay('adopted', sh.pet);
    this.shFit();
  };
  P.shWireKinds = function () {
    $('shKind').querySelectorAll('[data-kind]').forEach(b => b.onclick = () => { this.sh.kind = b.dataset.kind; this.shOn($('shKind'), b); this.shPick(); this.sh.live.act('happy'); });
  };
  P.shOn = function (root, b) { root.querySelectorAll('.btn').forEach(x => { x.classList.toggle('gold', x === b); x.setAttribute('aria-pressed', x === b); }); uk.bump(b); };
  // size (dogs), the coats, and this animal's card
  P.shPick = function () {
    const sh = this.sh, look = this.shLook(), box = $('shPick'); if (!box) return;
    const coats = K.looksOf(sh.kind, sh.size);
    box.innerHTML = `${sh.kind === 'dog' ? `<div class="shseg three" id="shSize">${K.SIZES.map(([v, n]) => `<button class="btn ${sh.size === v ? 'gold' : ''}" data-size="${v}" aria-pressed="${sh.size === v}">${n}</button>`).join('')}</div>` : ''}
      <div class="shcoats" id="shCoats">${coats.map(l => `<button class="shcoat ${l === look ? 'on' : ''}" data-look="${l}" aria-pressed="${l === look}" data-press><span data-pic="${l}"></span><span class="shcn">${esc(K.colorName(l))}</span></button>`).join('')}</div>
      <div class="card warm shcard" id="shCard"></div>`;
    box.querySelectorAll('[data-pic]').forEach(e => e.appendChild(K.petPicture(e.dataset.pic, 80, 42)));
    const show = () => { const l = this.shLook(); sh.live.show(l); $('shCard').innerHTML = lineHtml(this.shCard()); };
    show();
    if ($('shSize')) $('shSize').querySelectorAll('[data-size]').forEach(b => b.onclick = () => { sh.size = b.dataset.size; uk.sfx('flip', { vol: .4 }); this.shPick(); if (sh.step === 'look') this.shSay('pick_dog', this.shPet()); sh.live.act('happy'); });
    $('shCoats').querySelectorAll('[data-look]').forEach(b => b.onclick = () => {
      sh.looks[sh.kind === 'cat' ? 'cat' : sh.size] = b.dataset.look;
      $('shCoats').querySelectorAll('.shcoat').forEach(x => { x.classList.toggle('on', x === b); x.setAttribute('aria-pressed', x === b); });
      uk.bump(b); uk.sfx('pop', { rate: .95 + Math.random() * .2, vol: .6 }); show(); uk.enter($('shCard'), 'pop'); sh.live.act('happy');
    });
  };
  // tapping the animal in the picture
  P.shPoke = function () {
    const sh = this.sh; if (!sh || sh.step === 'hello') return;
    sh.live.act('happy'); sh.live.heart(); uk.sfx('pop', { rate: 1.1 + Math.random() * .3, vol: .7 }); uk.buzz(8);
  };

  // ---- boy or girl, the name, the fee, and the one button that spends anything
  P.shWireName = function () {
    const sh = this.sh, inp = $('shName');
    this.shSay('name_it', this.shPet());
    const ideas = () => {
      const all = K.nameIdeas(sh.kind, sh.sex).filter(n => n !== sh.name), out = [];
      while (out.length < 3 && all.length) out.push(all.splice(Math.floor(Math.random() * all.length), 1)[0]);
      $('shIdeas').innerHTML = out.map(n => `<button class="btn" data-idea="${esc(n)}">${esc(n)}</button>`).join('');
      $('shIdeas').querySelectorAll('[data-idea]').forEach(b => b.onclick = () => { setName(b.dataset.idea); uk.bump(b); });
    };
    const setName = n => { sh.name = K.cleanName(n); inp.value = sh.name; this.shPay(); };
    ideas(); this.shPay();
    $('shSex').querySelectorAll('[data-sex]').forEach(b => b.onclick = () => { const other = sh.sex !== b.dataset.sex; sh.sex = b.dataset.sex; this.shOn($('shSex'), b); ideas(); this.shPay(); if (other) this.shSay(S.cash < K.dial('pet_fee') ? 'broke' : 'name_it', this.shPet());   // so he never says him about a girl
      sh.live.act('happy'); });
    inp.addEventListener('pointerdown', e => e.stopPropagation());
    // the box keeps to 14 letters, but never in the middle of a word the phone's keyboard is still putting together
    const typed = () => { if (inp.value.length > K.MAX_NAME) inp.value = K.cut(inp.value); sh.name = inp.value; this.shPay(); };
    inp.addEventListener('input', e => { if (!e.isComposing) typed(); else { sh.name = inp.value; this.shPay(); } });
    inp.addEventListener('compositionend', typed);
    inp.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); inp.blur(); } });
    inp.addEventListener('focus', () => setTimeout(() => this.shFit(), 60)); inp.addEventListener('blur', () => setTimeout(() => this.shFit(), 60));
    $('shDice').onclick = () => { const l = K.nameIdeas(sh.kind, sh.sex); setName(K.pickNew('dice', l.filter(n => n !== sh.name))); ideas(); uk.sfx('flip', { vol: .5 }); uk.bump($('shDice')); };
    $('shTake').onclick = () => this.shTake();
  };
  P.shPay = function () {
    const sh = this.sh, fee = K.dial('pet_fee'), poor = S.cash < fee, b = $('shTake'); if (!b) return;
    $('shFee').textContent = poor ? `It's ${money(fee)}, and you've got ${money(S.cash)}. No rush.` : `${money(fee)}, once. You've got ${money(S.cash)}.`;
    b.textContent = `Take ${HIM[sh.sex]} home`; b.disabled = poor;
    if (poor && !sh.saidBroke) { sh.saidBroke = true; this.shSay('broke', this.shPet()); }
  };
  P.shTake = function () {
    const sh = this.sh; if (!sh || sh.busy || sh.step !== 'name') return;
    const pet = this.shPet();
    if (!pet.name) { uk.sfx('nope'); uk.shake($('shName').closest('.crname')); $('shName').focus(); return this.toast('Pick a name first.'); }
    sh.busy = true;
    let r; try { r = K.adopt(pet); } finally { sh.busy = false; }
    if (!r.ok) { uk.sfx('nope'); if (!K.roomForPet()) return this.shStep('visit', 'left'); if (r.why !== 'cash') this.toast('That didn\'t go through. You weren\'t charged.'); sh.saidBroke = false; this.shPay(); return; }
    sh.pet = r.pet || K.myPets()[K.myPets().length - 1]; sh.full = !K.roomForPet();
    if (document.activeElement && document.activeElement.blur) document.activeElement.blur();
    this.shStep('home', 'up');
    uk.sfx('coin'); uk.sfx('level', { vol: .6, delay: 180 }); uk.buzz([15, 30, 15]);
    sh.live.act('happy', 'happy', 'happy'); for (let i = 0; i < 3; i++) setTimeout(() => { if (this.sh === sh) sh.live.heart(); }, i * 260);
    const r0 = $('shStage').getBoundingClientRect(), a = this.app.getBoundingClientRect();
    uk.confetti(this.fx, { n: 40, at: [r0.left - a.left + r0.width / 2, r0.top - a.top + r0.height * .6] });
  };

  // ---- treats
  P.shTreatRow = function () { return `<div class="card shtreats" id="shTreats"><div class="row"><span class="tricon bag" data-bagicon></span><div class="grow"><div class="name">Bag of ${K.dial('treat_bag_size')} treats</div><div class="sub" id="shHave"></div></div><button class="btn gold" id="shBuy">${money(K.dial('treat_bag_price'))}</button></div></div>`; };
  P.shWireTreats = function () {
    const b = $('shBuy'); if (!b) return;
    const i = icon('treat_bag', 2); if (i) $('shTreats').querySelector('[data-bagicon]').appendChild(i);
    const now = () => { const n = K.treats(); $('shHave').textContent = S.cash < K.dial('treat_bag_price') ? `They're ${money(K.dial('treat_bag_price'))}. You've got ${money(S.cash)}.` : n ? `You've got ${n}.` : 'Cats and dogs both like them.'; b.disabled = S.cash < K.dial('treat_bag_price'); };
    now();
    b.onclick = () => { const r = K.buyTreats(); if (!r.ok) { uk.sfx('nope'); return now(); } uk.sfx('coin'); uk.bump(b); now(); uk.bump($('shHave')); this.shCashNow(); if (this.sh.step !== 'home') this.shSay('treats', K.myPets()[0], { n: K.treats() }); };
  };
  P.shCashNow = function () { const c = $('shCash'); if (c) c.innerHTML = `<span class="is is-wallet"></span>${money(S.cash)}`; };

  // ---- the picture, and fitting the screen (the phone's keyboard takes about half of it)
  P.shWatch = function () {
    const sh = this.sh, fit = () => this.shFit(), vv = window.visualViewport;
    window.addEventListener('resize', fit); if (vv) { vv.addEventListener('resize', fit); vv.addEventListener('scroll', fit); }
    sh.unwatch = () => { window.removeEventListener('resize', fit); if (vv) { vv.removeEventListener('resize', fit); vv.removeEventListener('scroll', fit); } };
    sh.timer = setInterval(() => { if (this.sh !== sh || !$('shCanvas')) { clearInterval(sh.timer); sh.unwatch(); if (this.sh === sh) this.sh = null; return; } this.shDraw(); }, 60);
  };
  P.shFit = function () {
    const el = $('shel'); if (!el || !this.sh) return;
    const vv = window.visualViewport, a = this.app.getBoundingClientRect(), full = a.height;
    const typing = document.activeElement && document.activeElement.id === 'shName';
    let h = full, top = 0;
    if (vv && typing && vv.height < full - 80) { h = vv.height; top = Math.max(0, vv.offsetTop - a.top); if (window.scrollY) window.scrollTo(0, 0); }
    el.style.height = h + 'px'; el.style.top = top + 'px'; el.classList.toggle('short', h < 560);
    this.shDraw();
  };
  P.shDraw = function () {
    const c = $('shCanvas'), sh = this.sh; if (!c || !sh || uk.frozen) return;
    if (sh.floor) { const l = sh.live.look; sh.floor.notHere([l, ...K.myPets().map(p => p.look)], sh.wasUp !== l && sh.wasUp); sh.wasUp = l; const el = $('shel'); sh.floor.draw(!el.classList.contains('short'), [sh.step, sh.kind, el.clientHeight].join(), sh.step === 'visit' ? 60 : undefined); }
    this.shTalk();
    const box = $('shStage'), short = $('shel').classList.contains('short'), far = sh.step === 'hello' || short;   // hello: the whole shop. After that, a closer look at the animal
    const Z = far ? 4 : 8, W = Math.ceil(box.clientWidth / Z), H = short ? 28 : far ? ROOM.h : ROOM.h / 2, foot = far ? ROOM.h - ROOM.floor : 4;
    if (c.width !== W || c.height !== H) { c.width = W; c.height = H; } c.style.width = W * Z + 'px'; c.style.height = H * Z + 'px';
    const ctx = c.getContext('2d'); ctx.imageSmoothingEnabled = false; ctx.save(); ctx.translate(Math.round(W / 2) - ROOM.x, H - foot - ROOM.floor);
    const room = (this._shRoom = this._shRoom || K.shelterArt('shelter_inside')), side = Math.max(0, Math.ceil(W / 2) - ROOM.x + 1);
    if (room) { if (side) { ctx.drawImage(room, 0, 0, 1, ROOM.h, -side, 0, side, ROOM.h); ctx.drawImage(room, ROOM.w - 1, 0, 1, ROOM.h, ROOM.w, 0, side, ROOM.h); } ctx.drawImage(room, 0, 0); }   // a wide phone: the picture's own edges go on
    else { ctx.fillStyle = '#cfe3d4'; ctx.fillRect(-side, 0, ROOM.w + side * 2, 34); ctx.fillStyle = '#d9b98a'; ctx.fillRect(-side, 34, ROOM.w + side * 2, 20); }   // plain placeholder until Mabel's picture is in
    if (sh.step !== 'hello') sh.live.draw(ctx, ROOM.x, ROOM.floor); else this.shLowell(ctx);
    ctx.restore();
  };

  // Lowell by the bench, only while you're at the door: he says his line, points at the animals once when you walk in, then idles and blinks
  P.shLowell = function (ctx) {
    const sh = this.sh, id = K.keeper().id, now = performance.now() / 1000; sh.low = null; if (!hasTown(id)) return;
    if (sh.pointAt == null && !sh.saying) sh.pointAt = now;
    const still = uk.still(), point = !still && !sh.saying && now - sh.pointAt < 1.5;
    const f = still ? townFrame(id + '_idle', 0) : townFrame(id + (point ? '_point_right' : sh.saying ? '_talk' : now % 4.3 < .16 ? '_blink' : '_idle'), now); if (!f) return; sh.low = f;
    ctx.fillStyle = 'rgba(43,35,64,.22)'; ctx.fillRect(LOWELL - 7, ROOM.floor, 14, 2);
    ctx.save(); ctx.translate(LOWELL, 0); if (point) ctx.scale(-1, 1); drawTown(ctx, f, 0, ROOM.floor); ctx.restore();   // the animals are on his other side
  };

  // ---------------------------------------------------------- tap a cat or a dog: Pet or Treat
  P.onTapPet = function (pet, o = {}) { if (pet && pet.look) this.petMenu(pet, o); };
  P.petMenu = async function (pet, o = {}) {
    const n = this._pmN = (this._pmN || 0) + 1; await K.load(); if (n !== this._pmN) return;
    this.closePetMenu();
    const mine = K.isMine(pet); if (mine) pet = K.myPets().find(p => p.id === pet.id);
    const owner = mine ? null : o.owner, bear = pet.id === 'bear';
    const el = document.createElement('div'); el.className = 'petmenu'; el.id = 'petMenu';
    el.innerHTML = `<div class="row"><canvas class="pmpic" id="pmPic" width="28" height="28"></canvas><div class="grow"><div class="name">${esc(pet.name)}</div><div class="sub">${mine ? esc(togetherText(pet)) : owner ? 'At ' + esc(G.senderName(owner)) + '\'s place' : ''}</div></div><button class="backbtn pmx" id="pmClose" aria-label="Close">&times;</button></div>
      <div class="pmsay" id="pmSay"></div><div class="btns"><button class="btn teal" id="pmPet">Pet</button><button class="btn gold" id="pmTreat"></button></div>`;
    this.app.appendChild(el);
    const live = new K.LivePet(pet.look), pic = $('pmPic').getContext('2d'), size = K.petSize(pet.look), side = Math.max(28, size[0] + 4, size[1] + 4), z = side > 30 ? 2 : 3;
    $('pmPic').width = $('pmPic').height = side; $('pmPic').style.width = $('pmPic').style.height = side * z + 'px'; pic.imageSmoothingEnabled = false;
    const draw = () => { if (uk.frozen) return; pic.clearRect(0, 0, side, side); live.draw(pic, side / 2, side - 3); };
    const place = () => { const a = this.app.getBoundingClientRect(), ht = $('houseTop'), r = this.screen === 'house' && ht ? ht.getBoundingClientRect() : null; el.style.top = (r ? Math.min(r.bottom - a.top + 6, a.height - el.offsetHeight - 6) : a.height - el.offsetHeight - 64) + 'px'; };
    const button = () => { const t = K.treats(), b = $('pmTreat'); b.textContent = t ? `Treat (${t})` : 'Get treats at the shelter'; const i = t && icon('treat', 2); if (i) b.prepend(i); };
    const react = (what, moves) => {
      live.act(...moves); if (!bear) live.heart(); draw();
      const h = this.house; if (this.screen === 'house' && h && h.petReact) for (const [i, m] of moves.entries()) setTimeout(() => { if (this.screen === 'house') h.petReact(pet.id, m); }, i * 1200);
      const s = this.petSays(pet, owner, what); $('pmSay').innerHTML = s ? lineHtml(s) : ''; uk.enter($('pmSay'), 'pop'); place();
    };
    button(); draw(); place(); uk.enter(el, 'up'); uk.sfx('flip', { vol: .4 });
    const timer = setInterval(() => { if (!el.isConnected) return clearInterval(timer); draw(); }, 100);
    const away = e => { if (!el.contains(e.target)) this.closePetMenu(); };
    setTimeout(() => { if (el.isConnected) document.addEventListener('pointerdown', away, true); }, 0);
    this._pmOff = () => { clearInterval(timer); document.removeEventListener('pointerdown', away, true); };
    $('pmClose').onclick = () => this.closePetMenu();
    $('pmPet').onclick = () => { uk.sfx('pop', { vol: .6 }); uk.buzz(8); react('pet', bear ? ['back_turned'] : ['happy']); };
    $('pmTreat').onclick = () => {
      if (!K.treats()) { this.closePetMenu(); return this.openShelter({ to: 'treats' }); }
      const r = K.giveTreat(pet); if (!r.ok) { uk.sfx('nope'); return button(); }
      uk.sfx('pop'); button(); react('treat', bear ? ['eat', 'back_turned'] : ['eat', 'happy']);
      const who = [].concat(r.who || []);
      if (r.hearts > 0 && who.length) {
        for (const w of who) this.setMood(w, 'happy', 10);
        this.toast(`${G.names(who)} liked that.`, 'good', 'heart');
        if (this.screen === 'house') this.renderHousePanel();
      }
      this.ownerSays(pet, owner, r.hearts > 0 ? who : []);
    };
  };
  // what its person says about the treat, if they're home. Patty's rules pick the line; Hannah may say hers any time, everybody else once a day, with the heart
  P.ownerSays = function (pet, owner, who) {
    const h = this.house, ids = /^lg_hannah/.test(owner || '') ? who.concat(owner) : who; if (this.screen !== 'house' || !h || !ids.length || !F.PM.petLine) return;
    const p = (h.people || []).find(q => ids.includes(q.id) && !q.hidden && q.state !== 'held'); if (!p) return;
    const at = (h.pets || []).find(q => q.id === pet.id) || pet, near = at.x != null && !!h.roomAt && h.roomAt(at.x, at.y) === h.roomAt(p.x, p.y);
    if (!S.petSaid) S.petSaid = {};
    let x = null; try { x = F.PM.petLine((F.person && F.person(p.id)) || p.id, 'treat_owner', S.day + '|' + Math.random(), { pet, near, said: S.petSaid }); } catch (e) { x = null; }
    if (x && x.line) setTimeout(() => { if (this.screen === 'house' && h.people.includes(p)) h.say(p, x.line); }, 900);
  };
  P.closePetMenu = function () { if (this._pmOff) { this._pmOff(); this._pmOff = null; } const el = $('petMenu'); if (el) el.remove(); };
  // what happens when it's petted or gets a treat: somebody's own line first (Bear, Nibbler), then Moss's for every cat or dog
  P.petSays = function (pet, owner, what) {
    if (owner && F.PM && F.PM.petLine) {
      if (!S.petSaid) S.petSaid = {};
      let x = null; try { x = F.PM.petLine(owner, what === 'pet' ? 'poke' : 'treat', S.day + '|' + Math.random(), { pet, said: S.petSaid }); } catch (e) { x = null; }
      if (x && x.line) return x.line;
    }
    if (pet.id === 'bear') return '';
    return K.speak(owner && what === 'treat' ? 'owners.treat' : `${what}.${pet.kind}`, pet);
  };

  // ---------------------------------------------------------- your own page: a card for each pet, and changing the name
  P.myPetCards = function () {
    return K.myPets().map(p => `<div class="card mypet" data-mypet="${esc(p.id)}"><div class="row"><button class="mypic" data-mypic="${esc(p.id)}" aria-label="Pet ${esc(p.name)}" data-press><canvas width="32" height="32"></canvas></button><div class="grow"><div class="name">${esc(p.name)}</div><div class="sub">${esc(togetherText(p))}</div><button class="btn myname" data-myname="${esc(p.id)}">Change the name</button></div></div></div>`).join('');
  };
  P.wireMyPets = function (root) {
    root.querySelectorAll('[data-mypic]').forEach(b => {
      const p = K.myPets().find(x => x.id === b.dataset.mypic), c = b.querySelector('canvas'), ctx = c.getContext('2d'); if (!p) return;
      const live = new K.LivePet(p.look), side = Math.max(28, K.petSize(p.look)[0] + 4, K.petSize(p.look)[1] + 4); c.width = c.height = side; c.style.width = c.style.height = side * (side > 30 ? 2 : 3) + 'px'; ctx.imageSmoothingEnabled = false;
      const draw = () => { if (uk.frozen) return; ctx.clearRect(0, 0, side, side); live.draw(ctx, side / 2, side - 3); };
      draw(); const t = setInterval(() => { if (!c.isConnected) return clearInterval(t); draw(); }, 100);
      b.onclick = () => { live.act('happy'); live.heart(); draw(); uk.sfx('pop', { vol: .6 }); };
    });
    root.querySelectorAll('[data-myname]').forEach(b => b.onclick = () => this.renamePet(b.dataset.myname));
  };
  P.renamePet = function (id) {
    const p = K.myPets().find(x => x.id === id); if (!p) return;
    this.modal(`<h2>A new name</h2><label class="crname"><span class="crnl">Name</span><input id="rnName" autocomplete="off" autocorrect="off" spellcheck="false" enterkeyhint="done" value="${esc(p.name)}"></label>
      <div class="btns"><button class="btn gray" id="mNo">Cancel</button><button class="btn green" id="mYes">Save</button></div>`);
    $('overlay').classList.add('rename-on');
    const i = $('rnName'); i.addEventListener('pointerdown', e => e.stopPropagation());
    i.addEventListener('input', e => { if (!e.isComposing && i.value.length > K.MAX_NAME) i.value = K.cut(i.value); });
    i.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); i.blur(); } });
    $('mNo').onclick = () => this.closeModal();
    $('mYes').onclick = () => { if (!K.cleanName(i.value)) { uk.sfx('nope'); uk.shake(i.closest('.crname')); return this.toast('Pick a name first.'); } K.rename(id, i.value); this.closeModal(); uk.sfx('pop'); if (this.screen === 'me') this.renderMe(); };
  };

  // the two places that hook themselves in, so nobody has to edit ui.js for them
  const renderMe = P.renderMe;
  P.renderMe = function () {
    renderMe.call(this);
    const list = $('listPanel'), after = list && list.querySelector('.mebtns'); if (!after || !K.myPets().length) return;
    const put = () => { if (!after.isConnected || list.querySelector('.mypet')) return; after.insertAdjacentHTML('afterend', this.myPetCards()); this.wireMyPets(list); };
    if (K.PK.sheet || K.PK.words) put(); else K.load().then(put);
  };
  const setScreen = P.setScreen;
  P.setScreen = function (s) { this.closePetMenu(); if (this.sh) this.closeShelter(); return setScreen.call(this, s); };
}
