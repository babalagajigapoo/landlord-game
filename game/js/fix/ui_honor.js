// Kip, round 5 (honor) step 3: the screens for selling and squatters, wrapped onto the UI from outside (ui.js isn't Kip's).
// The house panel of an empty house you own: "Sell it", the offers as they come in, or the squatter who's moved in.
// Tapping a squatter in the house opens his card: pay him to go (haggle), wait it out, or get on his nerves.
// Tapping a house you sold on the map: whoever bought it says hello (and brings up the part you didn't fix).
import * as G from '../game.js';
import * as uk from '../uikit.js';
import * as SL from './sell.js';
import * as SQ from './squat.js';
import * as SLOT from './slot.js';
import * as SPL from './splash.js';
import * as OP from './opening.js';
SPL.auto();   // honor step 4: the Babalaga splash, as soon as the game's code is in (fix/splash.js)

const $ = id => document.getElementById(id);
const esc = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const money = n => G.fmtMoney(n);
const S = () => G.S;
const pick = a => a && a.length ? a[Math.floor(Math.random() * a.length)] : '';
const bolt = n => `<span class="cost">${n}</span>${uk.icon('bolt', 1)}`;

function sellHtml(id) {
  if (!SL.on()) return '';
  const c = SL.canSell(id, !!SQ.at(id)), o = SL.selling(id);
  if (o) {
    const offs = SL.offers(id), more = SL.waiting(id);
    // compact, so all three offers fit on a phone without scrolling: name, price and the two buttons on one row, their line under it
    let h = `<div class="card hsell hsellon"><div class="row"><div class="grow"><b>For sale</b> <span class="sub">${offs.length ? 'Offers are in.' : 'Three buyers will come by, starting tomorrow.'}${more && offs.length ? ` ${more} more to come.` : ''}</span></div>
      ${OP.shambles(id) ? '' : '<button class="btn small tiny gray" data-hsell="stop">Stop</button>'}</div>`;
    if (!o.first && SL.crowdLine()) h += `<div class="sub hcrowd">${esc(SL.crowdLine())}</div>`;
    for (const x of offs) h += `<div class="hoffer"><div class="row"><b class="grow">${esc(x.b.name)} <span class="price">${money(x.price)}</span></b>
      <button class="btn small tiny green" data-hsell="take:${x.buyer}">Sell</button>${OP.shambles(id) && offs.length < 2 ? '' : `<button class="btn small tiny gray" data-hsell="no:${x.buyer}">No</button>`}</div>
      <div class="hsay">"${esc(SL.lineOf(x, 'offer'))}"</div></div>`;
    return h + '</div>';
  }
  if (c.ok) return `<div class="card hsell"><div class="row"><div class="grow"><div class="name">Sell it</div><div class="sub">${SL.isFirst(id) ? 'Three buyers are waiting. All their offers come in today.' : 'Three buyers come by over the next few days, starting tomorrow.'} ${SL.crowdLine() ? `They'd offer about ${money(SL.priceOf(id, { kind: 'careful', r: 0.5 }))} today. ${esc(SL.crowdLine())}` : `Worth about ${money(SL.priceOf(id, { kind: 'careful', r: 0.5 }))} as it stands.`}</div></div>
    <button class="btn small gold" data-hsell="up">Put it up${SL.isFirst(id) ? '' : ' ' + bolt(1)}</button></div></div>`;
  const why = { early: `Word hasn't gotten out yet. You can sell it in ${c.left} day${c.left === 1 ? '' : 's'}.`, crew: 'Wait for the crew to finish first.', again: `Nobody else is looking right now. Try again in ${c.left} day${c.left === 1 ? '' : 's'}.` }[c.why];
  return why ? `<div class="card hsell"><div class="name">Sell it</div><div class="sub">${esc(why)}</div></div>` : '';
}
function squatHtml(id) {
  const q = SQ.at(id); if (!q) return '';
  const p = SQ.person(q.who);
  return `<div class="card hsquat"><div class="row"><div class="grow"><div class="name">${esc(p.name)} lives here now</div><div class="sub">Nobody rented it to ${SQ.pron(q.who)}. ${esc(p.reason)}</div></div>
    <button class="btn small green" data-hsq="card">Deal with it</button></div></div>`;
}
const words = r => r.map(x => `<div class="hsay">${x.who ? `<b>${esc(SQ.nameFor(x.who))}:</b> ` : ''}${x.who ? '"' + esc(x.line) + '"' : '<i>' + esc(x.line) + '</i>'}</div>`).join('');

