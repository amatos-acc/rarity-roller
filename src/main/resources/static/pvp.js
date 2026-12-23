// PvP: rooms, matches and the shared reveal. Everything here talks to the server over one
// WebSocket (ws://host/pvp). The server owns the room and decides every roll and every
// round; this page only sends what the player clicked and draws the state it gets back.
//
// The whole file is wrapped in a function, so its names can't clash with the other scripts.
// It runs after index.html's script and effects.js, so it can use their helpers: $, record,
// remember, colorOf, playSound, tierEffect, burst, banner and so on.
(() => {
  const NAME_KEY = 'rarityRoller.pvpName.v1';
  const MODES = [
    ['CLASSIC', 'Classic Duel', 'More points wins'],
    ['LIMBO', 'Limbo', 'Fewest points wins'],
    ['BOUNTY', 'Category Bounty', 'Hit the bounty category'],
  ];
  const LENGTHS = [1, 3, 5, 7];
  const EMOJI = ['😱', '🔥', '💀', '😂', '👏', '🍀'];
  const SPIN_MS = 2400;     // the shortest spin; the server makes rare rounds spin longer
  const SETTLE_MS = 450;    // the last digit's bounce
  // The first beat locks hundred-thousands. Only ±1,000,000.00 has a millions digit, so it
  // locks with the hundred-thousands instead of getting a beat that every other roll would
  // spend doing nothing.
  const TOP_PLACE = 5;

  let socket = null;
  let me = null;            // my player id (the server tells us)
  let room = null;          // the latest room state, or null when not in a room
  let clockOffset = 0;      // server clock minus this browser's clock
  let landed = true;        // false while the round's cards are still spinning
  let revealTimers = [];
  let countdown = null;

  // ---------- Small helpers ----------
  function el(tag, className, text) {
    const e = document.createElement(tag);
    if (className) e.className = className;
    if (text !== undefined) e.textContent = text;
    return e;
  }
  const serverNow = () => Date.now() + clockOffset;
  const player = id => room.players.find(p => p.id === id);
  const later = (ms, fn) => revealTimers.push(setTimeout(fn, ms));
  const onPvpTab = () => !$('view-pvp').hidden;

  function showError(text) {
    $(room ? 'pvp-error' : 'pvp-entry-error').textContent = text;
  }

  // ---------- The connection ----------
  /** Sends a message, opening the connection first if there isn't one. */
  function send(message) {
    if (socket && socket.readyState === WebSocket.OPEN) {
      socket.send(JSON.stringify(message));
      return;
    }
    if (!socket || socket.readyState > WebSocket.OPEN) connect();
    socket.addEventListener('open', () => socket.send(JSON.stringify(message)), { once: true });
  }

  function connect() {
    const scheme = location.protocol === 'https:' ? 'wss:' : 'ws:';
    socket = new WebSocket(scheme + '//' + location.host + '/pvp');
    socket.addEventListener('message', event => receive(JSON.parse(event.data)));
    socket.addEventListener('close', () => {
      socket = null;
      if (room) {
        leaveScreen();
        showError('Lost the connection to the server, so you left the room.');
      }
    });
  }

  function receive(msg) {
    if (msg.type === 'state') {
      clockOffset = msg.now - Date.now();
      me = msg.you;
      const before = room;
      room = msg.room;
      render(before);
    } else if (msg.type === 'error') {
      showError(msg.message);
    } else if (msg.type === 'reaction') {
      floatReaction(msg.playerId, msg.emoji);
    } else if (msg.type === 'left') {
      leaveScreen();
    }
  }

  // ---------- Entry screen: create or join ----------
  $('pvp-name').value = localStorage.getItem(NAME_KEY) || '';
  const myName = () => {
    const name = $('pvp-name').value.trim();
    localStorage.setItem(NAME_KEY, name);
    return name;
  };

  $('pvp-create').addEventListener('click', () => {
    $('pvp-entry-error').textContent = '';
    send({ type: 'create', name: myName() });
  });
  function join() {
    $('pvp-entry-error').textContent = '';
    send({ type: 'join', code: $('pvp-code-input').value, name: myName() });
  }
  $('pvp-join').addEventListener('click', join);
  $('pvp-code-input').addEventListener('input', e => { e.target.value = e.target.value.toUpperCase(); });
  $('pvp-code-input').addEventListener('keydown', e => { if (e.key === 'Enter') join(); });

  // An invite link (/?room=ABCDEF) opens this tab with the code filled in.
  const invited = new URLSearchParams(location.search).get('room');
  if (invited) {
    $('pvp-code-input').value = invited.toUpperCase().slice(0, 6);
    show('pvp');
  }

  function leaveScreen() {
    room = null;
    stopReveal();
    clearInterval(countdown);
    $('pvp-room').hidden = true;
    $('pvp-entry').hidden = false;
    $('pvp-error').textContent = '';
  }

  // ---------- Leaving (a forfeit mid-match, so it asks twice) ----------
  let leaveArmed = null;
  $('pvp-leave').addEventListener('click', () => {
    if (room.phase !== 'LOBBY' && !leaveArmed) {
      $('pvp-leave').textContent = 'Forfeit the match?';
      $('pvp-leave').classList.add('armed');
      leaveArmed = setTimeout(disarmLeave, 4000);
      return;
    }
    disarmLeave();
    send({ type: 'leave' });
  });
  function disarmLeave() {
    clearTimeout(leaveArmed);
    leaveArmed = null;
    $('pvp-leave').textContent = 'Leave';
    $('pvp-leave').classList.remove('armed');
  }

  // ---------- Invite link ----------
  const inviteLink = () => location.origin + '/?room=' + room.code;
  $('pvp-copy').addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText(inviteLink());
      $('pvp-copy').textContent = 'Copied!';
    } catch (e) {
      // Plain http on another computer's address isn't "secure", so the clipboard may be off:
      // select the link instead, ready for Ctrl/Cmd+C.
      $('pvp-invite').select();
      $('pvp-copy').textContent = 'Press Ctrl/Cmd+C';
    }
    setTimeout(() => { $('pvp-copy').textContent = 'Copy invite link'; }, 2000);
  });
  $('pvp-invite').addEventListener('focus', e => e.target.select());

  // ---------- Drawing the room ----------
  function render(before) {
    $('pvp-entry').hidden = true;
    $('pvp-room').hidden = false;
    $('pvp-code').textContent = room.code;
    $('pvp-invite').value = inviteLink();
    if (room.phase === 'LOBBY') disarmLeave();

    const was = before ? before.phase : null;
    const inMatch = room.phase !== 'LOBBY';
    $('pvp-lobby').hidden = inMatch;
    $('pvp-match').hidden = !inMatch;

    if (room.phase === 'LOBBY') {
      if (was && was !== 'LOBBY') { stopReveal(); clearFx(); }
      renderLobby();
    } else if (room.phase === 'ROLLING') {
      if (was !== 'ROLLING') startRolling();
      renderRolling();
    } else if (room.phase === 'REVEAL') {
      if (was !== 'REVEAL') playReveal(room.lastRound);
      else renderScore();   // someone left mid-reveal
    }
  }

  // ---------- Lobby ----------
  function renderLobby() {
    const host = room.hostId === me;
    $('pvp-error').textContent = '';

    $('pvp-modes').replaceChildren(...MODES.map(([id, label, short]) => {
      const b = el('button', 'pvp-choice');
      b.append(el('b', '', label), el('small', '', short));
      b.setAttribute('aria-pressed', String(room.mode === id));
      b.disabled = !host;
      b.addEventListener('click', () => send({ type: 'configure', mode: id, bestOf: room.bestOf }));
      return b;
    }));
    $('pvp-lengths').replaceChildren(...LENGTHS.map(n => {
      const b = el('button', 'pvp-choice small', String(n));
      b.setAttribute('aria-pressed', String(room.bestOf === n));
      b.disabled = !host;
      b.addEventListener('click', () => send({ type: 'configure', mode: room.mode, bestOf: n }));
      return b;
    }));
    $('pvp-rules').textContent = room.modeRules + ' First to win most of ' + room.bestOf
        + (room.bestOf === 1 ? ' round' : ' rounds') + ' takes the match.';

    $('pvp-players').replaceChildren(...room.players.map(p => {
      const li = el('li', 'pvp-chip');
      li.dataset.id = p.id;
      li.append(el('span', '', p.name));
      if (p.id === room.hostId) li.append(el('span', 'tag', 'HOST'));
      if (p.id === me) li.append(el('span', 'tag you', 'YOU'));
      if (p.matchesWon) li.append(el('span', 'series', '🏆 ' + p.matchesWon));
      return li;
    }));

    const enough = room.players.length >= 2;
    $('pvp-start').hidden = !host;
    $('pvp-start').disabled = !enough;
    $('pvp-start').textContent = room.lastMatch ? 'Rematch' : 'Start match';
    const hostName = player(room.hostId)?.name || 'the host';
    $('pvp-wait').textContent = !enough ? 'Waiting for someone to join... share the code ' + room.code + '.'
        : host ? '' : 'Waiting for ' + hostName + ' to start' + (room.lastMatch ? ' a rematch...' : '...');

    renderResult();
  }

  $('pvp-start').addEventListener('click', () => {
    wakeAudio();
    send({ type: 'start' });
  });

  /** The last match: a podium (or the duel's winner) and how it ended. */
  function renderResult() {
    const box = $('pvp-result');
    const match = room.lastMatch;
    box.hidden = !match;
    if (!match) return box.replaceChildren();
    const mine = player(me)?.name;
    const head = el('h3', '', match.winner === mine ? 'You win the match! 🏆' : match.winner + ' wins the match!');
    const parts = [head];
    if (match.forfeitBy) parts.push(el('p', 'muted', match.forfeitBy + ' left, so the match ended by forfeit.'));

    // Podium order: 2nd, 1st, 3rd. Then everyone else in a line below.
    const top = match.standings.slice(0, 3);
    const podium = el('div', 'pvp-podium');
    for (const place of [1, 0, 2]) {
      const s = top[place];
      if (!s) continue;
      const step = el('div', 'step p' + (place + 1));
      step.append(el('b', '', s.name), el('small', '', s.wins + (s.wins === 1 ? ' round' : ' rounds')),
                  el('span', 'block', ['🥇', '🥈', '🥉'][place]));
      podium.append(step);
    }
    parts.push(podium);
    const rest = match.standings.slice(3);
    if (rest.length) {
      parts.push(el('p', 'muted', rest.map((s, i) => (i + 4) + '. ' + s.name + ' (' + s.wins + ')').join(' · ')));
    }
    box.replaceChildren(...parts);
  }

  // ---------- A round: rolling ----------
  function startRolling() {
    stopReveal();
    clearFx();
    landed = true;
    $('pvp-notice').textContent = '';
    $('pvp-notice').className = '';
    clearInterval(countdown);
    countdown = setInterval(tickCountdown, 200);
  }

  function roundTitle() {
    const word = room.suddenDeath ? 'Sudden death · round ' : 'Round ';
    return room.modeLabel + ' · ' + word + room.round + ' · best of ' + room.bestOf;
  }

  function renderRolling() {
    $('pvp-round').textContent = roundTitle();
    $('pvp-round').classList.toggle('sudden', room.suddenDeath);
    renderScore();
    renderBounty();

    // One waiting card per player: a tick once they've rolled (the roll itself stays secret).
    const cards = $('pvp-cards');
    cards.className = room.players.length === 2 ? 'duel' : '';
    cards.replaceChildren(...room.players.map(p => {
      const card = makeCard(p.id, p.name);
      card.classList.add('waiting');
      if (!p.contender) card.classList.add('sitting');
      card.querySelector('.fx-number').textContent = !p.contender ? 'sits out' : p.rolled ? '✓' : '?';
      card.querySelector('.fx-badge').textContent = !p.contender ? '' : p.rolled ? 'Rolled' : 'Waiting';
      return card;
    }));

    const mine = player(me);
    const button = $('pvp-roll');
    button.disabled = !mine?.contender || mine.rolled;
    button.textContent = !mine?.contender ? 'Sitting this one out' : mine.rolled ? 'Rolled ✓' : 'Roll!';
    const contenders = room.players.filter(p => p.contender);
    $('pvp-status').textContent = room.suddenDeath
        ? 'Exact tie! ' + contenders.map(p => p.name).join(' and ') + ' roll again for the round.'
        : mine?.rolled ? 'Waiting for the others...' : '';
    tickCountdown();
  }

  function tickCountdown() {
    if (!room || room.phase !== 'ROLLING') {
      $('pvp-bar').style.width = '0%';
      $('pvp-timer-text').textContent = '';
      return clearInterval(countdown);
    }
    const left = Math.max(0, room.deadline - serverNow());
    $('pvp-bar').style.width = (100 * left / 15000) + '%';
    $('pvp-bar').classList.toggle('low', left < 5000);
    $('pvp-timer-text').textContent = 'Auto-roll in ' + Math.ceil(left / 1000) + 's';
  }

  $('pvp-roll').addEventListener('click', () => {
    wakeAudio();
    $('pvp-roll').disabled = true;   // the next state confirms it
    send({ type: 'roll' });
  });

  function renderBounty() {
    const box = $('pvp-bounty');
    const b = room.bounty;
    box.hidden = !b;
    if (!b) return;
    const name = el('b', '', '🎯 Bounty: ' + b.name);
    name.style.color = colors[b.tier];
    box.replaceChildren(name, el('small', '', b.description + ' · ' + oneIn(b.oneIn)));
  }

  /** Each player's round wins. While the cards spin, the newest win isn't shown yet. */
  function renderScore() {
    const r = room.lastRound;
    const hideWin = !landed && r && !r.tie ? r.winnerIds[0] : null;
    const duel = room.players.length === 2;
    const needed = Math.floor(room.bestOf / 2) + 1;
    $('pvp-score').replaceChildren(...room.players.map(p => {
      const wins = p.wins - (p.id === hideWin ? 1 : 0);
      const chip = el('div', 'pvp-chip');
      chip.dataset.id = p.id;
      chip.append(el('span', '', p.name + (p.id === me ? ' (you)' : '')));
      if (duel) {
        const pips = el('span', 'pips');
        for (let i = 0; i < needed; i++) pips.append(el('i', i < wins ? 'on' : ''));
        chip.append(pips);
      } else {
        chip.append(el('b', '', String(wins)));
      }
      return chip;
    }));
  }

  // ---------- Cards ----------
  function makeCard(id, name) {
    const card = el('article', 'pvp-card fx-card');
    card.dataset.id = id;
    const who = el('div', 'who', name);
    if (id === me) who.append(el('span', 'tag you', 'YOU'));
    card.append(who, el('span', 'fx-badge'), el('div', 'fx-number'),
                el('div', 'pts after'), el('div', 'best after'), el('div', 'extra after'));
    return card;
  }

  /**
   * Builds spinning reels for a number, like the solo card. Returns the reels to lock later,
   * each with its place value (6 for millions ... 0 for ones, -1 and -2 for the decimals).
   */
  function spinNumber(target, display) {
    const strips = [];
    const whole = display.split('.')[0].replace(/\D/g, '').length;   // digits before the point
    let seen = 0;
    target.replaceChildren(...[...display].map(ch => {
      if (!/\d/.test(ch)) return document.createTextNode(ch);
      const reel = el('span', 'reel');
      const strip = el('span', 'strip spin');
      for (const d of '01234567890') strip.append(el('span', '', d));
      strip.style.animationDelay = (-Math.random() * 0.32) + 's';
      strips.push({ strip, digit: Number(ch), place: whole - 1 - seen++ });
      reel.append(strip);
      return reel;
    }));
    return strips;
  }

  function lock({ strip, digit }) {
    const here = getComputedStyle(strip).transform;
    strip.classList.remove('spin');
    strip.style.transform = here;
    void strip.offsetWidth;
    strip.classList.add('lock');
    strip.style.transform = 'translateY(' + (-1.15 * digit) + 'em)';
  }

  function fillCard(card, view) {
    const roll = view.roll;
    const tierIndex = TIERS.indexOf(roll.tier);
    card.style.setProperty('--tier', colorOf(roll.tier));
    card.style.setProperty('--glow', tierIndex <= 0 ? '0px' : (4 + strength(roll.tier) * 2) + 'px');
    const badge = card.querySelector('.fx-badge');
    badge.textContent = roll.tier;
    badge.style.color = darkBadge(roll.tier) ? '#e8eaed' : '';
    card.querySelector('.fx-number').textContent = roll.display;
    card.querySelector('.pts').textContent = rollPointsText(roll.points);
    const best = roll.matches[0];
    card.querySelector('.best').textContent = best ? '★ ' + best.name : '';
    card.querySelector('.best').title = best ? best.description : '';
    card.querySelector('.extra').textContent = view.bountyHit ? '🎯 Bounty hit!' : oddsOf(roll);
    card.classList.toggle('hit', view.bountyHit);
  }

  // ---------- A round: the reveal ----------
  function stopReveal() {
    revealTimers.forEach(clearTimeout);
    revealTimers = [];
  }

  /**
   * The reveal, in three acts:
   *  1. Every card spins, and the digits lock in step, place by place: everyone's hundred-thousands,
   *     then everyone's ten-thousands, down to the hundredths. A round with a rare roll
   *     in it spins longer (the server picks the length), without saying whose it is.
   *  2. The numbers are all showing, but not what they score. The cards open one at a time,
   *     the worst roll for this mode first (the server picks the order).
   *  3. The winners open last, together: WIN stamp, the score, and the winner's tier effect.
   */
  function playReveal(round) {
    stopReveal();
    clearFx();
    clearInterval(countdown);
    tickCountdown();
    landed = false;
    renderScore();
    renderBounty();
    $('pvp-round').textContent = roundTitle();
    $('pvp-roll').disabled = true;
    $('pvp-roll').textContent = 'Revealing...';
    $('pvp-status').textContent = '';
    const notice = $('pvp-notice');
    const longSpin = round.spinMillis > SPIN_MS;
    notice.textContent = longSpin ? '✨ Something rare is in this round...' : '';
    notice.className = longSpin ? 'hint' : '';

    const cards = $('pvp-cards');
    cards.className = round.rolls.length === 2 ? 'duel' : '';
    const byId = new Map();
    for (const view of round.rolls) {
      const card = makeCard(view.playerId, view.name);
      card.classList.add('spinning');
      const strips = spinNumber(card.querySelector('.fx-number'), view.roll.display);
      byId.set(view.playerId, { card, view, strips });
    }
    cards.replaceChildren(...round.rolls.map(v => byId.get(v.playerId).card));

    // Act 1: one beat per place value, from hundred-thousands (5) to hundredths (-2): 8 beats.
    const beat = round.spinMillis / (TOP_PLACE + 3);
    for (const { strips } of byId.values()) {
      for (const s of strips) later(beat * (TOP_PLACE - Math.min(s.place, TOP_PLACE) + 1), () => lock(s));
    }
    later(round.spinMillis + SETTLE_MS, () => {
      for (const { card } of byId.values()) card.classList.replace('spinning', 'closed');
      if (longSpin) notice.textContent = '';
    });

    // Act 2: the losing cards open one by one, worst first.
    const winners = new Set(round.winnerIds);
    const losers = round.revealOrder.filter(id => !winners.has(id));
    const start = round.spinMillis + SETTLE_MS;
    losers.forEach((id, k) => later(start + k * round.flipMillis, () => {
      const entry = byId.get(id);
      openCard(entry);
      entry.card.classList.add('lost');
    }));

    // Act 3: the winners, together.
    later(start + losers.length * round.flipMillis, () => crown(round, byId, winners));
  }

  /** Opens one card: its tier, points and categories show, with a flip. */
  function openCard({ card, view }) {
    card.classList.remove('spinning', 'closed');
    fillCard(card, view);
    card.classList.add('flip');
    // My roll counts everywhere: collection, history (marked PvP), records and totals.
    if (view.playerId === me) {
      const newIds = record(view.roll);
      remember(view.roll, true);
      updateTotals();
      if (newIds.length) {
        card.querySelector('.best').append(el('span', 'new', newIds.length === 1 ? 'NEW' : newIds.length + ' NEW'));
      }
    }
  }

  function crown(round, byId, winners) {
    landed = true;
    renderScore();
    let winnerCard = null;
    for (const id of winners) {
      const entry = byId.get(id);
      openCard(entry);
      entry.card.classList.add('won');
      entry.card.append(el('div', 'pvp-stamp' + (round.tie ? ' tie' : ''), round.tie ? 'TIE' : 'WIN'));
      winnerCard = entry.card;
    }

    const names = round.rolls.filter(v => winners.has(v.playerId)).map(v => v.name);
    const notice = $('pvp-notice');
    if (round.tie) {
      notice.textContent = 'Exact tie between ' + names.join(' and ') + '! Sudden death...';
      notice.className = 'tie';
      return;
    }
    const win = round.rolls.find(v => v.playerId === round.winnerIds[0]);
    notice.textContent = (win.playerId === me ? 'You take' : win.name + ' takes')
        + (round.suddenDeath ? ' the sudden death' : ' round ' + round.number)
        + (win.bountyHit ? ' with the bounty! 🎯' : '!');
    notice.className = win.playerId === me ? 'me' : '';
    if (onPvpTab()) cheer(winnerCard, win.roll);
  }

  /** The winner's tier effect, on their card: the same effects and sounds as solo rolls. */
  function cheer(card, roll) {
    fxTarget = card;   // effects.js plays on this card until the next clearFx()
    playSound(roll.tier);
    if (reducedMotion) return;
    const tierIndex = TIERS.indexOf(roll.tier);
    if (!roll.bad && tierIndex >= TIERS.indexOf('Epic')) {
      const step = strength(roll.tier) - strength('Epic');   // Epic 0 ... Mythic 8
      burst(colors[roll.tier], Math.round(stepValue([16, 22, 30, 40, 52, 68, 88, 110, 140], step)), 0.7 + step * 0.1, roll.tier === 'Mythic');
    }
    if (!roll.bad && tierIndex >= TIERS.indexOf('Fabled')) banner(roll.tier, roll.tier === 'Mythic');
    tierEffect(roll);
  }

  // ---------- Reactions ----------
  $('pvp-reactions').replaceChildren(...EMOJI.map(emoji => {
    const b = el('button', 'pvp-react', emoji);
    b.title = 'React';
    b.addEventListener('click', () => send({ type: 'react', emoji }));
    return b;
  }));

  /** An emoji floats up from the player's name, wherever it shows now. */
  function floatReaction(playerId, emoji) {
    const anchor = [...document.querySelectorAll('#pvp-room [data-id]')]
        .find(e => e.dataset.id === playerId && e.offsetParent !== null);
    if (!anchor) return;
    const bubble = el('span', 'pvp-float', emoji);
    bubble.style.left = (20 + Math.random() * 60) + '%';
    bubble.addEventListener('animationend', () => bubble.remove());
    anchor.append(bubble);
  }
})();
