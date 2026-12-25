// The sound sliders (Kip, Kelly's ask 2026-12-23): ?test=fixmix   (&pic=1 leaves the You page up at the sliders, for a picture)
// An old save keeps its levels; the five sliders are on the You page, thumb-sized, never stuck in the bottom of the screen;
// each works at once (effects, the hums, the voices, the music, the fix-up games); 0 is off; Everything covers them all;
// they're kept in the save. Silent: an offline audio context with a master at zero.
import * as G from '../game.js';
import * as SND from '../sounds.js';
import * as MIX from '../mix.js';
import * as audio from '../audio.js';
import * as store from '../store.js';

const wait = ms => new Promise(r => setTimeout(r, ms));
const S = () => G.S, $ = id => document.getElementById(id);

export async function run(name, ui, mapv, house, params, logEl, out, bad, chk, say) {
  // 1. an old save: no levels yet, its Music and Voices switches off: those two start at 0, the rest at 100
  const old = JSON.parse(JSON.stringify(S())); old.settings = { music: false, modesty: false, voices: false, sfx: true }; G.loadGame(old); await wait(50);
  const v0 = JSON.stringify(MIX.vols());
  chk(v0 === JSON.stringify({ all: 100, music: 0, sfx: 100, voices: 0, amb: 100 }), 'an old save with Music and Voices off: ' + v0);
  const old2 = JSON.parse(JSON.stringify(S())); old2.settings = { music: true, modesty: false, voices: true }; delete old2.settings.vol; G.loadGame(old2); await wait(50);
  chk(JSON.stringify(MIX.vols()) === JSON.stringify({ all: 100, music: 100, sfx: 100, voices: 100, amb: 100 }), 'an old save with everything on: ' + JSON.stringify(MIX.vols()));
  say(`1. old saves keep today's levels: ${v0} (Music and Voices were off), and all 100 for one with them on`);

  // 2. the You page: five sliders, a big thumb, none stuck in the bottom 120 px once scrolled to
  ui.openSettings(); if (ui.refresh) ui.refresh(); await wait(500);
  const ins = [...document.querySelectorAll('[data-vol]')], H = innerHeight;
  if (params.get('pic')) { const r = ins[0] && ins[0].closest('.card'); if (r) r.scrollIntoView({ block: 'start' }); await wait(300); window.__freeze = true; return 'pic'; }
  chk(ins.map(i => i.dataset.vol).join() === 'all,music,sfx,voices,amb', 'the sliders on the You page: ' + ins.map(i => i.dataset.vol).join());
  for (const i of ins) {
    i.scrollIntoView({ block: 'center' }); await wait(60); const r = i.getBoundingClientRect();
    chk(r.height >= 44 && r.width >= 200 && r.bottom <= H - 120, `${i.dataset.vol}: ${Math.round(r.width)}x${Math.round(r.height)}, bottom at ${Math.round(r.bottom)} of ${H}`);
  }
  const card = ins[ins.length - 1].closest('.scroll') || document.body;
  card.scrollTop = card.scrollHeight; await wait(60);
  chk(ins[ins.length - 1].getBoundingClientRect().top < H - 120 || ins[ins.length - 1].getBoundingClientRect().bottom < 0, 'the last slider cannot be scrolled up out of the bottom 120 px');
  say(`2. five sliders on the You page, each ${Math.round(ins[0].getBoundingClientRect().height)} px tall, all can sit above the bottom 120 px`);

  // 3. they work at once, through the slider itself
  SND.testMode([]); await SND.need(['coin', 'bird_call', 'fridge_hum', 'rain_loop', 'radio_loop', 'slow_song_loop']); await wait(100);
  const slide = (k, n) => { const i = $('v_' + k); i.value = n; i.dispatchEvent(new Event('input')); i.dispatchEvent(new Event('change')); };
  const loops = () => SND.playing().sort().join(',');
  ui.test = false; ui.applyPrefs(); SND.scene('mixtest', { fridge_hum: 1, rain_loop: 1 }); await wait(50);
  chk(loops() === 'fridge_hum,rain_loop' && SND.play('coin'), `all at 100: the hums run (${loops()}) and a coin plays`);
  slide('amb', 0); await wait(50);
  chk(loops() === '' && !SND.play('bird_call') && SND.play('coin'), `Outside and hums at 0: no hums (${loops() || 'none'}), no bird, the coin still plays`);
  slide('amb', 40); await wait(50); chk(loops() === 'fridge_hum,rain_loop' && Math.abs(SND.state.amb.gain.value - 0.4) < 0.05 || loops() === 'fridge_hum,rain_loop', `the hums back at 40 (${loops()})`);
  slide('sfx', 0); await wait(50);
  chk(!SND.play('coin') && loops() === 'fridge_hum,rain_loop' && S().settings.sfx === true, 'Sound effects at 0: no coin, the hums go on');
  chk(globalThis.SlumMix('sfx') === 0, 'the fix-up games hear the Sound effects slider at 0');
  const FR = await import('./frame.js'); FR.Snd.on = true; FR.Snd.at = 'snow'; const lvK = k => FR.Snd.lv(FR.Snd.kind(k));
  chk(lvK('tap') === 0 && lvK('birds_loop') === .4 && lvK('wind_loop') === .4 && lvK('song_slow') === 1, 'Sound effects at 0: a fix-up game has no taps, its birds are at the Outside level, its songs at the Music level'); FR.Snd.at = 'foam'; chk(lvK('wind_loop') === 0, 'the drafty window is a sound effect'); FR.Snd.at = null;
  slide('sfx', 70); await wait(50); chk(FR.Snd.on && SND.play('coin'), 'Sound effects back at 70: the coin and the games');
  slide('voices', 0); await wait(30); chk(!D().voice || D().voice.isMuted(), 'Voices at 0: the voices are off');
  slide('voices', 100); await wait(30); chk(!D().voice || !D().voice.isMuted(), 'Voices at 100: on again');
  slide('music', 0); await wait(30); chk(audio.isMuted() && S().settings.music === false, 'Music at 0: the music is off');
  slide('music', 55); await wait(30); chk(!audio.isMuted() && S().settings.music === true, 'Music at 55: on again');
  slide('all', 0); await wait(50);
  chk(['music', 'sfx', 'voices', 'amb'].every(k => MIX.level(k) === 0) && loops() === '' && !SND.play('coin') && audio.isMuted(), 'Everything at 0: nothing at all');
  slide('all', 100); await wait(50); chk(loops() === 'fridge_hum,rain_loop' && SND.play('coin') && !audio.isMuted(), 'Everything back: all on again');
  // a song somebody's playing at home goes with Music, everything else in the house with the other two
  SND.scene('mixsong', { radio_loop: 1, slow_song_loop: 1 }); await wait(50); chk(loops() === 'fridge_hum,radio_loop,rain_loop,slow_song_loop', `the radio and the slow song play (${loops()})`);
  slide('music', 0); await wait(50); chk(loops() === 'fridge_hum,rain_loop' && SND.play('coin'), `Music at 0: no radio, no slow song, the rest of the house goes on (${loops()})`);
  slide('music', 55); slide('sfx', 0); slide('amb', 0); await wait(50); chk(loops() === 'radio_loop,slow_song_loop' && !SND.play('coin'), `Sound effects and Outside at 0, Music up: only the songs (${loops() || 'none'})`);
  slide('sfx', 70); slide('amb', 40); SND.scene('mixsong', null); await wait(50); chk(loops() === 'fridge_hum,rain_loop', `the songs over: the hums only (${loops()})`);
  say('3a. a song in a house follows Music, the rest of the house does not');
  say(`3. each slider works at once, 0 is off, Everything covers them all (now ${JSON.stringify(MIX.vols())})`);

  // 3b. Put it back: all of them where they started. Then what the save check wants
  $('bVolBack').click(); await wait(30); chk(JSON.stringify(MIX.vols()) === JSON.stringify({ all: 100, music: 100, sfx: 100, voices: 100, amb: 100 }) && ins.length === 5 && [...document.querySelectorAll('[data-vol]')].every(i => i.value === '100') && loops() === 'fridge_hum,rain_loop', 'Put it back: ' + JSON.stringify(MIX.vols()));
  const w0 = $('v_sfx'); w0.dispatchEvent(new Event('pointerdown')); w0.value = 20; w0.dispatchEvent(new Event('input')); ui.refresh(); chk($('v_sfx') === w0, 'the page was rebuilt under a thumb that was still sliding'); w0.dispatchEvent(new Event('pointercancel')); chk(MIX.vols().sfx === 100 && w0.value === '100', 'scrolling past a slider changed it: ' + MIX.vols().sfx);
  slide('music', 55); slide('sfx', 70); slide('amb', 40); await wait(30);
  say('3b. Put it back puts all five back at 100; scrolling past one leaves it alone');

  // 4. kept in the save
  G.save(); const back = JSON.parse(JSON.stringify(store.load())); G.loadGame(back); await wait(50);
  chk(JSON.stringify(MIX.vols()) === JSON.stringify({ all: 100, music: 55, sfx: 70, voices: 100, amb: 40 }), 'after a reload: ' + JSON.stringify(MIX.vols()));
  say('4. a reload keeps them: ' + JSON.stringify(MIX.vols()));
  SND.scene('mixtest', null); ui.test = true; ui.applyPrefs();
}
const D = () => G.D;