export function install(UI) {
  const P = UI.prototype;
  if (P._honor3) return; P._honor3 = true;
  SLOT.load();
  // honor step 4: the level-up is a slot machine (fix/slot.js); two at once wait their turn; the old words if the art isn't there
  const lvlUp = P.levelUp;
  P.levelUp = function (n = 2, line) {
    if (!SLOT.ready() || !this.app) return lvlUp.apply(this, arguments);
    // not over a window, a scene, a toast or a text: those first (Basil)
    const clear = () => new Promise(res => { const t0 = performance.now(), look = () => { const ok = this.stageFree() && !this.bannerUp() && !OP.momentDue(); if (ok || (performance.now() - t0 > 20000 && this.stageFree())) return res(); setTimeout(look, 300); }; look(); });
    const go = async () => { await clear(); uk.buzz([20, 40, 20, 40, 60]); return SLOT.show(this.app, n, { onLand: () => uk.buzz([30, 30, 60]) }); };
    this._slotQ = (this._slotQ || Promise.resolve()).then(go, go);
  };
  const listing = P.listingHtml, render = P.renderHousePanel, tapLot = P.tapLot;
  P.listingHtml = function (id) { if (SQ.at(id)) return squatHtml(id); if (SL.selling(id)) return sellHtml(id); return listing.apply(this, arguments) + sellHtml(id); };   // up for sale: no rent picker
  P.renderHousePanel = function () {
    const r = render.apply(this, arguments), el = $('housePanel'), id = this.houseId; if (!el || !id || this.atHome) return r;
    el.querySelectorAll('[data-hsell]').forEach(b => b.onclick = () => this.sellAct(id, b.dataset.hsell, b));
    el.querySelectorAll('[data-hsq]').forEach(b => b.onclick = () => this.openSquat());
    // the opening (Rook): 2 Dogwood is Grandma's old place now, so 1 Dogwood is Roni's (ui.js NICK can't change from here)
    const nk = el.querySelector('.sign .nick'), NN = { elm_1: ["Grandma's bungalow", "Roni's bungalow"], elm_2: ['The wreck', "Grandma's old place"] }[id];
    if (nk && NN && nk.textContent.startsWith(NN[0])) nk.textContent = NN[1] + nk.textContent.slice(NN[0].length);
    // a long buyer's line can push the last offer below the panel on a small phone: bring the whole sale card up into view
    const card = el.querySelector('.hsellon'); if (card) requestAnimationFrame(() => { const over = card.getBoundingClientRect().bottom - el.getBoundingClientRect().bottom + 4; if (over > 0) el.scrollTop += over; });
    return r;
  };
  P.sellAct = function (id, act, b) {
    uk.bump && uk.bump(b);
    if (act === 'up') { const r = SL.putUp(id); if (!r.ok) { uk.sfx('nope'); return this.toast(r.why === 'energy' ? 'Too tired. It takes 1 energy to show it.' : 'Not right now.', 'bad'); } uk.sfx('pop'); this.toast(SL.offers(id).length ? 'It\'s up for sale. The offers are in.' : 'It\'s up for sale. The first buyer comes by tomorrow.', 'good', 'house'); }
    else if (act === 'stop') { SL.stop(id); uk.sfx('tick'); }
    else if (act.startsWith('no:')) { const l = SL.sayNo(id, act.slice(3)); if (l) this.toast(l, ''); }
    else if (act.startsWith('take:')) {
      const r = SL.take(id, act.slice(5)); if (!r) return;
      uk.sfx('sold'); uk.buzz && uk.buzz([30, 40, 60]);
      this.modal(`<h2>Sold</h2><div class="sub">${esc(r.text)}</div><div class="hsay">"${esc(r.line)}"</div><div class="btns"><button class="btn green" id="hsDone">Good</button></div>`);
      $('hsDone').onclick = () => { this.closeModal(); this.setScreen('map'); this.refresh && this.refresh(); };
      this.refresh && this.refresh(); return;
    }
    this.refresh && this.refresh(); this.renderHousePanel();
  };
  // the squatter's card
  P.onTapSquat = function () { this.openSquat(); };
  P.openSquat = function (msg) {
    const q = SQ.active(); if (!q) return this.closeModal();
    const p = SQ.person(q.who), opts = SQ.canTalk() ? SQ.nerveOptions() : [];
    this.modal(`<div class="hsqcard"><h2>${esc(p.name)}</h2><div class="sub">${esc(p.reason)} ${esc(p.home)}</div>${msg || `<div class="hsay">"${esc(SQ.askLine())}"</div>`}
      <div class="hsec"><div class="name">Pay ${SQ.pron(q.who)} to go</div><div class="btns4">${SQ.offerSteps().map(v => `<button class="btn small green" data-sqpay="${v}" ${S().cash < v ? 'disabled' : ''}>${money(v)}</button>`).join('')}</div></div>
      <div class="hsec"><div class="name">Get on ${SQ.pron(q.who, 'pos')} nerves</div>${opts.length ? `<div class="sub">One thing a day. ${bolt(1)}</div><div class="hopts">${opts.map(n => `<button class="btn small purple" data-sqn="${n.id}">${esc(SQ.pickText(n))}</button>`).join('')}</div>` : `<div class="sub">${SQ.canTalk() ? 'You\'ve tried everything you can think of.' : 'That\'s enough for today. Try again tomorrow.'}</div>`}</div>
      <div class="hsec"><div class="name">Wait it out</div><div class="sub">${cap(SQ.pron(q.who, 'sub'))}'ll get bored in about ${SQ.weeksLeft()} week${SQ.weeksLeft() === 1 ? '' : 's'}. The house won't be in better shape for it.</div></div>
      <div class="btns"><button class="btn gray" id="hsqClose">Close</button></div></div>`);
    const o = $('overlay');
    $('hsqClose').onclick = () => this.closeModal();
    o.querySelectorAll('[data-sqpay]').forEach(b => b.onclick = () => {
      const r = SQ.pay(+b.dataset.sqpay); if (!r) return;
      if (r.result === 'deal') { uk.sfx('coin'); return this.squatGone(`<div class="hsay">"${esc(r.line)}"</div><div class="hsay">"${esc(r.bye)}"</div><div class="sub">${esc(r.text)}</div>`); }
      if (r.result === 'cash') { uk.sfx('nope'); return; }
      uk.sfx('nope'); this.openSquat(`<div class="hsay">"${esc(r.line)}"</div>`);
    });
    o.querySelectorAll('[data-sqn]').forEach(b => b.onclick = () => {
      const r = SQ.tryNerve(b.dataset.sqn); if (!r) return;
      if (r.result === 'energy') { uk.sfx('nope'); return this.toast('Too tired. It takes 1 energy.', 'bad'); }
      this.refresh && this.refresh();
      if (r.result === 'works') return this.squatGone(words(r.scene) + `<div class="hsay"><b>${esc(p.name)}:</b> "${esc(r.reply)}"</div><div class="hsay"><b>${esc(p.name)}:</b> "${esc(r.bye)}"</div><div class="sub">${esc(r.text)}</div>`);
      this.openSquat(words(r.scene) + words(r.after));
    });
  };
  P.squatGone = function (html) {
    this.modal(`<div class="hsqcard"><h2>Gone</h2>${html}<div class="btns"><button class="btn green" id="hsqDone">Good</button></div></div>`);
    $('hsqDone').onclick = () => { this.closeModal(); if (this.house && this.house.lotId) { this.house.people = this.house.people.filter(p => !p.sq); } this.refresh && this.refresh(); this.renderHousePanel && this.renderHousePanel(); };
  };
  // a house you sold: the people who bought it
  P.tapLot = function (l) {
    if (l && SL.soldTo(l.id) && !G.owned(l.id) && G.S.sale[l.id] == null) { const n = SL.neighborLine(l.id); if (n) { uk.sfx('pop'); return this.toast(`${n.who}: "${n.line}"`, '', 'house'); } }
    return tapLot.apply(this, arguments);
  };
  OP.install(UI);   // honor step 4: the opening (fix/opening.js) wraps openSquat, so it goes last
}
const cap = s => s[0].toUpperCase() + s.slice(1);
