/* RPPGuy: the subs' stick figures (2026-12-01, by request).
 *
 * One file for both places they're drawn:
 *  - the stream overlay: Stream Assets\HTML Files\rpp_guy.js, loaded by
 *    RobPaasPoker_Alerts.html before rpp_games.js (which decides who is on
 *    and how big);
 *  - robpaaspoker.com/guy, where a sub dresses theirs: a copy at
 *    C:\StreamScripts\road-to-100k\guy\rpp_guy.js. Edit this one, then copy it
 *    over and push the site.
 *
 * A figure is a drawn face on a stick body. The face is built from parts
 * (skin, eyes, brows + their colour, mouth, glasses, facial hair + its
 * colour, scar); no ring round the head (by request, 2026-12-02);
 * Twitch pictures and uploaded photos were dropped by request (2026-12-02),
 * and someone who never made a face gets one picked from their name. A look
 * from the guys Worker (see sanitize) colours the body and the name and adds a
 * hat, pants, shoes and a move. The Worker (C:\StreamScripts\guys-relay)
 * checks looks against the same lists: keep the keys in step.
 *
 * Stage runs figures in an area: running, stopping, waving, jumping, each
 * one's move loaded every 2 minutes or so (used when they next run into someone,
 * who stops for it; a sub who never picked a move gets one from their name,
 * see nameMove), and anyone a move connects with goes
 * flying (farther the bigger the hitter is than them), lands, lies dazed and
 * gets up.
 */
(function (root) {
  'use strict';
  const SVGNS = 'http://www.w3.org/2000/svg';
  // In head diameters. PIVOT: where a figure turns when it flips or tumbles.
  const BODY = { neck: 1.05, shoulder: 0.08, torso: 0.42, thigh: 0.33, shin: 0.33, upper: 0.3, fore: 0.3, wide: 1.6 };
  const LEGS = BODY.torso + BODY.thigh + BODY.shin;
  const PIVOT = 1.3;
  // The head is drawn at 70% of the head diameter the body is measured in
  // (2026-12-02, by request: heads 30% smaller), its bottom where it was, so
  // the body and every move keep their size. 2026-12-06, by request: 20%
  // smaller again (0.7 -> 0.56).
  const HEAD = 0.56;

  const COLORS = {
    gold: ['Gold', '#C9A84C'], cream: ['Cream', '#E8E2D6'], red: ['Red', '#E0483E'],
    orange: ['Orange', '#F08A24'], yellow: ['Yellow', '#F2D03B'], green: ['Green', '#4CC26A'],
    teal: ['Teal', '#2EC4B6'], blue: ['Blue', '#4A90E2'], purple: ['Purple', '#9B5DE5'],
    pink: ['Pink', '#F15BB5'], silver: ['Silver', '#A8B0B8'], black: ['Black', '#262626'],
    white: ['White', '#FFFFFF'],
  };
  // Skin tones for a drawn face (any colour above works too).
  const SKINS = { peach: ['Peach', '#F5CBA7'], tan: ['Tan', '#D9A066'], brown: ['Brown', '#A0673A'], deep: ['Deep', '#5C3A21'] };
  // The face, in parts (2026-12-02). HAIR colours the brows and facial hair.
  const HAIR = { black: ['Black', '#1E1A17'], brown: ['Brown', '#5A3A22'], blonde: ['Blonde', '#E2B85C'],
    ginger: ['Ginger', '#C4622D'], grey: ['Grey', '#9A9A9A'], white: ['White', '#F2EFE8'] };
  const EYES = { dots: 'Dots', wide: 'Wide', happy: 'Happy', sleepy: 'Sleepy', wink: 'Wink', hearts: 'Hearts', ko: 'Knocked out' };
  const BROWS = { none: 'None', flat: 'Flat', raised: 'Raised', angry: 'Angry', worried: 'Worried', uni: 'Unibrow' };
  const MOUTHS = { smile: 'Smile', grin: 'Grin', open: 'Shocked', flat: 'Flat', frown: 'Frown', tongue: 'Tongue out', smirk: 'Smirk' };
  const GLASSES = { none: 'None', shades: 'Shades', glasses: 'Glasses', monocle: 'Monocle', patch: 'Eye patch' };
  const BEARDS = { none: 'None', mustache: 'Mustache', handlebar: 'Handlebar', goatee: 'Goatee', beard: 'Beard' };
  // Scars replaced the cheeks (blush, freckles) by request, 2026-12-02.
  // The head: their Twitch picture (everyone starts with it, by request
  // 2026-12-02) or a face built from the parts below.
  const HEADS = { twitch: 'Twitch picture', face: 'Drawn face' };
  const SCARS = { none: 'None', eye: 'Eye scar', cheek: 'Cheek scar', cross: 'Cross scar' };
  // The whole faces offered before 2026-12-02 ("head"), as parts.
  const FROM_HEAD = { smile: { eyes: 'dots', mouth: 'smile' }, grin: { eyes: 'dots', mouth: 'grin' },
    cool: { eyes: 'dots', glasses: 'shades', mouth: 'smirk' }, wink: { eyes: 'wink', mouth: 'smile' },
    angry: { eyes: 'dots', brows: 'angry', mouth: 'frown' }, shocked: { eyes: 'wide', brows: 'raised', mouth: 'open' },
    sleepy: { eyes: 'sleepy', mouth: 'flat' }, silly: { eyes: 'dots', mouth: 'tongue' } };
  const HATS = { none: 'No hat', cap: 'Cap', cowboy: 'Cowboy hat', tophat: 'Top hat', beanie: 'Beanie',
    party: 'Party hat', wizard: 'Wizard hat', headband: 'Headband', viking: 'Viking helmet',
    santa: 'Santa hat', pirate: 'Pirate hat', chef: 'Chef hat', propeller: 'Propeller cap',
    catears: 'Cat ears', halo: 'Halo', beret: 'Beret', grad: 'Grad cap' };
  // Tops were taken out by request (2026-12-02: they didn't look right). The
  // drawing for them (tshirt tank jersey vest jacket suit hoodie dress cape)
  // is still in create() should they come back; only this list offers them.
  const TOPS = { none: 'Nothing' };
  const PANTS = { none: 'Nothing', pants: 'Pants', shorts: 'Shorts' };
  const SHOES = { none: 'Nothing', sneakers: 'Sneakers', boots: 'Boots' };
  // Double jump left the list by request (2026-12-02: too like the ground
  // pound); old looks with it get the pound. MOVE still has it: a guy
  // dropping in lands with it.
  // No "None" since 2026-12-02 (by request): everyone has a move, and a look
  // with none (or a saved None) gets one picked from their name (nameMove).
  const MOVES = { kick: 'Karate kick', spinkick: 'Spin kick', punch: 'Fire punch',
    uppercut: 'Uppercut', pound: 'Ground pound', slide: 'Power slide', climb: 'Wall cannonball',
    fetal: 'Fetal position' };
  // How far each hat reaches above the head, so the badge clears it.
  const HAT_UP = { none: 0, cap: 0.06, cowboy: 0.2, tophat: 0.55, beanie: 0.2, party: 0.65, wizard: 0.8,
    headband: 0, viking: 0.3, santa: 0.25, pirate: 0.15, chef: 0.6, propeller: 0.25, catears: 0.2,
    halo: 0.35, beret: 0.1, grad: 0.2 };

  const HAT_CUT = { cap: 0.34, cowboy: 0.2, tophat: 0.16, beanie: 0.3, wizard: 0.2, viking: 0.3, santa: 0.3,
    pirate: 0.2, chef: 0.24, propeller: 0.34, beret: 0.2, grad: 0.08 };

  // The Worker runs the same checks (keep them in step). "outfit" was the one
  // hat-and-top colour before 2026-12-02: old looks get it for both. auto: no
  // face was ever made (a new account, an old Twitch-picture or photo head, or
  // no look at all), so create() picks one from their name.
  function sanitize(l) {
    l = l || {};
    const col = (v, d) => COLORS[v] ? v : d;
    const pick = (list, v, d) => list[v] ? v : d;
    const old = COLORS[l.outfit] ? l.outfit : 'red';
    const was = FROM_HEAD[l.head] || {};
    const auto = l.auto === true || (!EYES[l.eyes] && !FROM_HEAD[l.head]);
    return { color: col(l.color, ''), text: col(l.text, ''),
      head: l.head === 'face' ? 'face' : l.head === 'twitch' || l.head === 'photo' || auto ? 'twitch' : 'face',
      skin: SKINS[l.skin] || COLORS[l.skin] ? l.skin : 'peach',
      eyes: pick(EYES, l.eyes, was.eyes || 'dots'), brows: pick(BROWS, l.brows, was.brows || 'none'),
      mouth: pick(MOUTHS, l.mouth, was.mouth || 'smile'), glasses: pick(GLASSES, l.glasses, was.glasses || 'none'),
      beard: pick(BEARDS, l.beard, 'none'), scar: pick(SCARS, l.scar, 'none'), hair: pick(HAIR, l.hair, 'brown'),
      beardColor: pick(HAIR, l.beardColor, pick(HAIR, l.hair, 'brown')),
      auto,
      hat: HATS[l.hat] ? l.hat : 'none', hatColor: col(l.hatColor, old),
      top: TOPS[l.top] ? l.top : 'none', topColor: col(l.topColor, old),
      pants: PANTS[l.pants] ? l.pants : 'none', pantsColor: col(l.pantsColor, 'blue'),
      shoes: SHOES[l.shoes] ? l.shoes : 'none', shoesColor: col(l.shoesColor, 'black'),
      move: MOVES[l.move] ? l.move : l.move === 'doublejump' ? 'pound' : 'none',
      style: STYLES[l.style] ? l.style : '', stats: cleanStats(l.stats) };
  }
  function shade(hex, f) {
    const n = parseInt(hex.slice(1), 16);
    return '#' + [n >> 16, (n >> 8) & 255, n & 255]
      .map(v => Math.min(255, Math.round(v * f)).toString(16).padStart(2, '0')).join('');
  }
  function isDark(hex) {
    const n = parseInt(hex.slice(1), 16);
    return 0.299 * (n >> 16) + 0.587 * ((n >> 8) & 255) + 0.114 * (n & 255) < 70;
  }
  function rand() {
    const a = new Uint32Array(1); crypto.getRandomValues(a); return a[0] / 4294967296;
  }
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const ease = k => k < 0.5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2;

  // ── poses ──────────────────────────────────────────────────────────────────
  // Angles in radians from straight down, positive = the way they face.
  // A = the near arm and leg, B = the far ones; k = knee bend, f = forearm.
  function runPose(ph) {
    const s = Math.sin(ph), c = Math.cos(ph);
    return { lean: 0.2,
      tA: 0.75 * s, kA: 0.25 + 1.3 * Math.max(0, c), tB: -0.75 * s, kB: 0.25 + 1.3 * Math.max(0, -c),
      uA: -0.7 * s, fA: 1.35 - 0.7 * s, uB: 0.7 * s, fB: 1.35 + 0.7 * s };
  }
  function idlePose(t, wave) {
    const b = Math.sin(t / 600) * 0.05;
    return { lean: 0, tA: 0.2, kA: 0.04, tB: -0.2, kB: 0.04,
      uA: wave ? 1.3 : 0.4 + b, fA: wave ? 2.75 + 0.4 * Math.sin(t / 95) : 0.25 + b,
      uB: -0.4 - b, fB: -0.25 - b };
  }
  const JUMP = { lean: 0.05, tA: 1.05, kA: 1.75, tB: 0.6, kB: 1.5, uA: 1.75, fA: 2.2, uB: -1.75, fB: -2.2 };
  function flyPose(ph) {
    const p = runPose(ph), w = Math.sin(ph * 0.7) * 0.35;
    return Object.assign(p, { uA: 1.65 + w, fA: 2.2 + w, uB: -1.65 - w, fB: -2.2 - w });
  }
  // Hand over hand up a wall they face: arms up in turn, knees up in turn.
  function climbPose(ph) {
    const s = Math.sin(ph);
    return { lean: 0.05,
      tA: 0.9 + 0.5 * Math.max(0, -s), kA: 0.9 + 0.8 * Math.max(0, -s),
      tB: 0.9 + 0.5 * Math.max(0, s), kB: 0.9 + 0.8 * Math.max(0, s),
      uA: 2.2 + 0.25 * s, fA: 2.5 + 0.25 * s, uB: 2.2 - 0.25 * s, fB: 2.5 - 0.25 * s };
  }
  function mix(a, b, k) { const o = {}; for (const n in a) o[n] = a[n] + (b[n] - a[n]) * k; return o; }

  // ── moves ──────────────────────────────────────────────────────────────────
  // ms: how long; hit: the part of it that connects; reach: where, in the
  // mover's head diameters ahead of their middle; power: how hard.
  const MOVE = {
    kick:       { ms: 1150, hit: [0.26, 0.6],  reach: [0.1, 1.15], power: 1,   go: 0.7 },
    doublejump: { ms: 1400, hit: [0.3, 0.75],  reach: [-0.5, 0.7], power: 0.8, go: 1, both: true },
    // both: knocks away from them whichever side; up/side scale the launch.
    spinkick:   { ms: 1300, hit: [0.22, 0.72], reach: [-1.15, 1.15], power: 1.1, go: 0.8, both: true },
    uppercut:   { ms: 1250, hit: [0.36, 0.6],  reach: [0.05, 1.1], power: 1.2, go: 0.75, up: 1.6, side: 0.4 },
    pound:      { ms: 1600, hit: [0.6, 0.76],  reach: [-1.7, 1.7], power: 1.15, go: 1, both: true },
    punch:      { ms: 1700, hit: [0.46, 0.68], reach: [0.1, 1.35], power: 1.5, go: 1.8 },
    slide:      { ms: 1500, hit: [0.05, 0.85], reach: [0, 1.05],   power: 1.1, go: 2.2 },
    // Fetal position (2026-12-02, by request): sits hugging its knees and
    // rocks for 2 s (5 s until 2026-12-02 late, his ask), then explodes (FETAL_R
    // guy heights, no damage to itself). calm: goes off wherever it is.
    fetal:      { ms: 2000, hit: [2, 2],       reach: [0, 0],      power: 0,   go: 0, calm: true },
    // Wall cannonball (2026-12-02, by request; the key stays "climb", saved
    // looks use it): runs to the nearer side wall, climbs a quarter of the way up,
    // kicks off it, tucks into a spinning ball and lands with a splash that
    // knocks everyone within BALL_R guy heights flying (it cost the
    // cannonballer 1 health until 2026-12-02 late; no longer, his ask). Stage runs it (wallGo, climb, ball), not movePose.
    climb:      { ms: 0,    hit: [2, 2],       reach: [0, 0],      power: 0,   go: 0, calm: true, wall: true },
    // The splash's knock (never played as a move).
    splash:     { ms: 0,    hit: [2, 2],       reach: [0, 0],      power: 0.95, go: 0, calm: true, both: true, up: 1.2 },
  };
  // Blasts (2026-12-02 night, his ask): the same size for everyone, a half
  // circle over where it goes off, measured in a first-month guy's height
  // (BLAST_UNIT, overlay px): the fetal blast 3 of them, the cannonball half
  // as big again. Each blast point adds 25% of that, no cap. Until then they
  // were a flat band, SPLASH 13.5 and BLAST 7 of the blaster's own head
  // sizes, which grew with his months.
  // The cannonball's halved (4.5 to 2.25, 2026-12-03, his ask), so it's
  // smaller than the fetal blast now. Doubled back to 4.5 the same night
  // (his ask: "too small", once the climb was a quarter of the way up).
  const BLAST_UNIT = 44, FETAL_R = 3, BALL_R = 4.5, BLAST_PT = 0.25;

  // Stat points (2026-12-02 night, his ask). Everyone starts the same: 3
  // health and 1 in everything else; each month subbed past the first gives
  // 2 points to spend at /guy (Stats tab, + and -). look.stats holds how
  // many of each were bought. Health +1 for 1 point; attack +1 damage for 4
  // (2 until the shield came in: nothing counters it now); shield +0.5 s for
  // 1; blast +25% for 1; speed +20% run and +10% jump for 1 (SPD_RUN /
  // SPD_JUMP). Size no longer adds damage, only knockback. The shield was
  // Defense (each point past the first took 1 off every hit) until later the
  // same night, his ask; its saved key stays 'def'.
  const STATS = [
    { k: 'hp', name: 'Health', cost: 1 },
    { k: 'atk', name: 'Attack', cost: 4 },
    { k: 'def', name: 'Shield', cost: 1 },
    { k: 'blast', name: 'Blast radius', cost: 1 },
    { k: 'spd', name: 'Speed', cost: 1 },
  ];
  const statPoints = months => 2 * (Math.max(1, Math.floor(+months || 1)) - 1);
  function cleanStats(v) {
    const o = {};
    STATS.forEach(d => { const n = Math.floor(+(v && v[d.k]) || 0); o[d.k] = Math.max(0, Math.min(500, n)); });
    return o;
  }
  // What a guy fights with: bought points beyond what his months give (his
  // months went down, or a follower) come off from the bottom of the list up.
  function statsFor(look, months) {
    const b = cleanStats(look && look.stats), pts = statPoints(months);
    let spent = STATS.reduce((a, d) => a + b[d.k] * d.cost, 0);
    for (let i = STATS.length - 1; i >= 0 && spent > pts; i--) {
      const d = STATS[i];
      while (b[d.k] > 0 && spent > pts) { b[d.k]--; spent -= d.cost; }
    }
    return { maxHp: 3 + b.hp, atk: 1 + b.atk, shd: b.def, blast: b.blast, spd: b.spd, bought: b, spent, points: pts };
  }
  // Points not spent at /guy go to random stats where the guy fights
  // (2026-12-03, his ask: a 5-month sub who never opened the Stats tab fought
  // like a first-month one). Spent points stay as bought; only what's left is
  // drawn, one stat at a time from those it can still afford, weighted 1/cost
  // so every stat gets about the same share of points (attack at 4 would
  // otherwise eat half). Seeded by login alone, so the overlay, Play and every
  // other screen give a guy the same build, a reload doesn't reshuffle it, and
  // another month's 2 points add to it rather than redrawing it. The /guy
  // Stats tab and its preview show only what was bought (no seed).
  function seedRand(seed) {
    let h = 2166136261;
    const str = String(seed).toLowerCase();
    for (let i = 0; i < str.length; i++) h = Math.imul(h ^ str.charCodeAt(i), 16777619);
    return () => {
      h = (h + 0x6D2B79F5) | 0;
      let t = Math.imul(h ^ (h >>> 15), 1 | h);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  function autoSpend(f, seed) {
    const b = Object.assign({}, f.bought), rnd = seedRand(seed);
    let left = f.points - f.spent;
    for (;;) {
      const can = STATS.filter(d => d.cost <= left);
      if (!can.length) break;
      let r = rnd() * can.reduce((a, d) => a + 1 / d.cost, 0), d = can[can.length - 1];
      for (const c of can) { r -= 1 / c.cost; if (r < 0) { d = c; break; } }
      b[d.k]++; left -= d.cost;
    }
    return { maxHp: 3 + b.hp, atk: 1 + b.atk, shd: b.def, blast: b.blast, spd: b.spd };
  }
  // In the fetal position nothing can hit you until it goes off (2026-12-02,
  // by request): no knock, no damage, not picked as a target. guard: the
  // same for a figure another screen runs (its snapshot says so, 'G').
  // The shield (2026-12-02 night, his ask): Ctrl in Play, a bubble that
  // stops every knock and all damage for SHIELD_MS plus SHIELD_PT a shield
  // point, then SHIELD_EVERY from when it went up before it goes up again:
  // 10 s since 2026-12-03 (his ask: double a Play attack's 5 s; it was 5 s).
  // The computer's guys put it up now and then when someone swings at them.
  // shieldUp: s.shieldUntil here, s.shieldOn for another screen's ('S').
  const SHIELD_MS = 1000, SHIELD_PT = 500, SHIELD_EVERY = 10000;
  const shieldUp = b => !!(b.shieldOn || (b.shieldUntil && b.shieldUntil > Date.now()));
  // safeUntil: SAFE_MS after landing from a knock nothing can hit them
  // (2026-12-03, his ask: they were hit again while still lying there).
  const SAFE_MS = 500;
  const shielded = b => !!(b.guard || (b.move && b.move.name === 'fetal') || shieldUp(b) || (b.safeUntil && b.safeUntil > Date.now()));
  // How high their feet are: a climber's s.air is 0 and the climb carries the
  // height (a remote climber's snapshot sends it as air).
  const hOf = b => (b.climb && b.climb.h != null ? b.climb.h : (b.air || 0));
  // The room on the overlay (4K px): the table area, its floor the top of the
  // bottom bar, and the platforms over it (2026-12-02, by request: a couple to
  // jump onto, for the robpaaspoker.com/guy/play game). h: height of the top
  // above the floor. jumpH: how high a jump goes. Same night, his ask ("far
  // too large"): six small ones spread evenly across, all low (60), and the
  // jump a third of the first one's 260, just enough to get up. Then half as
  // long (100 px: about 1.5 first-month guys, who are 44 tall and ~70 wide)
  // and a third as thick (5 px). The overlay and the play page both use this,
  // so the two stay the same room.
  // Later the same night (his ask, on stream too): a ladder up each side to
  // the top of the overlay and a row of platforms across the top, so you can
  // climb all the way up and jump across. The play page shows less than the
  // whole room and pans up as you climb. Rungs are LADDER_STEP apart (a full
  // jump rises ~82: the next rung, not the one after) and zig-zag between
  // two columns. Then (his asks): rungs half as long (RUNG_W 50), the two
  // columns a third as far apart (centres COL_STEP 37 apart, so they overlap
  // a little) and almost against the wall (WALL_GAP). A guy too wide to get
  // his middle over them stands on them while pressed against that wall
  // (_floor). The top row keeps the spacing he liked (~100 px gaps, 100 px
  // platforms; a running jump carries ~170) and starts that far from the top
  // rung, which is on the inner column.
  const LADDER_STEP = 69, LADDER_RUNGS = 27, RUNG_W = 50, COL_STEP = 37, WALL_GAP = 5, TOP_ROW = 12, DROP_LAND = 100;
  const ARENA = (function () {
    const L = 980, R = 3660;
    const P = [{ left: 1241, right: 1341, h: 60 }, { left: 1653, right: 1753, h: 60 },
      { left: 2064, right: 2164, h: 60 }, { left: 2476, right: 2576, h: 60 },
      { left: 2887, right: 2987, h: 60 }, { left: 3299, right: 3399, h: 60 }];
    const outL = L + WALL_GAP, inL = outL + COL_STEP;
    for (let k = 1; k <= LADDER_RUNGS; k++) {
      const h = k * LADDER_STEP, l = k % 2 ? inL : outL;
      P.push({ left: l, right: l + RUNG_W, h });
      P.push({ left: R - (l - L) - RUNG_W, right: R - (l - L), h });
    }
    const topH = LADDER_RUNGS * LADDER_STEP, from = inL + RUNG_W, to = R - (inL - L) - RUNG_W;
    const gap = (to - from - TOP_ROW * 100) / (TOP_ROW + 1);
    for (let i = 0; i < TOP_ROW; i++) {
      const l = Math.round(from + gap + i * (100 + gap));
      P.push({ left: l, right: l + 100, h: topH });
    }
    return { left: 980, right: 3660, ground: 2020, jumpH: 87, platforms: P };
  })();
  // A pose's numbers, in the order a snapshot sends them.
  const NET_P = ['lean', 'tA', 'kA', 'tB', 'kB', 'uA', 'fA', 'uB', 'fB'];
  // Remote guys are drawn this far behind their newest update, between two.
  const NET_LAG = 140;
  const CHAMBER = { lean: -0.1, tA: 1.5, kA: 2.2, tB: -0.05, kB: 0.15, uA: 0.9, fA: 2.4, uB: 0.5, fB: 2.0 };
  const KICK = { lean: -0.45, tA: 1.75, kA: 0, tB: -0.15, kB: 0.05, uA: 0.6, fA: 1.9, uB: -0.9, fB: -0.4 };
  const TUCK = { lean: 0.3, tA: 1.6, kA: 2.4, tB: 1.4, kB: 2.3, uA: 1.0, fA: 2.0, uB: 1.0, fB: 2.0 };
  const WIND = { lean: -0.35, tA: 0.5, kA: 0.7, tB: -0.5, kB: 0.2, uA: -1.9, fA: -0.6, uB: 1.3, fB: 1.7 };
  const PUNCH = { lean: 0.55, tA: 1.0, kA: 0.9, tB: -0.9, kB: 0.05, uA: 1.62, fA: 1.58, uB: -0.8, fB: -0.2 };
  const UPPER = { lean: -0.15, tA: 0.3, kA: 0.1, tB: -0.3, kB: 0.6, uA: 2.8, fA: 2.95, uB: -0.6, fB: -0.2 };
  const LAND = { lean: 0.3, tA: 1.05, kA: 1.95, tB: 0.45, kB: 1.7, uA: 1.3, fA: 1.0, uB: -1.1, fB: -0.6 };
  // Sitting in a ball (2026-12-02, by request): knees right up at the chest,
  // shins straight down, the near arm round the front of the shins and the
  // forearm wrapped back across them.
  const FETAL = { lean: 0.35, tA: 2.5, kA: 2.3, tB: 2.42, kB: 2.2, uA: 0.95, fA: -1.45, uB: 0.85, fB: -1.35 };
  const SLIDE = { lean: -0.55, tA: 1.45, kA: 0.05, tB: 0.35, kB: 1.9, uA: 2.5, fA: 2.7, uB: -1.2, fB: -1.5 };

  // The pose at k (0-1) through a move: P, lift (head diameters off the
  // ground), vx (head diameters a second, forward), rot (degrees, forward
  // = the way they face) and fx (what to draw this frame).
  function movePose(name, k, base, t) {
    const o = { P: base, lift: 0, vx: 0, rot: 0, fx: null };
    if (name === 'kick') {
      if (k < 0.22) o.P = mix(base, CHAMBER, ease(k / 0.22));
      else if (k < 0.6) { o.P = mix(CHAMBER, KICK, Math.min(1, (k - 0.22) / 0.07)); if (k > 0.27 && k < 0.42) o.fx = 'swish'; }
      else o.P = mix(KICK, base, ease((k - 0.6) / 0.4));
    } else if (name === 'doublejump') {
      if (k < 0.35) {
        const a = k / 0.35;
        o.lift = Math.sin(a * Math.PI / 2);
        o.P = mix(base, JUMP, Math.min(1, a * 2));
      } else {
        const u = (k - 0.35) / 0.65;
        o.lift = (1 - u) + 6 * u * (1 - u);
        o.P = u < 0.12 ? mix(JUMP, TUCK, u / 0.12) : u < 0.75 ? TUCK : mix(TUCK, base, (u - 0.75) / 0.25);
        if (u > 0.08 && u < 0.78) o.rot = 360 * ease((u - 0.08) / 0.7);
      }
      o.vx = 1.2;
    } else if (name === 'punch') {
      if (k < 0.46) { o.P = mix(base, WIND, ease(Math.min(1, k / 0.25))); o.fx = 'charge'; }
      else if (k < 0.53) { o.P = mix(WIND, PUNCH, (k - 0.46) / 0.07); o.vx = 9; o.fx = 'charge'; }
      else if (k < 0.76) { o.P = PUNCH; o.fx = k < 0.56 ? 'blast' : null; }
      else o.P = mix(PUNCH, base, ease((k - 0.76) / 0.24));
    } else if (name === 'slide') {
      if (k < 0.25) { o.P = runPose(t / 32); o.vx = 4.5; }
      else if (k < 0.9) {
        o.P = mix(runPose(t / 32), SLIDE, Math.min(1, (k - 0.25) / 0.06));
        o.vx = 4.5 * (1 - (k - 0.25) / 0.65);
        o.fx = 'dust';
      } else o.P = mix(SLIDE, base, (k - 0.9) / 0.1);
    } else if (name === 'uppercut') {
      if (k < 0.35) o.P = mix(base, LAND, ease(k / 0.35));
      else if (k < 0.8) {
        const u = (k - 0.35) / 0.45;
        o.P = mix(LAND, UPPER, Math.min(1, u * 4));
        o.lift = Math.sin(u * Math.PI) * 0.7;
        o.vx = u < 0.3 ? 2.5 : 0;
        if (u < 0.45) o.fx = 'swish';
      } else o.P = mix(UPPER, base, ease((k - 0.8) / 0.2));
    } else if (name === 'spinkick') {
      // Spun round on one foot: the facing flips back and forth, leg out.
      if (k < 0.2) o.P = mix(base, CHAMBER, ease(k / 0.2));
      else if (k < 0.75) {
        o.P = mix(CHAMBER, KICK, Math.min(1, (k - 0.2) / 0.06));
        o.face = Math.floor((k - 0.2) / 0.07) % 2 ? -1 : 1;
        o.lift = 0.08; o.fx = 'swish';
      } else o.P = mix(KICK, base, ease((k - 0.75) / 0.25));
    } else if (name === 'fetal') {
      // Down into a ball hugging the knees, rocking slowly back and forth
      // with a small shiver, like he's unwell (2026-12-02, by request: the
      // speeding-up rock was too fast); the shiver grows in the last half
      // second, then it blows up (Stage.splash).
      const shiver = (k > 0.75 ? 2.5 : 1) * 0.6 * Math.sin(t / 40);
      o.P = k < 0.1 ? mix(base, FETAL, ease(k / 0.1)) : FETAL;
      o.rot = k < 0.1 ? 0 : 6 * Math.sin((t - 0) / 380) * Math.min(1, (k - 0.1) / 0.08) + shiver;
    } else if (name === 'pound') {
      // Up high, a flip at the top, then a slam that knocks over both sides.
      if (k < 0.15) o.P = mix(base, LAND, ease(k / 0.15));
      else if (k < 0.45) { const u = (k - 0.15) / 0.3; o.P = mix(LAND, JUMP, Math.min(1, u * 3)); o.lift = 1.8 * Math.sin(u * Math.PI / 2); }
      else if (k < 0.55) { const u = (k - 0.45) / 0.1; o.P = mix(JUMP, TUCK, Math.min(1, u * 3)); o.lift = 1.8; o.rot = 360 * ease(u); }
      else if (k < 0.62) { const u = (k - 0.55) / 0.07; o.P = mix(TUCK, LAND, u); o.lift = 1.8 * (1 - u * u); }
      else if (k < 0.8) { o.P = LAND; o.fx = 'slam'; }
      else o.P = mix(LAND, base, ease((k - 0.8) / 0.2));
    }
    return o;
  }

  // ── CSS ────────────────────────────────────────────────────────────────────
  let cssDone = false;
  function css() {
    if (cssDone) return;
    cssDone = true;
    const s = document.createElement('style');
    s.textContent = `
  .rpp-sp { position:absolute; left:0; top:0; will-change:transform; }
  .rpp-sp .fig { position:absolute; left:0; top:0; width:100%; height:0; }
  .rpp-sp svg { position:absolute; left:0; top:0; overflow:visible; }
  .rpp-sp .av { position:absolute; top:0; z-index:1; box-sizing:border-box; border-radius:50%;
    background:#111 center/cover no-repeat; box-shadow:0 6px 18px rgba(0,0,0,.6); }
  .rpp-sp .hat { z-index:2; }
  .rpp-sp .tag { position:absolute; left:50%; top:0; transform:translateX(-50%); z-index:3;
    color:#FFFFFF; font-weight:700; letter-spacing:.02em; white-space:nowrap; line-height:1.1; }
  .rpp-sp .badge { position:absolute; left:50%; transform:translateX(-50%); z-index:3; line-height:1;
    filter:drop-shadow(0 3px 6px rgba(0,0,0,.7)); }
  .rpp-sp.vip { z-index:1000; }
  .rpp-sp.vip .av { box-shadow:0 0 28px rgba(232,204,122,.75), 0 6px 18px rgba(0,0,0,.6); }
  .rpp-sp.pop { animation: rpp-sp-pop .9s ease-out; }
  /* Waiting on the bench (the overlay's pen): grey and still, name at the
     smallest size (2026-12-02, by request: names on the bench too). */
  .rpp-sp { transition: filter .9s ease, opacity .9s ease; }
  .rpp-sp.bench { filter: grayscale(1) brightness(.75); opacity: .5; }
  .rpp-sp.bench .tag { font-size: 18px !important; color: #D8D8D8 !important; }
  .rpp-sp.bench .badge, .rpp-sp.bench .hp { display: none; }
  /* Health: one segment per point (2026-12-02, by request). */
  .rpp-sp .hp { position:absolute; left:50%; transform:translateX(-50%); z-index:3; display:flex; gap:3px;
    padding:3px; background:rgba(0,0,0,.8); border-radius:2px; }
  .rpp-sp .hp .seg { height:9px; background:rgba(255,255,255,.16); }
  .rpp-sp .hp .seg.on { background:#4CAF7D; }
  .rpp-sp .hp .seg.low { background:#E0483E; }
  .rpp-sp .note { position:absolute; left:50%; transform:translateX(-50%); z-index:3; white-space:nowrap;
    font-weight:700; font-size:22px; line-height:1; color:#FFFFFF;
    text-shadow:0 0 3px #000, 0 0 3px #000, 0 2px 4px #000; }
  /* A chat line over the head (2026-12-03, by request). --dx: how far the
     caller moved it sideways to keep it in the room; the tail stays on the guy. */
  .rpp-sp.saying { z-index:1050 !important; }
  .rpp-sp .say { position:absolute; left:50%; transform:translate(-50%,-100%); margin-left:var(--dx,0px); z-index:4;
    width:max-content; max-width:460px; padding:8px 14px 9px; background:rgba(12,12,12,.9);
    border:2px solid #E8CC7A; border-radius:14px; color:#FFFFFF; font-size:26px; font-weight:600;
    line-height:1.2; text-align:center; overflow-wrap:anywhere; white-space:normal;
    box-shadow:0 6px 18px rgba(0,0,0,.6); animation:rpp-say-in .18s ease-out; transition:opacity .35s ease; }
  .rpp-sp .say::after { content:''; position:absolute; left:50%; bottom:-11px; margin-left:calc(-9px - var(--dx,0px));
    border:9px solid transparent; border-bottom:0; border-top:11px solid #E8CC7A; }
  .rpp-sp .say.out { opacity:0; }
  @keyframes rpp-say-in { from { opacity:0; transform:translate(-50%,-100%) scale(.85); } }
  @keyframes rpp-sp-pop { 0% { opacity:0; } 30% { opacity:1; } 100% { opacity:1; } }
  .rpp-fx { position:absolute; left:0; top:0; pointer-events:none; z-index:1100; }
  .rpp-fx.pop { animation: rpp-fx-pop .42s ease-out forwards; }
  @keyframes rpp-fx-pop { from { transform:translate(-50%,-50%) scale(.3); opacity:1; }
    to { transform:translate(-50%,-50%) scale(1.3); opacity:0; } }
  .rpp-fx.ring { border-radius:9999px 9999px 0 0; border:6px solid rgba(255,255,255,.85); border-bottom:none;
    background:rgba(122,179,232,.16); box-shadow:0 0 24px rgba(122,179,232,.8); transform-origin:50% 100%;
    animation: rpp-fx-ring .6s ease-out forwards; }
  @keyframes rpp-fx-ring { from { transform:translate(-50%,-100%) scale(.15); opacity:1; }
    to { transform:translate(-50%,-100%) scale(1); opacity:0; } }
  .rpp-fx.dust { border-radius:50%; background:rgba(214,204,186,.75); animation: rpp-fx-dust .6s ease-out forwards; }
  @keyframes rpp-fx-dust { from { transform:translate(-50%,-50%) scale(.6); opacity:.85; }
    to { transform:translate(calc(-50% + var(--dx)), calc(-50% - var(--dy))) scale(1.5); opacity:0; } }
  .rpp-fx.fire { border-radius:50%;
    background:radial-gradient(circle, #FFF4B0 0%, #FFD23F 30%, #F08A24 55%, rgba(224,72,62,.55) 70%, rgba(224,72,62,0) 72%); }
  .rpp-fx.dizzy { line-height:1; }
  .rpp-fx.shield { border-radius:50%; border:3px solid rgba(140,200,255,.95); background:rgba(122,179,232,.22);
    box-shadow:0 0 18px rgba(122,179,232,.75), inset 0 0 14px rgba(255,255,255,.35); animation: rpp-fx-shield .5s ease-in-out infinite alternate; }
  @keyframes rpp-fx-shield { from { opacity:.75; } to { opacity:1; } }
  /* "NPC" under the name of a guy nobody is playing (2026-12-02, by request). */
  .rpp-sp .tag { text-align:center; }
  .rpp-sp .tag .npc { font-size:.62em; letter-spacing:.2em; opacity:.8; line-height:1; }
  .rpp-sp.bench .tag .npc { display:none; }
  /* The platforms (ARENA). */
  /* Thin and grey (2026-12-02 late, his asks: less in the way on stream).
     5 px of gold, then 2.5, now 1.5 px of grey. */
  .rpp-plat { position:absolute; height:1.5px; border-radius:1px; pointer-events:none;
    background:#9A9A9A; box-shadow:0 1px 3px rgba(0,0,0,.6); }
  /* On the stream (drawPlatforms' ghost), a platform shows only while
     someone stands on it (2026-12-02 late, his ask); the play page shows them all. */
  .rpp-plat.ghost { opacity:0; transition:opacity .35s ease; }
  .rpp-plat.ghost.lit { opacity:1; }
  `;
    document.head.appendChild(s);
  }

  // ── a figure ───────────────────────────────────────────────────────────────
  function svgEl(tag, attrs) {
    const e = document.createElementNS(SVGNS, tag);
    for (const k in attrs || {}) e.setAttribute(k, attrs[k]);
    return e;
  }
  function div(cls) { const d = document.createElement('div'); d.className = cls; return d; }

  // Hats, in head units: the head is the circle centre (0.5, 0.5), radius
  // 0.5, facing right; the hat is flipped to face the other way.
  function hatParts(hat, c) {
    const dk = shade(c, 0.62), cr = '#E8E2D6', sv = '#A8B0B8';
    switch (hat) {
      case 'cap': return [
        ['M0.01 0.38 C-0.01 -0.12 1.01 -0.12 0.99 0.38 Z', c],
        ['M0.52 0.33 L1.14 0.36 Q1.13 0.44 1.0 0.44 L0.52 0.41 Z', dk],
        ['M0.46 0.03 a0.04 0.04 0 1 0 0.08 0 a0.04 0.04 0 1 0 -0.08 0', dk]];
      case 'cowboy': return [
        ['M0.24 0.22 L0.28 -0.16 Q0.5 -0.04 0.72 -0.16 L0.76 0.22 Z', c],
        ['M0.25 0.11 L0.75 0.11 L0.76 0.22 L0.24 0.22 Z', dk],
        ['M-0.22 0.1 Q0.5 0.42 1.22 0.1 Q1.1 0.3 0.5 0.33 Q-0.1 0.3 -0.22 0.1 Z', c]];
      case 'tophat': return [
        ['M0.22 0.16 L0.25 -0.52 L0.75 -0.52 L0.78 0.16 Z', c],
        ['M0.23 0.0 L0.77 0.0 L0.78 0.11 L0.22 0.11 Z', dk],
        ['M0.02 0.13 Q0.5 0.25 0.98 0.13 L0.98 0.2 Q0.5 0.32 0.02 0.2 Z', c]];
      case 'beanie': return [
        ['M0.02 0.36 C-0.01 -0.16 1.01 -0.16 0.98 0.36 Z', c],
        ['M0.03 0.25 Q0.5 0.36 0.97 0.25 L0.97 0.4 Q0.5 0.5 0.03 0.4 Z', dk],
        ['M0.39 -0.09 a0.11 0.11 0 1 0 0.22 0 a0.11 0.11 0 1 0 -0.22 0', cr]];
      case 'party': return [
        ['M0.18 0.22 L0.62 -0.6 L0.84 0.22 Z', c],
        ['M0.3 0.0 L0.72 -0.06 M0.42 -0.22 L0.68 -0.26', dk, true],
        ['M0.54 -0.62 a0.08 0.08 0 1 0 0.16 0 a0.08 0.08 0 1 0 -0.16 0', '#F2D03B']];
      case 'wizard': return [
        ['M0.18 0.2 Q0.42 -0.3 0.48 -0.62 Q0.62 -0.82 0.9 -0.74 Q0.66 -0.62 0.68 -0.3 L0.82 0.2 Z', c],
        ['M-0.06 0.2 Q0.5 0.36 1.06 0.2 Q0.5 0.06 -0.06 0.2 Z', dk],
        ['M0.5 -0.16 L0.53 -0.07 L0.62 -0.07 L0.55 -0.01 L0.58 0.08 L0.5 0.03 L0.42 0.08 L0.45 -0.01 L0.38 -0.07 L0.47 -0.07 Z', '#F2D03B']];
      case 'headband': return [
        ['M0.03 0.24 Q0.5 0.34 0.97 0.24 L0.97 0.36 Q0.5 0.46 0.03 0.36 Z', c],
        ['M0.06 0.28 L-0.32 0.38 L-0.27 0.47 Z', c],
        ['M0.06 0.32 L-0.22 0.56 L-0.13 0.61 Z', dk]];
      case 'viking': return [
        ['M0.13 0.18 Q-0.14 0.08 -0.1 -0.26 Q0.0 0.02 0.22 0.07 Z', cr],
        ['M0.87 0.18 Q1.14 0.08 1.1 -0.26 Q1.0 0.02 0.78 0.07 Z', cr],
        ['M0.03 0.34 C0.02 -0.12 0.98 -0.12 0.97 0.34 Z', sv],
        ['M0.03 0.25 Q0.5 0.37 0.97 0.25 L0.97 0.36 Q0.5 0.48 0.03 0.36 Z', c]];
      case 'santa': return [
        ['M0.06 0.3 Q0.2 -0.25 0.6 -0.2 Q0.95 -0.15 1.12 0.2 L0.94 0.3 Z', c],
        ['M0.0 0.24 Q0.5 0.36 1.0 0.24 L1.0 0.38 Q0.5 0.5 0.0 0.38 Z', cr],
        ['M1.03 0.2 a0.09 0.09 0 1 0 0.18 0 a0.09 0.09 0 1 0 -0.18 0', cr]];
      case 'pirate': return [
        ['M-0.15 0.22 Q0.05 -0.05 0.25 0.05 Q0.5 -0.35 0.75 0.05 Q0.95 -0.05 1.15 0.22 Q0.5 0.36 -0.15 0.22 Z', c],
        ['M0.43 0.02 a0.07 0.07 0 1 0 0.14 0 a0.07 0.07 0 1 0 -0.14 0', cr],
        ['M0.38 0.13 L0.62 0.07 M0.38 0.07 L0.62 0.13', cr, true]];
      case 'chef': return [
        ['M0.1 0.2 L0.22 0.0 Q0.0 -0.1 0.12 -0.32 Q0.25 -0.5 0.42 -0.38 Q0.5 -0.58 0.66 -0.42 Q0.9 -0.5 0.92 -0.26 Q1.0 -0.06 0.78 0.0 L0.9 0.2 Z', c],
        ['M0.04 0.16 L0.96 0.16 L0.96 0.3 L0.04 0.3 Z', dk]];
      case 'propeller': return [
        ['M0.01 0.38 C-0.01 -0.12 1.01 -0.12 0.99 0.38 Z', c],
        ['M0.5 0.03 L0.5 -0.15', dk, true],
        ['M0.5 -0.17 L0.16 -0.25 Q0.13 -0.14 0.5 -0.15 L0.84 -0.09 Q0.87 -0.2 0.5 -0.17 Z', '#F2D03B']];
      case 'catears': return [
        ['M0.08 0.26 L0.14 -0.2 L0.44 0.08 Z', c],
        ['M0.56 0.08 L0.86 -0.2 L0.92 0.26 Z', c],
        ['M0.17 0.14 L0.2 -0.07 L0.34 0.07 Z', '#F15BB5'],
        ['M0.66 0.07 L0.8 -0.07 L0.83 0.14 Z', '#F15BB5']];
      case 'halo': return [
        ['M0.14 -0.2 a0.36 0.1 0 1 0 0.72 0 a0.36 0.1 0 1 0 -0.72 0', c, true]];
      case 'beret': return [
        ['M-0.04 0.24 Q-0.02 -0.08 0.5 -0.07 Q1.04 -0.05 1.03 0.18 Q0.5 0.34 -0.04 0.24 Z', c],
        ['M0.5 -0.07 L0.53 -0.15', dk, true]];
      case 'grad': return [
        ['M0.2 0.06 L0.22 0.3 Q0.5 0.37 0.78 0.3 L0.8 0.06 Z', dk],
        ['M-0.12 0.02 L0.5 -0.18 L1.12 0.02 L0.5 0.2 Z', c],
        ['M0.5 0.01 L0.96 0.07 L0.98 0.34', '#F2D03B', true]];
    }
    return [];
  }

  // Face parts, in a 100 x 100 box on the head. c dot, cw white eye, e ellipse,
  // p ink line, f ink fill, fw white fill, fk pink fill, fr red fill, h hair
  // line, hf hair fill, ring glasses lens, gold monocle ring, gl gold line,
  // t thin ink line, blush pink cheek, fr = a heart.
  const heart = (x, y) => `M${x} ${y + 7} C${x - 11} ${y - 1} ${x - 6} ${y - 10} ${x} ${y - 4} C${x + 6} ${y - 10} ${x + 11} ${y - 1} ${x} ${y + 7} Z`;
  const PART = {
    eyes: {
      dots: [['c', 37, 45, 5.5], ['c', 63, 45, 5.5]],
      wide: [['cw', 36, 44, 10], ['cw', 64, 44, 10], ['c', 37, 45, 4.5], ['c', 65, 45, 4.5]],
      happy: [['p', 'M29 48 Q37 38 45 48'], ['p', 'M55 48 Q63 38 71 48']],
      sleepy: [['p', 'M28 45 Q37 52 46 45'], ['p', 'M54 45 Q63 52 72 45']],
      wink: [['c', 37, 45, 5.5], ['p', 'M55 47 Q63 39 71 47']],
      hearts: [['fr', heart(37, 45)], ['fr', heart(63, 45)]],
      ko: [['p', 'M31 39 L43 51 M43 39 L31 51'], ['p', 'M57 39 L69 51 M69 39 L57 51']],
    },
    brows: {
      flat: [['h', 'M29 32 L45 32'], ['h', 'M55 32 L71 32']],
      raised: [['h', 'M28 33 Q37 25 46 31'], ['h', 'M54 31 Q63 25 72 33']],
      angry: [['h', 'M27 29 L46 37'], ['h', 'M73 29 L54 37']],
      worried: [['h', 'M28 36 L45 29'], ['h', 'M72 36 L55 29']],
      uni: [['h', 'M27 34 Q38 28 50 32 Q62 28 73 34']],
    },
    mouth: {
      smile: [['p', 'M33 63 Q50 78 67 63']],
      grin: [['f', 'M29 60 Q50 92 71 60 Z'], ['fw', 'M32 62 L68 62 L65 68 L35 68 Z']],
      open: [['e', 50, 71, 8, 10]],
      flat: [['p', 'M38 69 L62 69']],
      frown: [['p', 'M35 75 Q50 62 65 75']],
      tongue: [['fk', 'M44 67 Q43 86 52 86 Q61 86 60 67 Z'], ['p', 'M32 62 Q50 77 68 62']],
      smirk: [['p', 'M38 70 Q56 74 67 62']],
    },
    glasses: {
      shades: [['f', 'M19 37 H47 V45 Q46 58 33 58 Q20 58 19 45 Z'], ['f', 'M53 37 H81 V45 Q80 58 67 58 Q54 58 53 45 Z'], ['p', 'M46 41 H54']],
      glasses: [['ring', 37, 45, 11], ['ring', 63, 45, 11], ['t', 'M48 44 Q50 41 52 44']],
      monocle: [['gold', 63, 45, 11], ['gl', 'M73 50 Q84 72 74 94']],
      patch: [['t', 'M3 28 L97 56'], ['e', 63, 45, 12, 10]],
    },
    beard: {
      mustache: [['hf', 'M33 61 Q41 53 50 58 Q59 53 67 61 Q59 65 50 61 Q41 65 33 61 Z']],
      handlebar: [['hf', 'M26 54 Q28 63 36 61 Q43 54 50 59 Q57 54 64 61 Q72 63 74 54 Q74 68 63 65 Q57 62 50 63 Q43 62 37 65 Q26 68 26 54 Z']],
      goatee: [['hf', 'M42 81 Q43 92 50 94 Q57 92 58 81 Q50 85 42 81 Z']],
      beard: [['hf', 'M6 44 Q6 94 50 99 Q94 94 94 44 Q90 63 78 61 Q66 59 63 71 Q57 81 50 81 Q43 81 37 71 Q34 59 22 61 Q10 63 6 44 Z'],
        ['hf', 'M33 61 Q41 54 50 58 Q59 54 67 61 Q59 64 50 61 Q41 64 33 61 Z']],
    },
    scar: {
      eye: [['sc', 'M28 28 L44 64'], ['st', 'M28 36.6 L34.4 33.8 M31.2 43.8 L37.6 41 M34.4 51 L40.8 48.2 M37.6 58.2 L44 55.4']],
      cheek: [['sc', 'M64 56 L82 72'], ['st', 'M66.2 62.6 L70.8 57.4 M70.7 66.6 L75.3 61.4 M75.2 70.6 L79.8 65.4']],
      cross: [['sc', 'M66 57 L80 71 M80 57 L66 71']],
    },
  };
  // A face for someone who never made one: picked from their name, so it
  // stays the same every stream.
  function nameFace(name) {
    let h = 2166136261;
    for (const ch of String(name || '?').toLowerCase()) h = Math.imul(h ^ ch.charCodeAt(0), 16777619) >>> 0;
    const from = (list) => { const k = list[h % list.length]; h = Math.imul(h ^ 0x9e37, 2654435761) >>> 0; return k; };
    return { eyes: from(['dots', 'dots', 'wide', 'happy', 'wink', 'sleepy']),
      brows: from(['none', 'none', 'flat', 'raised', 'angry', 'worried']),
      mouth: from(['smile', 'smile', 'grin', 'open', 'smirk', 'tongue', 'flat']),
      glasses: from(['none', 'none', 'none', 'none', 'shades', 'glasses']),
      beard: from(['none', 'none', 'none', 'none', 'mustache', 'goatee', 'beard']),
      hair: from(['black', 'brown', 'brown', 'blonde', 'ginger']), scar: 'none' };
  }
  // A move for someone who never picked one (most subs never visit /guy):
  // picked from their name, so it stays the same every stream (2026-12-02, by
  // request: nobody was hitting anyone). Fetal position is left out: it hits
  // no one. Wall climb is in (one in seven), so it gets seen.
  function nameMove(name) {
    let h = 2166136261;
    for (const ch of String(name || '?').toLowerCase()) h = Math.imul(h ^ ch.charCodeAt(0), 16777619) >>> 0;
    const list = ['kick', 'spinkick', 'punch', 'uppercut', 'pound', 'slide', 'climb'];
    return list[(Math.imul(h, 2654435761) >>> 0) % list.length];
  }
  // How the computer runs a guy (2026-12-02 late, his ask): timid runs away
  // and climbs for the top, aggressive hunts, mixed swaps between the two
  // every so often. Picked on /guy (Move tab); someone who never picked one
  // gets one from their name, so it stays the same every stream.
  const STYLES = { timid: 'Timid', aggressive: 'Aggressive', mixed: 'Mixed' };
  function nameStyle(name) {
    let h = 2166136261;
    for (const ch of String(name || '?').toLowerCase()) h = Math.imul(h ^ ch.charCodeAt(0), 16777619) >>> 0;
    const list = Object.keys(STYLES);
    return list[(Math.imul(h ^ 0x5bd1e995, 2246822519) >>> 0) % list.length];
  }
  // A random face and outfit: the page's "Mix it up" and a new account's start.
  function randomLook() {
    const any = o => { const k = Object.keys(o); return k[Math.floor(rand() * k.length)]; };
    const some = (o, none) => rand() < none ? 'none' : any(Object.fromEntries(Object.entries(o).filter(([k]) => k !== 'none')));
    const col = () => any(COLORS);
    return { color: col(), text: '', skin: any(SKINS), eyes: any(EYES), brows: any(BROWS), mouth: any(MOUTHS),
      glasses: some(GLASSES, 0.6), beard: some(BEARDS, 0.6), scar: some(SCARS, 0.75), hair: any(HAIR), beardColor: any(HAIR),
      hat: some(HATS, 0.15), hatColor: col(), pants: some(PANTS, 0.3), pantsColor: col(),
      shoes: some(SHOES, 0.2), shoesColor: col(), move: some(MOVES, 0), style: any(STYLES) };
  }
  function faceSvg(look) {
    const sv = svgEl('svg', { viewBox: '0 0 100 100', width: '100%', height: '100%' });
    sv.style.position = 'absolute'; sv.style.left = '0'; sv.style.top = '0';
    const ink = '#1B1B1B', hair = (HAIR[look.hair] || HAIR.brown)[1], gold = '#C9A84C';
    const beard = (HAIR[look.beardColor] || HAIR[look.hair] || HAIR.brown)[1], scar = 'rgba(128,36,36,.85)';
    const draw = (parts) => (parts || []).forEach(([t, a, b, c, d]) => {
      let e;
      if (t === 'c' || t === 'cw') e = svgEl('circle', { cx: a, cy: b, r: c, fill: t === 'cw' ? '#FFFFFF' : ink, stroke: ink, 'stroke-width': t === 'cw' ? 3 : 0 });
      else if (t === 'e') e = svgEl('ellipse', { cx: a, cy: b, rx: c, ry: d, fill: ink });
      else if (t === 'ring' || t === 'gold') e = svgEl('circle', { cx: a, cy: b, r: c, fill: 'rgba(255,255,255,.14)', stroke: t === 'gold' ? gold : ink, 'stroke-width': 3.5 });
      else if (t === 'p' || t === 'h' || t === 't' || t === 'gl' || t === 'sc' || t === 'st') e = svgEl('path', { d: a, fill: 'none',
        stroke: t === 'h' ? hair : t === 'gl' ? gold : t === 'sc' || t === 'st' ? scar : ink,
        'stroke-width': t === 'h' ? 6 : t === 'sc' ? 3.5 : t === 'st' ? 2 : t === 't' || t === 'gl' ? 2.5 : 5,
        'stroke-linecap': 'round', 'stroke-linejoin': 'round' });
      else e = svgEl('path', { d: a, stroke: ink, 'stroke-linejoin': 'round',
        fill: t === 'fw' ? '#FFFFFF' : t === 'fk' ? '#F15BB5' : t === 'fr' ? '#E0483E' : t === 'hf' ? beard : ink,
        'stroke-width': t === 'f' ? 0 : t === 'hf' ? 1.5 : 3 });
      sv.appendChild(e);
    });
    // Lower layers first: a beard under the mouth, a mustache over it.
    const under = look.beard === 'beard' || look.beard === 'goatee';
    if (under) draw(PART.beard[look.beard]);
    draw(PART.mouth[look.mouth]);
    if (!under) draw(PART.beard[look.beard]);
    draw(PART.eyes[look.eyes]);
    draw(PART.scar[look.scar]);
    draw(PART.brows[look.brows]);
    draw(PART.glasses[look.glasses]);
    return sv;
  }

  function create(person, size, look) {
    css();
    const raw = look;
    look = sanitize(look);
    // A move they picked stays; none at all (or an old None) gets one.
    if (!person.dummy && !(raw && (MOVES[raw.move] || raw.move === 'doublejump')))
      look.move = nameMove(person.login || person.name);
    if (!look.style) look.style = nameStyle(person.login || person.name);
    const vip = !!(person.crown || person.gem);
    const big = vip ? Math.round(size * 1.35) : Math.round(size);
    const bw = Math.round(big * BODY.wide), sw = Math.max(3, big * 0.085);
    const base = look.color ? COLORS[look.color][1]
      : person.kind === 'guest' ? '#7AB3E8' : person.kind === 'kick' ? '#53FC18'
      : person.dummy ? '#8C867B' : '#C9A84C';
    // Outlines are always black, a black guy included (by request, 2026-12-02:
    // the white one around black looked wrong).
    const farC = shade(base, isDark(base) ? 1.6 : 0.62), line = 'rgba(0,0,0,.8)';
    const lineFor = () => 'rgba(0,0,0,.75)';
    const oc = COLORS[look.topColor][1], ocFar = shade(oc, 0.72), ocDark = shade(oc, 0.6), ocLine = lineFor(oc);
    const hc = COLORS[look.hatColor][1], hcLine = lineFor(hc);
    const pc = COLORS[look.pantsColor][1], pcFar = shade(pc, 0.72), pcLine = lineFor(pc);
    const zc = COLORS[look.shoesColor][1], zcFar = shade(zc, 0.72), zcLine = lineFor(zc);

    const el = div('rpp-sp' + (vip ? ' vip' : ''));
    el.style.width = bw + 'px';
    const fig = div('fig');
    fig.style.transformOrigin = `${bw / 2}px ${big * PIVOT}px`;
    el.appendChild(fig);

    const svg = svgEl('svg', { width: bw, height: Math.round(big * (BODY.neck + LEGS)) });
    fig.appendChild(svg);
    const P = {};
    const path = (name, attrs) => {
      P[name] = svgEl('path', Object.assign({ fill: 'none', 'stroke-linecap': 'round', 'stroke-linejoin': 'round' }, attrs));
      svg.appendChild(P[name]);
    };
    const top = look.top, pants = look.pants, shoes = look.shoes;
    const sleeves = ['tshirt', 'jersey', 'jacket', 'suit', 'hoodie'].includes(top);
    const shortSleeves = top === 'tshirt' || top === 'jersey';
    const sleeveW = big * 0.17, pantsW = big * 0.17, shoeW = big * 0.13;
    if (top === 'cape') path('cape', { fill: oc, stroke: ocLine, 'stroke-width': 2 });
    if (top === 'hoodie') path('hood', { fill: ocFar, stroke: ocLine, 'stroke-width': 2 });
    path('ol', { stroke: line, 'stroke-width': sw + 5 });
    path('far', { stroke: farC, 'stroke-width': sw });
    if (pants !== 'none') {
      path('farPantsOl', { stroke: pcLine, 'stroke-width': pantsW + 4 });
      path('farPants', { stroke: pcFar, 'stroke-width': pantsW });
    }
    if (shoes !== 'none') {
      path('farShoeOl', { stroke: zcLine, 'stroke-width': shoeW + 4 });
      path('farShoe', { stroke: zcFar, 'stroke-width': shoeW });
    }
    if (sleeves) {
      path('farSleeveOl', { stroke: ocLine, 'stroke-width': sleeveW + 4 });
      path('farSleeve', { stroke: ocFar, 'stroke-width': sleeveW });
    }
    path('trunk', { stroke: base, 'stroke-width': sw });
    if (pants !== 'none') {
      path('pantsOl', { stroke: pcLine, 'stroke-width': pantsW + 4 });
      path('pants', { stroke: pc, 'stroke-width': pantsW });
    }
    if (shoes !== 'none') {
      path('shoeOl', { stroke: zcLine, 'stroke-width': shoeW + 4 });
      path('shoe', { stroke: zc, 'stroke-width': shoeW });
    }
    if (top !== 'none' && top !== 'cape') {
      path('shirt', { fill: oc, stroke: ocLine, 'stroke-width': 2 });
      const contrast = isDark(oc) || oc === '#E0483E' ? '#FFFFFF' : '#262626';
      path('detail', top === 'suit' ? { stroke: oc === '#E0483E' ? '#262626' : '#E0483E', 'stroke-width': Math.max(3, big * 0.07) }
        : top === 'jersey' ? { stroke: contrast, 'stroke-width': Math.max(3, big * 0.055) }
        : { stroke: ocDark, 'stroke-width': Math.max(2, big * 0.035) });
    }
    path('armOl', { stroke: line, 'stroke-width': sw + 5 });
    path('arm', { stroke: base, 'stroke-width': sw });
    if (sleeves) {
      path('sleeveOl', { stroke: ocLine, 'stroke-width': sleeveW + 4 });
      path('sleeve', { stroke: oc, 'stroke-width': sleeveW });
    }

    // hd: the head as drawn; hOff: how far its top sits below the figure's.
    const hd = Math.round(big * HEAD), hOff = big - hd;
    const av = div('av');
    av.style.width = av.style.height = hd + 'px';
    av.style.left = Math.round((bw - hd) / 2) + 'px';
    av.style.top = hOff + 'px';
    if (person.dummy) { av.style.background = '#2A2722'; av.style.border = '4px solid ' + base; }
    else if (look.head === 'twitch' && person.img) av.style.backgroundImage = `url("${person.img}")`;
    else {
      // No picture (Kick, a guest): a face, theirs or one from their name.
      if (look.auto) Object.assign(look, nameFace(person.login || person.name));
      av.style.background = (SKINS[look.skin] || COLORS[look.skin])[1];
      av.appendChild(faceSvg(look));
    }
    const cut = HAT_CUT[look.hat];
    if (cut) av.style.clipPath = `polygon(-60% ${Math.round(cut * hd)}px, 160% ${Math.round(cut * hd)}px, 160% 160%, -60% 160%)`;
    fig.appendChild(av);

    let hatG = null;
    if (look.hat !== 'none') {
      const hs = svgEl('svg', { class: 'hat', width: big * 2, height: big * 2 });
      hs.style.left = Math.round((bw - big) / 2 - big * 0.5) + 'px';
      hs.style.top = -big + 'px';
      hatG = svgEl('g', {});
      hatParts(look.hat, hc).forEach(([d, fill, lineOnly]) => {
        hatG.appendChild(svgEl('path', lineOnly
          ? { d, fill: 'none', stroke: fill, 'stroke-width': 0.05, 'stroke-linecap': 'round' }
          : { d, fill, stroke: hcLine, 'stroke-width': 0.03, 'stroke-linejoin': 'round' }));
      });
      hs.appendChild(hatG);
      fig.appendChild(hs);
    }
    const up = HAT_UP[look.hat] * hd;
    if (vip) {
      const b = div('badge');
      b.textContent = person.crown ? '\u{1F451}' : '\u{1F48E}';
      b.style.fontSize = Math.round(hd * 0.5) + 'px';
      b.style.top = Math.round(hOff - hd * 0.42 - up) + 'px';
      fig.appendChild(b);
    }
    // The name sits a little under the feet, whole (no "…"), in the colour
    // they picked (white unless they did) with a black outline, no box (by
    // request, 2026-12-02).
    // Capped at 26 (was 36, 2026-12-02 by request): a long-time sub's name grew
    // with the guy and towered over the rest.
    // person.nameMax / nameGap: the overlay keeps names to a band on its bar.
    const fs = Math.min(person.nameMax || 26, Math.max(18, Math.round(size * 0.27)));
    const nameGap = person.nameGap != null ? person.nameGap : Math.round(fs * 0.35);
    const lift = Math.round(Math.max(0, (vip ? hd * 0.46 : 0) + up - hOff) + 8);
    let tag = null, tagAt = -1;
    if (!person.dummy && person.name) {
      tag = div('tag');
      tag.style.fontSize = fs + 'px';
      tag.style.color = look.text ? COLORS[look.text][1] : '#FFFFFF';
      const o = Math.max(2, Math.round(fs / 10)), sh = [];
      for (let a = 0; a < 16; a++) {
        const r = a * Math.PI / 8;
        sh.push(`${(Math.cos(r) * o).toFixed(1)}px ${(Math.sin(r) * o).toFixed(1)}px 0 #000`);
      }
      sh.push(`0 0 ${o * 2}px rgba(0,0,0,.7)`);
      tag.style.textShadow = sh.join(',');
      tag.textContent = String(person.name);
      el.appendChild(tag);
    }
    let npcEl = null;

    // Above the head (and hat, and crown): the health bar, and above that a
    // note (the bench's respawn countdown).
    const hpTop = Math.round(hOff - up - (vip ? hd * 0.5 : 0) - 20);
    let hpEl = null, noteEl = null, sayEl = null, sayT = 0;

    let lastDir = 0;
    const f = v => v.x.toFixed(1) + ' ' + v.y.toFixed(1);
    const fig_ = {
      el, big, bw, sw, look,
      h: big * (BODY.neck + LEGS),
      top: lift,
      pts: null,
      // Draws the body in pose Q facing dir; flow 0-1 is how much a cape
      // streams. Returns how far below the top of the head the lower foot is.
      draw(Q, dir, t, flow) {
        const D = big;
        const at = (b, ang, len) => ({ x: b.x + dir * len * D * Math.sin(ang), y: b.y + len * D * Math.cos(ang) });
        const neck = { x: bw / 2, y: D * BODY.neck };
        const hip = at(neck, -Q.lean, BODY.torso), sh = at(neck, -Q.lean, BODY.shoulder);
        const kA = at(hip, Q.tA, BODY.thigh), fA = at(kA, Q.tA - Q.kA, BODY.shin);
        const kB = at(hip, Q.tB, BODY.thigh), fB = at(kB, Q.tB - Q.kB, BODY.shin);
        const eA = at(sh, Q.uA, BODY.upper), hA = at(eA, Q.fA, BODY.fore);
        const eB = at(sh, Q.uB, BODY.upper), hB = at(eB, Q.fB, BODY.fore);
        const farD = `M${f(hip)}L${f(kB)}L${f(fB)}M${f(sh)}L${f(eB)}L${f(hB)}`;
        const trunkD = `M${f({ x: neck.x, y: D * 0.94 })}L${f(neck)}L${f(hip)}L${f(kA)}L${f(fA)}`;
        const armD = `M${f(sh)}L${f(eA)}L${f(hA)}`;
        P.ol.setAttribute('d', farD + trunkD + armD);
        P.far.setAttribute('d', farD);
        P.trunk.setAttribute('d', trunkD);
        P.armOl.setAttribute('d', armD);
        P.arm.setAttribute('d', armD);
        const lerp = (a, b, k) => ({ x: a.x + (b.x - a.x) * k, y: a.y + (b.y - a.y) * k });
        if (P.pants) {
          const leg = (k, ft) => pants === 'shorts'
            ? `M${f(hip)}L${f(lerp(hip, k, 0.75))}` : `M${f(hip)}L${f(k)}L${f(lerp(k, ft, 0.85))}`;
          const a = leg(kA, fA), b = leg(kB, fB);
          P.pantsOl.setAttribute('d', a); P.pants.setAttribute('d', a);
          P.farPantsOl.setAttribute('d', b); P.farPants.setAttribute('d', b);
        }
        if (P.shoe) {
          const toe = ft => ({ x: ft.x + dir * D * 0.13, y: ft.y });
          const sh_ = (k, ft) => shoes === 'boots'
            ? `M${f(lerp(k, ft, 0.6))}L${f(ft)}L${f(toe(ft))}` : `M${f(ft)}L${f(toe(ft))}`;
          const a = sh_(kA, fA), b = sh_(kB, fB);
          P.shoeOl.setAttribute('d', a); P.shoe.setAttribute('d', a);
          P.farShoeOl.setAttribute('d', b); P.farShoe.setAttribute('d', b);
        }
        // Along the torso and across it, for the clothes.
        const len = Math.hypot(hip.x - neck.x, hip.y - neck.y) || 1;
        const u = { x: (hip.x - neck.x) / len, y: (hip.y - neck.y) / len }, n = { x: -u.y, y: u.x };
        const pt = (b, a, wn, wu) => ({ x: b.x + n.x * wn * D + u.x * (wu || 0) * D, y: b.y + n.y * wn * D + u.y * (wu || 0) * D });
        if (sleeves) {
          const sl = (s, e, h) => shortSleeves
            ? `M${f(s)}L${f({ x: s.x + (e.x - s.x) * 0.45, y: s.y + (e.y - s.y) * 0.45 })}`
            : `M${f(s)}L${f(e)}L${f({ x: e.x + (h.x - e.x) * 0.7, y: e.y + (h.y - e.y) * 0.7 })}`;
          const a = sl(sh, eA, hA), b = sl(sh, eB, hB);
          P.sleeveOl.setAttribute('d', a); P.sleeve.setAttribute('d', a);
          P.farSleeveOl.setAttribute('d', b); P.farSleeve.setAttribute('d', b);
        }
        if (P.shirt) {
          const wT = top === 'tank' ? 0.12 : 0.18, wB = top === 'tank' ? 0.12 : 0.15;
          const tl = pt(neck, 0, wT, 0.02), tr = pt(neck, 0, -wT, 0.02);
          const bl = pt(hip, 0, wB, 0.07), br = pt(hip, 0, -wB, 0.07);
          const dome = pt(neck, 0, 0, -0.08);
          if (top === 'vest') {
            const ml = pt(neck, 0, 0.04, 0.02), mr = pt(neck, 0, -0.04, 0.02);
            const nl = pt(hip, 0, 0.04, 0.07), nr = pt(hip, 0, -0.04, 0.07);
            P.shirt.setAttribute('d', `M${f(tl)}L${f(ml)}L${f(nl)}L${f(bl)}ZM${f(tr)}L${f(mr)}L${f(nr)}L${f(br)}Z`);
            P.detail.setAttribute('d', '');
          } else {
            if (top === 'dress') {
              const hl = pt(hip, 0, 0.32, 0.3), hr = pt(hip, 0, -0.32, 0.3);
              P.shirt.setAttribute('d', `M${f(tl)}Q${f(dome)} ${f(tr)}L${f(br)}L${f(hr)}Q${f(pt(hip, 0, 0, 0.36))} ${f(hl)}L${f(bl)}Z`);
            } else P.shirt.setAttribute('d', `M${f(tl)}Q${f(dome)} ${f(tr)}L${f(br)}L${f(bl)}Z`);
            if (top === 'suit') P.detail.setAttribute('d', `M${f(pt(neck, 0, 0, 0.05))}L${f(pt(neck, 0, 0, 0.3))}`);
            else if (top === 'jersey') P.detail.setAttribute('d', `M${f(pt(neck, 0, 0.17, 0.16))}L${f(pt(neck, 0, -0.17, 0.16))}`);
            else if (top === 'jacket') P.detail.setAttribute('d', `M${f(pt(neck, 0, 0, 0.04))}L${f(pt(hip, 0, 0, 0.06))}`);
            else if (top === 'hoodie') P.detail.setAttribute('d',
              `M${f(pt(neck, 0, 0.06, 0.04))}L${f(pt(neck, 0, 0.06, 0.2))}M${f(pt(neck, 0, -0.06, 0.04))}L${f(pt(neck, 0, -0.06, 0.2))}`);
            else P.detail.setAttribute('d', '');
          }
        }
        if (P.hood) {
          const c = { x: neck.x - dir * D * 0.22, y: neck.y - D * 0.12 }, r = D * 0.27;
          P.hood.setAttribute('d', `M${(c.x - r).toFixed(1)} ${c.y.toFixed(1)}a${r.toFixed(1)} ${r.toFixed(1)} 0 1 0 ${(2 * r).toFixed(1)} 0a${r.toFixed(1)} ${r.toFixed(1)} 0 1 0 ${(-2 * r).toFixed(1)} 0`);
        }
        if (P.cape) {
          const fl = clamp(flow || 0, 0, 1), wv = Math.sin((t || 0) / 90) * 0.05 * D * (0.3 + fl);
          const back = -dir * D * (0.12 + 0.6 * fl);
          const s1 = pt(sh, 0, 0.15, 0), s2 = pt(sh, 0, -0.15, 0);
          const b1 = { x: hip.x + back * 1.25, y: hip.y + D * (0.34 - 0.28 * fl) + wv };
          const b2 = { x: hip.x + back * 0.35, y: hip.y + D * 0.38 - wv };
          const mid = { x: (b1.x + b2.x) / 2, y: (b1.y + b2.y) / 2 + D * 0.08 };
          P.cape.setAttribute('d', `M${f(s1)}L${f(b1)}Q${f(mid)} ${f(b2)}L${f(s2)}Z`);
        }
        if (hatG && dir !== lastDir) {
          hatG.setAttribute('transform', `translate(${(big * 0.5 + hOff / 2 + (dir < 0 ? hd : 0)).toFixed(1)} ${big + hOff}) scale(${dir * hd} ${hd})`);
        }
        lastDir = dir;
        this.pts = { hA, fA, fB, neck };
        return Math.max(fA.y, fB.y) + (P.shoe ? shoeW / 2 + 2 : sw / 2);
      },
      rotate(deg) { fig.style.transform = deg ? `rotate(${deg.toFixed(1)}deg)` : ''; },
      // hp of max as segments; no max, no bar.
      setHealth(hp, max) {
        if (!max) { if (hpEl) { hpEl.remove(); hpEl = null; } return; }
        if (!hpEl) { hpEl = div('hp'); hpEl.style.top = hpTop + 'px'; el.appendChild(hpEl); }
        if (hpEl.childElementCount !== max) { hpEl.innerHTML = ''; for (let i = 0; i < max; i++) hpEl.appendChild(div('seg')); }
        const w = Math.max(4, Math.min(12, Math.floor(130 / max) - 3)) + 'px';
        [...hpEl.children].forEach((c, i) => {
          c.style.width = w;
          c.className = 'seg' + (i < hp ? (hp === 1 && max > 1 ? ' low' : ' on') : '');
        });
      },
      setNote(text) {
        if (!text) { if (noteEl) { noteEl.remove(); noteEl = null; } return; }
        if (!noteEl) { noteEl = div('note'); noteEl.style.top = (hpTop - 8) + 'px'; el.appendChild(noteEl); }
        if (noteEl.textContent !== text) noteEl.textContent = text;
      },
      // A chat line in a bubble over the head for ms, then it fades
      // (2026-12-03, by request). A new one replaces it; '' takes it off.
      say(text, ms) {
        clearTimeout(sayT);
        if (!text) {
          if (sayEl) { const e = sayEl; sayEl = null; e.classList.add('out'); setTimeout(() => e.remove(), 400); }
          el.classList.remove('saying');
          return;
        }
        if (!sayEl) { sayEl = div('say'); el.appendChild(sayEl); }
        sayEl.style.top = (hpTop - 12) + 'px';
        if (sayEl.textContent !== text) sayEl.textContent = text;
        el.classList.add('saying');
        sayT = setTimeout(() => fig_.say(''), ms > 0 ? ms : 7000);
      },
      get bubble() { return sayEl; },
      // "NPC" under the name: on for a guy the computer runs.
      setNpc(on) {
        if (!tag || !on === !npcEl) return;
        if (on) { npcEl = div('npc'); npcEl.textContent = 'NPC'; tag.appendChild(npcEl); }
        else { npcEl.remove(); npcEl = null; }
      },
      // Where the name goes, in px below the top of the head.
      nameAt(px) {
        if (!tag) return;
        const v = Math.round(px + nameGap);
        if (v !== tagAt) { tagAt = v; tag.style.top = v + 'px'; }
      },
    };
    if (person.npc) fig_.setNpc(true);
    return fig_;
  }

  // ── a stage of figures ─────────────────────────────────────────────────────
  // area: {left, right, ground, W, H}; opts.place 'bar' | 'screen',
  // opts.moveEvery (ms between each figure's moves), opts.scale (1 at 4K).
  function Stage(layer, area, opts) {
    this.layer = layer;
    this.area = area;
    this.place = (opts && opts.place) || 'bar';
    this.moveEvery = (opts && opts.moveEvery) || 120000;
    this.scale = (opts && opts.scale) || 1;
    // Health (extra.maxHp on add): onHurt(s, dmg) after each hit, onDie(s)
    // once one at 0 has lain dazed; the caller takes them off. s.killer is
    // the figure whose hit took the last of it (null if they did it themselves).
    this.onHurt = opts && opts.onHurt;
    this.onDie = opts && opts.onDie;
    // fight: everyone goes after someone (see the running part of tick).
    this.fight = !!(opts && opts.fight);
    // calm: the computer's guys use no moves at all, chase no one and just
    // walk about (2026-12-06, his ask: NPCs fight only while a person is
    // playing one). Players' guys are unaffected. The overlay and the
    // off-stream runner flip fight/calm as players come and go.
    this.calm = !!(opts && opts.calm);
    // The play game (2026-12-02): onBurst([kind, x, y, size, dir]) for each
    // effect to pass on to the other screens, and onRemoteHit(s, by, power)
    // when a figure here hits one another screen runs (extra.remote).
    this.onBurst = opts && opts.onBurst;
    this.onRemoteHit = opts && opts.onRemoteHit;
    this.figs = new Map();
    this.last = performance.now();
  }
  Stage.prototype.add = function (key, person, size, look, extra) {
    const A = this.area, g = create(person, size, look);
    const t = Date.now();
    const s = Object.assign({ key, fig: g, big: g.big, bw: g.bw, size,
      x: A.left + 20 + rand() * Math.max(1, A.right - A.left - g.bw - 40),
      y: A.top || 0, dir: rand() < 0.5 ? -1 : 1,
      speed: (60 + rand() * 70) * Math.sqrt(size / 88) * this.scale,
      vx: (rand() < 0.5 ? -1 : 1) * (120 + rand() * 120) * this.scale,
      vy: (rand() < 0.5 ? -1 : 1) * (100 + rand() * 120) * this.scale,
      phase: rand() * Math.PI * 2, act: 1, wave: false, pauseUntil: 0,
      jumpAt: t + 1500 + rand() * 6000, jumpT: -1, rot: 0, air: 0,
      move: null, moveAt: t + rand() * this.moveEvery, fly: null, down: null, fx: {}, vy: 0 }, extra || {});
    // extra.remote: another screen runs this one; it's only drawn here, from
    // the snapshots fed in (feed). extra.ctrl: a player steers it (s.input).
    if (s.remote) { s.snaps = []; s.drop = null; g.el.style.opacity = '0'; }
    else if (this.place === 'screen') s.y = (A.top || 0) + 200 * this.scale + rand() * Math.max(1, A.H - 600 * this.scale);
    // extra.bench: stands greyed out where it's put (s.x) until wake().
    else if (s.bench) { s.drop = null; g.el.classList.add('bench'); }
    // extra.leap {depth, height}: jumps up from depth px below the ground to
    // height px above it, then lands (out of the overlay's pen onto the bar).
    else if (s.leap) {
      const G = 2600 * this.scale, L = s.leap;
      s.drop = { at: t, vy: Math.sqrt(2 * G * (L.depth + L.height)) };
      s.air = -L.depth; s.leap = null;
    }
    // extra.drop: ms from now until they fall in from above the top edge.
    else if (s.drop != null) {
      s.drop = { at: t + (+s.drop || 0), vy: 0 };
      s.air = A.ground + 80 * this.scale + 60;
      g.el.style.visibility = 'hidden';
    }
    if (s.maxHp) { s.hp = Math.max(1, Math.min(s.maxHp, s.hp == null ? s.maxHp : s.hp)); g.setHealth(s.hp, s.maxHp); }
    g.draw(idlePose(0, false), s.dir, t, 0);
    g.el.classList.add('pop');
    this.layer.appendChild(g.el);
    this.figs.set(key, s);
    return s;
  };
  Stage.prototype.remove = function (key) {
    const s = this.figs.get(key);
    if (!s) return;
    s.fig.el.remove();
    Object.values(s.fx).forEach(e => e && e.remove());
    this.figs.delete(key);
  };
  Stage.prototype.clear = function () { [...this.figs.keys()].forEach(k => this.remove(k)); };
  // Off the bench: the colour comes back and they hop up into the pen.
  Stage.prototype.wake = function (key) {
    const s = this.figs.get(key);
    if (!s || !s.bench) return;
    const t = Date.now();
    s.bench = false;
    s.fig.el.classList.remove('bench');
    s.jumpT = t; s.pauseUntil = 0; s.act = 0;
    s.moveAt = t + this.moveEvery * (0.3 + rand() * 0.7);
  };
  Stage.prototype.play = function (key, name) {
    const s = this.figs.get(key);
    // No attacking behind the shield (2026-12-03, his ask): one or the other.
    if (!s || !MOVE[name] || s.fly || s.down || s.climb || s.ball || shieldUp(s)) return;
    if (MOVE[name].wall) {
      // Off to the nearer wall; tick starts the climb when they reach it.
      const A = this.area;
      s.wallGo = true; s.move = null; s.jumpT = -1; s.pauseUntil = 0;
      s.dir = s.wallSide = (s.x + s.bw / 2) < (A.left + A.right) / 2 ? -1 : 1;
      return;
    }
    s.move = { name, t0: Date.now(), hit: new Set() };
    s.jumpT = -1; s.pauseUntil = 0;
  };

  // quiet: drawn here only (effects every screen makes for itself, and ones
  // that came from another screen).
  Stage.prototype.burst = function (kind, x, y, size, dir, quiet) {
    if (!quiet && this.onBurst) this.onBurst([kind, Math.round(x), Math.round(y), Math.round(size), dir < 0 ? -1 : 1]);
    const e = document.createElement('div');
    e.className = 'rpp-fx ' + (kind === 'dust' ? 'dust' : kind === 'ring' ? 'ring' : 'pop');
    e.style.left = x.toFixed(1) + 'px'; e.style.top = y.toFixed(1) + 'px';
    if (kind === 'ring') {
      // A half-circle shockwave standing on the ground, size px across
      // (a flat band until 2026-12-02 night, his ask).
      e.style.width = size.toFixed(1) + 'px'; e.style.height = (size / 2).toFixed(1) + 'px';
    } else if (kind === 'dust') {
      const r = size * (0.12 + rand() * 0.1);
      e.style.width = e.style.height = r.toFixed(1) + 'px';
      e.style.setProperty('--dx', (-dir * size * (0.3 + rand() * 0.4)).toFixed(1) + 'px');
      e.style.setProperty('--dy', (size * (0.15 + rand() * 0.25)).toFixed(1) + 'px');
    } else {
      // A starburst: yellow for a hit, a stretched fire one for the punch.
      const r = size * (kind === 'blast' ? 0.9 : kind === 'swish' ? 0.35 : 0.6), pts = [];
      const ring = (k) => { const out = [];
        for (let i = 0; i < 24; i++) { const a = i / 24 * Math.PI * 2, rr = (i % 2 ? 0.5 : 1) * r * k;
          out.push((r + Math.cos(a) * rr).toFixed(1) + ',' + (r + Math.sin(a) * rr).toFixed(1)); }
        return out.join(' '); };
      const colors = kind === 'blast' ? ['#E0483E', '#F08A24', '#FFE14D'] : kind === 'swish' ? ['#FFFFFF', '#E8E2D6'] : ['#FFFFFF', '#FFE14D', '#F08A24'];
      const sv = svgEl('svg', { width: r * 2, height: r * 2 });
      if (kind === 'blast') sv.style.transform = `scale(${1.7 * dir}, 1)`;
      colors.forEach((c, i) => sv.appendChild(svgEl('polygon', { points: ring(1 - i * 0.28), fill: c })));
      pts.length = 0;
      e.appendChild(sv);
    }
    this.layer.appendChild(e);
    setTimeout(() => e.remove(), 700);
  };
  Stage.prototype.knock = function (s, by, power) {
    // One another screen runs: that screen takes the hit (hitFrom there).
    if (s.remote) { if (this.onRemoteHit) this.onRemoteHit(s, by, power); return; }
    // Hit while climbing the wall (2026-12-02, his ask): off it, from the
    // height they'd got to, away from the wall whichever way the hit came.
    const offWall = s.climb ? s.climb.side : 0;
    if (s.climb) {
      s.air = s.climb.h || 0; s.climb = null;
      // The move is spent: the computer's wait for the next starts now.
      if (!s.ctrl) s.moveAt = Date.now() + this.moveEvery * (0.8 + rand() * 0.4);
    }
    // Farther the bigger the hitter is than them.
    const ratio = clamp(by.big / s.big, 0.35, 4), sc = this.scale;
    const M = by.move && MOVE[by.move.name];
    const dir = offWall ? -offWall : M && M.both ? ((s.x + s.bw / 2) >= (by.x + by.bw / 2) ? 1 : -1) : by.dir;
    const side = (M && M.side) || 1, upK = (M && M.up) || 1;
    // They turn to face the hitter and go backwards, flipping head over heels.
    s.dir = -dir;
    s.fly = { vx: dir * (460 + 180 * rand()) * power * ratio * sc * side,
      vy: (900 + 250 * rand()) * power * Math.sqrt(ratio) * sc * upK, vr: dir * (540 + 360 * rand()) };
    s.move = null; s.down = null; s.jumpT = -1; s.air += 1; s.vy = 0;
    const g = s.fig;
    if (s.maxHp && !s.dying) {
      // Their attack (2026-12-02 night, his ask; it was the hitter's size
      // over theirs, then attack less defense until the shield replaced it).
      const dmg = Math.max(1, by.atk || 1);
      s.hp = Math.max(0, s.hp - dmg);
      g.setHealth(s.hp, s.maxHp);
      // killer: who gets the kill (none for a hit they gave themselves).
      if (s.hp <= 0) { s.dying = true; s.killer = by !== s ? by : null; }
      if (this.onHurt) this.onHurt(s, dmg);
    }
    this.burst('pop', s.x + s.bw / 2, this._top(s) + g.big * 0.9, by.big * 1.2, dir);
  };
  // How far s's blast reaches, px: fetal (FETAL_R) or the cannonball (BALL_R).
  Stage.prototype._blastR = function (s, fetal) {
    return BLAST_UNIT * (fetal ? FETAL_R : BALL_R) * (1 + BLAST_PT * (s.blast || 0)) * this.scale;
  };
  // A cannonball's landing (or the fetal position going off): a half-circle
  // shockwave and dust, everyone whose feet are inside the half circle over
  // the spot (_blastR; opt.fetal for the fetal one) knocked flying (and
  // hurt), and `self` health (1 by default) off the one doing it. boom: a
  // fire blast instead of a pop.
  Stage.prototype.splash = function (s, list, t, opt) {
    opt = opt || {};
    const A = this.area, D = s.big, cx = s.x + s.bw / 2, R = this._blastR(s, opt.fetal);
    const self = opt.self == null ? 1 : opt.self;
    // On a platform it goes off up there, and only reaches so far up or down.
    const gy = A.ground - (s.air || 0);
    this.burst('ring', cx, gy, R * 2, 1);
    if (opt.boom) {
      this.burst('blast', cx, gy - D * 0.7, D * 2.4, 1);
      this.burst('blast', cx, gy - D * 0.7, D * 2.4, -1);
      this.burst('pop', cx, gy - D * 1.1, D * 3, 1);
    } else this.burst('pop', cx, gy - D * 0.3, D * 1.8, 1);
    for (let i = 0; i < 4; i++) { this.burst('dust', cx, gy, D * 2, 1); this.burst('dust', cx, gy, D * 2, -1); }
    const was = s.move;
    s.move = { name: 'splash', hit: new Set() };
    for (const b of list) {
      if (b === s || b.fly || b.drop || b.ball || b.bench || b.dying || shielded(b)) continue;
      // Up to a little under the spot (a step), and the nearest edge of
      // them to it within R.
      const dy = hOf(b) - (s.air || 0), dx = Math.max(0, Math.abs((b.x + b.bw / 2) - cx) - b.bw / 2);
      if (dy < -12 * this.scale || Math.hypot(dx, Math.max(0, dy)) > R) continue;
      this.knock(b, s, MOVE.splash.power);
    }
    s.move = was;
    if (s.maxHp && !s.dying && self > 0) {
      s.hp = Math.max(0, s.hp - self);
      s.fig.setHealth(s.hp, s.maxHp);
      if (this.onHurt) this.onHurt(s, self);
      if (s.hp <= 0) {
        // Knocked themselves out: down where they landed.
        s.dying = true; s.landT = 0; s.rot = 90 * s.dir; s.down = { t0: t };
      }
    }
  };
  Stage.prototype._top = function (s) { return s.drawTop || 0; };
  // The closest other figure standing on the ground, within range px (and
  // within vert px up or down, if given).
  Stage.prototype._nearest = function (s, range, vert) {
    let best = null, bd = range;
    for (const b of this.figs.values()) {
      if (b === s || b.fly || b.drop || b.down || b.climb || b.ball || b.bench || b.dying || shielded(b)) continue;
      if (vert != null && Math.abs((b.air || 0) - (s.air || 0)) > vert) continue;
      const d = Math.abs((b.x + b.bw / 2) - (s.x + s.bw / 2));
      if (d < bd) { bd = d; best = b; }
    }
    return best;
  };

  // ── bombs (2026-12-02 night, his ask) ──────────────────────────────────────
  // Anyone watching robpaaspoker.com/guy/play who isn't running a guy drops
  // one a minute, where they click or at random (the room keeps the minute).
  // The room sends every screen the same {x, by}; each draws it falling from
  // over the top edge, through every platform (as the cannonball does), to
  // the floor in BOMB_MS, with a red mark on the floor where it will land,
  // and goes off there as the standard fetal blast: a first-month guy's
  // (BOMB_R, 3 of his 44 px heights, no blast points), 1 damage. Each screen
  // hurts only the guys it runs, so nobody is hit twice. by: {login, name, p}
  // of whoever dropped it (null: not signed in). A KO by it has
  // s.killer.bomb set and the bomber in s.killer.who.
  const BOMB_MS = 2200, BOMB_R = 132, BOMB_BIG = 44;
  Stage.prototype.bomb = function (x, by) {
    const A = this.area, sc = this.scale, D = BOMB_BIG * sc, size = D * 0.9;
    x = clamp(+x || 0, A.left + 10, A.right - 10);
    const el = document.createElement('div');
    el.className = 'rpp-bomb';
    el.style.cssText = `position:absolute;left:0;top:0;width:${size}px;height:${size * 1.3}px;pointer-events:none;z-index:1090;`;
    const sv = svgEl('svg', { width: size, height: size * 1.3, viewBox: '0 0 40 52' });
    sv.appendChild(svgEl('circle', { cx: 20, cy: 33, r: 17, fill: '#1a1a1a', stroke: '#000', 'stroke-width': 2 }));
    sv.appendChild(svgEl('ellipse', { cx: 13, cy: 26, rx: 5, ry: 3.5, fill: 'rgba(255,255,255,.35)', transform: 'rotate(-35 13 26)' }));
    sv.appendChild(svgEl('rect', { x: 14.5, y: 13, width: 11, height: 6, rx: 1, fill: '#3a3a3a', stroke: '#000', 'stroke-width': 1.5 }));
    sv.appendChild(svgEl('path', { d: 'M20 13 Q21 6 28 5', fill: 'none', stroke: '#C9A84C', 'stroke-width': 2.2, 'stroke-linecap': 'round' }));
    const spark = svgEl('circle', { cx: 28, cy: 5, r: 3.5, fill: '#FFE14D' });
    sv.appendChild(spark);
    el.appendChild(sv);
    // Where it will land: a red ring on the floor, firming up as it falls.
    const mk = document.createElement('div');
    mk.style.cssText = `position:absolute;left:${(x - D).toFixed(1)}px;top:${(A.ground - D * 0.25).toFixed(1)}px;` +
      `width:${(2 * D).toFixed(1)}px;height:${(D * 0.5).toFixed(1)}px;border:${Math.max(2, 3 * sc)}px solid #E0483E;` +
      'border-radius:50%;box-sizing:border-box;pointer-events:none;z-index:1;opacity:0;';
    this.layer.appendChild(mk);
    this.layer.appendChild(el);
    (this.bombs || (this.bombs = [])).push({ x, by, t0: performance.now(), el, mk, spark, size, D });
    this._bombTick();
  };
  // Each frame (from tick): the fall, the fuse, the mark; at the floor, the blast.
  Stage.prototype._bombTick = function () {
    const now = performance.now(), A = this.area;
    this.bombs = this.bombs.filter(b => {
      const p = Math.min(1, (now - b.t0) / BOMB_MS), h = b.size * 1.3;
      const y0 = (A.top || 0) - h - 40, y = y0 + (A.ground - y0) * p * p;
      b.el.style.transform = `translate(${(b.x - b.size / 2).toFixed(1)}px, ${(y - h).toFixed(1)}px) rotate(${(Math.sin(now / 90) * 8).toFixed(1)}deg)`;
      b.spark.setAttribute('r', (2.5 + 2 * Math.abs(Math.sin(now / 45))).toFixed(1));
      b.mk.style.opacity = (0.3 + 0.5 * p).toFixed(2);
      b.mk.style.transform = `scale(${(0.6 + 0.4 * p + 0.06 * Math.sin(now / 80)).toFixed(3)})`;
      if (p < 1) return true;
      b.el.remove(); b.mk.remove();
      this._bombBlast(b);
      return false;
    });
  };
  // The fetal blast's fire and ring (drawn by every screen for itself, so
  // quiet), and the knock for each guy this screen runs inside the half circle.
  Stage.prototype._bombBlast = function (b) {
    const A = this.area, D = b.D, R = BOMB_R * this.scale, gy = A.ground, cx = b.x;
    this.burst('ring', cx, gy, R * 2, 1, true);
    this.burst('blast', cx, gy - D * 0.7, D * 2.4, 1, true);
    this.burst('blast', cx, gy - D * 0.7, D * 2.4, -1, true);
    this.burst('pop', cx, gy - D * 1.1, D * 3, 1, true);
    for (let i = 0; i < 4; i++) { this.burst('dust', cx, gy, D * 2, 1, true); this.burst('dust', cx, gy, D * 2, -1, true); }
    const by = b.by && b.by.login ? { login: String(b.by.login), name: String(b.by.name || b.by.login) } : null;
    const bomb = { key: 'bomb', bomb: true, p: b.by && b.by.p === 'kick' ? 'kick' : 'twitch', who: by,
      x: cx, bw: 0, big: D, size: D, dir: 1, air: 0, atk: 1, move: { name: 'splash', hit: new Set() } };
    for (const s of [...this.figs.values()]) {
      if (s.remote || s.fly || s.drop || s.ball || s.bench || s.dying || shielded(s)) continue;
      const dx = Math.max(0, Math.abs((s.x + s.bw / 2) - cx) - s.bw / 2);
      if (Math.hypot(dx, hOf(s)) > R) continue;
      this.knock(s, bomb, MOVE.splash.power);
    }
  };

  // ── platforms, jumps ───────────────────────────────────────────────────────
  // s.air is the height of the feet over the floor; a platform's top is at h.
  // The highest floor under s's middle at or below height h (0: the floor).
  // Platforms are one-way: up through from below, land on from above.
  Stage.prototype._floor = function (s, h) {
    const P = this.area.platforms;
    let best = 0;
    if (P) {
      const A = this.area, cx = s.x + s.bw / 2;
      // Pressed against a wall, everything from the wall to their middle is
      // under them (a wide guy can't get his middle over the wall-side rungs).
      const lo = s.x <= A.left + 12 ? A.left : cx, hi = s.x + s.bw >= A.right - 12 ? A.right : cx;
      for (const p of P) if (hi >= p.left && lo <= p.right && p.h <= h + 0.5 && p.h > best) best = p.h;
    }
    return best;
  };
  Stage.prototype._airborne = function (s) { return s.vy > 0 || s.air > this._floor(s, s.air) + 0.5; };
  // Gravity for one on their feet (or jumping, or off a ledge): lands on the
  // floor or a platform. True while in the air.
  Stage.prototype._fall = function (s, dt, G) {
    if (!this._airborne(s)) { s.air = this._floor(s, s.air); s.vy = 0; return false; }
    const was = s.air;
    s.vy -= G * dt; s.air += s.vy * dt;
    const fl = this._floor(s, was);
    if (s.vy <= 0 && s.air <= fl) {
      s.air = fl; s.vy = 0;
      if (was - fl > 60 * this.scale) this.burst('dust', s.x + s.bw / 2, this.area.ground - fl, s.big, 1, true);
      return false;
    }
    return true;
  };
  // Speed points (extra.spd, 2026-12-02 late, his ask): each one runs 20%
  // quicker and jumps 10% higher. _run: their run speed; _jumpH: their full
  // jump (0 in an area without platform jumps).
  const SPD_RUN = 0.2, SPD_JUMP = 0.1;
  Stage.prototype._run = function (s) { return (this.area.runSpeed || 330) * this.scale * (1 + SPD_RUN * (s.spd || 0)); };
  Stage.prototype._jumpH = function (s) { return (this.area.jumpH || 0) * (1 + SPD_JUMP * (s.spd || 0)); };
  // full: as high as a platform jump (ARENA.jumpH); otherwise the little hop.
  Stage.prototype._jump = function (s, full) {
    const G = 2600 * this.scale, A = this.area, J = this._jumpH(s);
    // Where there's a jumpH, no jump goes higher (the idle hop included).
    const h = A.jumpH ? (full ? J : Math.min(J, s.big * 1.3)) : s.big * 1.3;
    s.vy = Math.sqrt(2 * G * h); s.air += 0.6;
  };
  // A platform over them that a full jump reaches.
  Stage.prototype._under = function (s) {
    const A = this.area, P = A.platforms;
    if (!P || !A.jumpH) return false;
    const cx = s.x + s.bw / 2, J = this._jumpH(s);
    return P.some(p => cx >= p.left + 10 && cx <= p.right - 10 && p.h > s.air + 5 && p.h - s.air < J - 10);
  };
  // Whether the area has ladders up its walls (rungs at the wall, higher than
  // a jump): only then does a chase go up them.
  Stage.prototype._ladders = function () {
    const A = this.area;
    if (this._ladderArea !== A) {
      this._ladderArea = A;
      this._hasLadders = !!A.jumpH && (A.platforms || []).some(p => p.left - A.left <= 12 && p.h > A.jumpH);
    }
    return this._hasLadders;
  };
  // A chase on a platform (2026-12-02): at its end, the way they face, with
  // another one ahead no higher than a jump and close enough to make, jump
  // for it. Nothing ahead: they run off the end.
  Stage.prototype._gapJump = function (s) {
    const A = this.area, P = A.platforms || [], cx = s.x + s.bw / 2, h = s.air || 0;
    if (!A.jumpH || h <= 0) return false;
    const on = P.find(p => Math.abs(p.h - h) < 1 && cx >= p.left && cx <= p.right);
    // A guy too wide to get his middle over the rungs stands on them only
    // while pressed to the wall: stepping off it is his edge.
    const offWall = !on && ((s.dir > 0 && s.x <= A.left + 12) || (s.dir < 0 && s.x + s.bw >= A.right - 12));
    if (!on && !offWall) return false;
    const from = on ? (s.dir > 0 ? on.right : on.left) : cx;
    if (on && Math.abs(from - cx) > 14) return false;
    const next = P.some(p => p !== on && p.h >= h - 1 && p.h <= h + A.jumpH - 10 &&
      (s.dir > 0 ? p.left >= from - 1 && p.left - from < 180 : p.right <= from + 1 && from - p.right < 180));
    if (next) this._jump(s, true);
    return next;
  };
  // On a platform: the way to its nearer end (to drop off it).
  Stage.prototype._edgeDir = function (s) {
    const cx = s.x + s.bw / 2;
    const p = (this.area.platforms || []).find(q => Math.abs(q.h - s.air) < 1 && cx >= q.left && cx <= q.right);
    return p ? (cx - p.left < p.right - cx ? -1 : 1) : s.dir;
  };

  // ── the computer's guys in fight mode (2026-12-02 late, his ask) ─────────
  // They used to know only left and right: up on a platform they ran from
  // (or after) whoever was nearest side to side, even someone far below, and
  // ran off the end or stood flipping at the wall. Now the room is a set of
  // surfaces (the floor and each platform) and a guy gets from one to the
  // next by a jump (up, or across a gap) or by stepping off an end, steering
  // in the air like a player. Where he can stand on a surface is a range of
  // s.x (his left edge), so the wall-side rungs a wide guy stands on while
  // pressed to the wall count. _plan finds the quickest way to every surface
  // from where he is; _think picks where to go from his style (STYLES):
  // aggressive hunts, timid runs and climbs for the top, mixed swaps between
  // the two; _brain follows it a hop at a time.

  // Whether platform p is under a guy whose left edge is at x (_floor's rule).
  Stage.prototype._holds = function (x, bw, p) {
    const A = this.area, cx = x + bw / 2;
    const lo = x <= A.left + 12 ? A.left : cx, hi = x + bw >= A.right - 12 ? A.right : cx;
    return hi >= p.left && lo <= p.right;
  };
  // The surfaces and the hops between them, for a guy bw wide. 0 is the
  // floor. a..b: where his left edge can be to stand on it (a little in from
  // the ends). to: hops, each {j, up, reach} (up: a jump; else a step off
  // the end at one of offs).
  Stage.prototype._surfs = function (s) {
    const A = this.area, bw = s.bw, key = Math.round(bw) + ':' + (s.spd || 0);
    if (this._navA !== A) { this._navA = A; this._navC = new Map(); }
    let N = this._navC.get(key);
    if (N) return N;
    const lo = A.left + 10, hi = A.right - bw - 10;
    N = [{ h: 0, a: lo, b: hi, p: null, to: [], offs: [] }];
    for (const p of A.platforms || []) {
      const m = Math.min(8, (p.right - p.left) / 4);
      let a = Math.max(lo, p.left + m - bw / 2), b = Math.min(hi, p.right - m - bw / 2);
      // Against a wall: pressed to it counts, and so does the stretch out
      // from it while his middle is still over the rung.
      if (this._holds(lo, bw, p)) { a = lo; b = p.left - bw / 2 <= lo + 2 ? Math.max(b, lo + 1) : lo + 1; }
      if (this._holds(hi, bw, p)) { b = hi; a = p.right - bw / 2 >= hi - 2 ? Math.min(a, hi - 1) : hi - 1; }
      if (a > b) continue;
      // Where he drops off it: the first spot past either end where it no
      // longer holds him (none at a wall), found by stepping out a pixel at
      // a time (pressed to a wall, a wide guy is held well past the rung).
      const offs = [];
      for (const [from, dir] of [[a, -1], [b, 1]]) {
        for (let x = from; x >= lo && x <= hi; x += dir) if (!this._holds(x, bw, p)) { offs.push(x + dir * 2); break; }
      }
      N.push({ h: p.h, a, b, p, to: [], offs });
    }
    const G = 2600 * this.scale, run = this._run(s), J = this._jumpH(s);
    const v0 = Math.sqrt(2 * G * J);
    const away = (x, T) => x < T.a ? T.a - x : x > T.b ? x - T.b : 0;
    for (let i = 0; i < N.length; i++) {
      const S = N[i];
      for (let j = 0; j < N.length; j++) {
        if (i === j) continue;
        const T = N[j], dh = T.h - S.h;
        if (dh > J - 6) continue;
        if (dh >= -2) {
          // A jump: the air time up to dh and back down to it, at a run.
          const reach = run * (v0 + Math.sqrt(Math.max(0, v0 * v0 - 2 * G * Math.max(0, dh)))) / G;
          if (Math.max(0, T.a - S.b, S.a - T.b) <= reach * 0.8) S.to.push({ j, up: true, reach });
        } else {
          const reach = run * Math.sqrt(2 * -dh / G);
          const offs = S.offs.filter(x => away(x, T) <= reach * 0.85);
          if (offs.length) S.to.push({ j, up: false, offs });
        }
      }
    }
    this._navC.set(key, N);
    return N;
  };
  // Which surface someone is on (or over, in the air): an index into N.
  Stage.prototype._surfOf = function (b, N) {
    const h = this._floor(b, b.air || 0);
    if (h < 0.5) return 0;
    for (let k = 1; k < N.length; k++) if (Math.abs(N[k].h - h) < 1 && this._holds(b.x, b.bw, N[k].p)) return k;
    let best = 0, bd = Infinity;
    for (let k = 1; k < N.length; k++) {
      if (Math.abs(N[k].h - h) >= 1) continue;
      const d = Math.abs((N[k].a + N[k].b) / 2 - b.x);
      if (d < bd) { bd = d; best = k; }
    }
    return best;
  };
  // Every surface holding s up (or under him, in the air): a wide guy at a
  // wall can be on a rung and a platform at the same height at once.
  Stage.prototype._holding = function (s, N) {
    const h = this._floor(s, s.air || 0), on = [];
    if (h < 0.5) return [0];
    for (let k = 1; k < N.length; k++) if (Math.abs(N[k].h - h) < 1 && this._holds(s.x, s.bw, N[k].p)) on.push(k);
    return on.length ? on : [this._surfOf(s, N)];
  };
  // The quickest way (in seconds) from where s stands (on the surfaces
  // froms) to every surface: cost, where he lands on it (pos), the surface
  // the route starts from (src) and its first hop (first).
  Stage.prototype._plan = function (s, N, froms, t) {
    const n = N.length, run = this._run(s);
    const cost = new Array(n).fill(Infinity), pos = new Array(n), first = new Array(n).fill(-1), src = new Array(n).fill(-1);
    const done = new Uint8Array(n);
    for (const f of froms) { cost[f] = 0; pos[f] = s.x; first[f] = f; src[f] = f; }
    const bad = s.navBad || {};
    for (;;) {
      let i = -1, bc = Infinity;
      for (let k = 0; k < n; k++) if (!done[k] && cost[k] < bc) { bc = cost[k]; i = k; }
      if (i < 0) break;
      done[i] = 1;
      const S = N[i], x0 = pos[i];
      for (const e of S.to) {
        if (done[e.j] || (bad[i + '>' + e.j] || 0) > t) continue;
        const T = N[e.j];
        let take;
        if (e.up) take = clamp(clamp(x0, T.a, T.b), S.a, S.b);
        else take = e.offs.reduce((m, x) => Math.abs(x - x0) < Math.abs(m - x0) ? x : m, e.offs[0]);
        const land = clamp(take, T.a, T.b);
        const c = bc + (Math.abs(take - x0) + Math.abs(land - take)) / run + 0.35;
        if (c < cost[e.j]) { cost[e.j] = c; pos[e.j] = land; src[e.j] = src[i]; first[e.j] = src[i] === i ? e.j : first[i]; }
      }
    }
    return { cost, pos, first, src };
  };
  // Someone a guy can go after: on his feet and hittable.
  const fair = b => !(b.fly || b.drop || b.down || b.climb || b.ball || b.bench || b.dying || b.dead || shielded(b));
  // Where to go now: s.goal {k: surface, x, why} and s.mode.
  Stage.prototype._think = function (s, t, list) {
    const N = this._surfs(s), on = this._holding(s, N), S = on[0], plan = this._plan(s, N, on, t);
    const D = s.big, run = this._run(s);
    s.navS = on.join(','); s.thinkAt = t + 250 + rand() * 200;
    const style = s.fig.look.style || 'mixed';
    if (style === 'mixed' && t > (s.moodUntil || 0)) {
      s.mood = rand() < 0.5 ? 'hunt' : 'flee'; s.moodUntil = t + 6000 + rand() * 8000;
    }
    const mode = style === 'aggressive' ? 'hunt' : style === 'timid' ? 'flee' : s.mood;
    // Hunting: the one quickest to reach, a player before the computer's
    // own (by a bit), and the same one as before unless another is much nearer.
    if (mode === 'hunt') {
      let prey = null, pc = Infinity, cur = Infinity;
      for (const b of list) {
        if (b === s || !fair(b)) continue;
        const k = this._surfOf(b, N);
        if (!isFinite(plan.cost[k])) continue;
        let c = plan.cost[k] + Math.abs(b.x - plan.pos[k]) / run;
        if (b.ctrl || b.src === 'play') c *= 0.7;
        if (b === s.prey) cur = c;
        if (c < pc) { pc = c; prey = b; }
      }
      if (s.prey && prey !== s.prey && cur < pc * 1.4 + 0.3) prey = s.prey;
      if (prey) {
        s.prey = prey; s.mode = 'hunt';
        const k = this._surfOf(prey, N), T = N[k];
        // Loaded: right up to them. Not: stay close, a step off their side.
        const side = s.x + s.bw / 2 < prey.x + prey.bw / 2 ? -1 : 1;
        const loaded = t > s.moveAt;
        const gx = loaded ? prey.x + prey.bw / 2 - s.bw / 2 : prey.x + side * (prey.bw / 2 + s.bw / 2 + D * 0.2);
        s.goal = { k, x: clamp(gx, T.a, T.b), plan };
        return;
      }
      s.prey = null;
    } else s.prey = null;
    // Running away: from anyone close (height counts), to the surface
    // farthest from them that's quick to get to; timid ones like it high.
    const threats = [];
    if (mode === 'flee') {
      const cx = s.x + s.bw / 2, h = N[S].h;
      for (const b of list) {
        if (b === s || b.bench || b.dying || b.dead || b.down || b.fly) continue;
        const bh = b.climb ? hOf(b) : this._floor(b, b.air || 0), d = Math.hypot(b.x + b.bw / 2 - cx, (bh - h) * 1.3);
        if (d < 7 * Math.max(D, b.big || D)) threats.push({ x: b.x + b.bw / 2, h: bh });
      }
    }
    if (threats.length) {
      s.mode = 'flee';
      let best = null, bs = -Infinity;
      const keep = s.goal && s.goal.why === 'flee' && t < s.goal.until ? s.goal : null;
      for (let k = 0; k < N.length; k++) {
        if (!isFinite(plan.cost[k]) || plan.cost[k] > 25) continue;
        const T = N[k];
        for (const x of [T.a, T.b]) {
          const safe = Math.min(...threats.map(th => Math.hypot(x + s.bw / 2 - th.x, (T.h - th.h) * 1.3)));
          const sc = safe + (style === 'timid' ? 0.5 : 0.1) * T.h - (style === 'timid' ? 60 : 120) * plan.cost[k] + (keep && keep.k === k ? 80 : 0);
          if (sc > bs) { bs = sc; best = { k, x }; }
        }
      }
      if (best) { s.goal = { k: best.k, x: best.x, why: 'flee', until: t + 1500, plan }; return; }
    }
    // Nobody to run from or after: wander. Timid ones head for the top and
    // pace about up there; the rest jump about, now and then right up top.
    s.mode = 'wander';
    const W = s.goal && s.goal.why === 'wander' && t < s.goal.until && isFinite(plan.cost[s.goal.k]) ? s.goal : null;
    if (W) { W.plan = plan; return; }
    const top = Math.max(...N.map(q => q.h)), tops = [];
    const near = [];
    N.forEach((q, k) => { if (!isFinite(plan.cost[k])) return; if (q.h === top) tops.push(k); if (plan.cost[k] < 6) near.push(k); });
    const r = rand();
    let k = S;
    if (style === 'timid' ? r < 0.85 : r < 0.25) k = tops.length ? tops[Math.floor(rand() * tops.length)] : S;
    else if (r < (style === 'timid' ? 0.95 : 0.6) && near.length) k = near[Math.floor(rand() * near.length)];
    const T = N[k];
    s.goal = { k, x: T.a + rand() * (T.b - T.a), why: 'wander', until: t + 8000 + rand() * 10000, plan };
  };
  // One frame of a computer-run guy in fight mode: think, use the move if
  // it's loaded and someone's in reach, then run, jump or step off along the
  // route. Returns {P, lift, flow} like _drive.
  Stage.prototype._brain = function (s, t, dt, lo, hi, G, list) {
    const A = this.area, D = s.big, run = this._run(s);
    const N = this._surfs(s);
    const air = this._airborne(s);
    const mv = s.fig.look.move, M = MOVE[mv], loaded = !!M && mv !== 'none' && t > s.moveAt;
    if (!air) {
      s.navAir = null;
      if (t > (s.thinkAt || 0) || this._holding(s, N).join(',') !== s.navS || !s.goal) this._think(s, t, list);
      // The move: the cannonball when there's someone to hunt or run from
      // (not while just wandering); the fetal position with someone close;
      // the rest at anyone in reach (who stops for it, so it can't walk out
      // of reach during the wind-up).
      if (loaded) {
        if (M.wall) { if (s.mode !== 'wander') { this.play(s.key, mv); return null; } }
        else if (M.calm) { if (this._nearest(s, this._blastR(s, true) * 0.8, this._blastR(s, true) * 0.6)) { this.play(s.key, mv); return null; } }
        else {
          const tg = this._nearest(s, M.go * D + (s.bw / 2) * 0.2, D * 1.5);
          if (tg && (s.mode !== 'wander' || tg === s.prey)) {
            s.dir = (tg.x + tg.bw / 2) >= (s.x + s.bw / 2) ? 1 : -1;
            tg.pauseUntil = Math.max(tg.pauseUntil || 0, t + M.ms * M.hit[1] + 150); tg.wave = false;
            this.play(s.key, mv);
            return null;
          }
        }
      }
    }
    // S: the surface his route starts from (-1: no goal).
    const g = s.goal, S = !g ? -1 : g.plan.cost[g.k] === 0 ? g.k : g.plan.src[g.k];
    let vx = 0, jump = false;
    if (air) {
      // In the air: steer for the surface he's hopping to (a drop first
      // carries on off the end, or he'd land back where he stepped off).
      const H = s.navAir, T = H && N[H.to];
      if (T) {
        if (H.drop && s.air > H.h - 6) vx = H.dir * run;
        else {
          const aim = T.a <= lo + 0.5 && s.x < T.a + 20 ? lo - 50 : T.b >= hi - 0.5 && s.x > T.b - 20 ? hi + 50
            : clamp(s.x, Math.min(T.a + 3, (T.a + T.b) / 2), Math.max(T.b - 3, (T.a + T.b) / 2));
          vx = clamp((aim - s.x) * 8, -run, run);
        }
      } else vx = s.navVx || 0;
    } else if (g && g.k === S) {
      // Where he wants to be: go there and stand (wandering: stroll, with
      // the odd stop and wave).
      s.navEdge = null;
      const T = N[g.k], gx = clamp(g.x, T.a, T.b), dx = gx - s.x;
      const pace = s.mode === 'hunt' ? 0.8 * run : s.mode === 'flee' ? 0.9 * run : s.speed * (1 + SPD_RUN * (s.spd || 0));
      if (t < s.pauseUntil) vx = 0;
      else if (Math.abs(dx) > 3) vx = Math.sign(dx) * Math.min(pace, Math.abs(dx) * 10);
      else if (s.mode === 'wander' && rand() < dt * 0.5) {
        s.pauseUntil = t + 2000 + rand() * 5000;
        s.wave = rand() < 0.4; s.waveUntil = t + 1500 + rand() * 1500;
        g.until = Math.min(g.until, t + 2000 + rand() * 6000);
      }
      // Facing whoever he's after, standing near them.
      if (!vx && s.prey) s.dir = s.prey.x > s.x ? 1 : -1;
      if (s.mode === 'wander' && !vx && t > s.jumpAt) { jump = 'hop'; s.jumpAt = t + 3000 + rand() * 7000; }
    } else if (g) {
      // On the way: the next hop of the route.
      const k = g.plan.first[g.k], e = k >= 0 && N[S].to.find(q => q.j === k);
      const edge = S + '>' + k;
      if (s.navEdge !== edge) { s.navEdge = edge; s.navEdgeT = t; }
      if (!e) { s.thinkAt = 0; }
      else if (t - s.navEdgeT > 5000) {
        // Stuck at this hop: leave it out of his routes for a while.
        (s.navBad || (s.navBad = {}))[edge] = t + 15000; s.thinkAt = 0; s.navEdge = null;
      } else {
        const T = N[k], Sx = N[S];
        if (e.up) {
          const left = s.x < T.a ? T.a - s.x : s.x > T.b ? s.x - T.b : 0;
          const take = clamp(clamp(s.x, T.a, T.b), Sx.a, Sx.b);
          if (left <= e.reach * 0.7 || Math.abs(take - s.x) < 2) {
            jump = 'up'; vx = Math.sign(clamp(s.x, T.a, T.b) - s.x) * run;
          } else vx = Math.sign(take - s.x) * run;
          s.navAir = { to: k, drop: false, h: Sx.h };
        } else {
          const off = e.offs.reduce((m, x) => Math.abs(x - s.x) < Math.abs(m - s.x) ? x : m, e.offs[0]);
          const dir = off < s.x ? -1 : 1;
          vx = dir * run;
          s.navAir = { to: k, drop: true, dir, h: Sx.h };
        }
      }
    }
    if (vx) s.dir = vx > 0 ? 1 : -1;
    s.navVx = vx;
    s.x += vx * dt;
    // At a wall: stopped there, facing the way he means to go (no turning
    // round, which used to pull a climber off the ladder).
    if (s.x < lo) s.x = lo;
    if (s.x > hi) s.x = hi;
    if (jump && !air) this._jump(s, jump === 'up' || (this._under(s) && rand() < 0.5));
    const sp = Math.abs(vx);
    s.phase += dt * sp / D * Math.PI * 2 * 0.5;
    s.act += ((sp > 5 ? Math.min(1, sp / s.speed) : 0) - s.act) * Math.min(1, dt * 8);
    let P = mix(idlePose(t, s.wave && t < (s.waveUntil || 0)), runPose(s.phase), s.act);
    let lift = s.act * Math.abs(Math.sin(s.phase)) * D * 0.05;
    const inAir = this._fall(s, dt, G);
    if (inAir) { P = mix(P, JUMP, 0.85); lift = 0; }
    s.fxKind = null;
    return { P, lift, flow: s.act };
  };

  // Which of the area's platforms someone is standing on: a Set of their
  // indices. Remote figures count too (their height comes from snapshots).
  Stage.prototype.standing = function () {
    const A = this.area, P = A.platforms || [], on = new Set();
    for (const s of this.figs.values()) {
      if (s.bench || s.dying || s.fly || s.ball || s.climb || s.drop || s.down) continue;
      const air = s.air || 0;
      if (air < 1) continue;
      const cx = s.x + s.bw / 2;
      const lo = s.x <= A.left + 12 ? A.left : cx, hi = s.x + s.bw >= A.right - 12 ? A.right : cx;
      P.forEach((p, i) => { if (Math.abs(p.h - air) < 2 && hi >= p.left && lo <= p.right) on.add(i); });
    }
    return on;
  };

  // ── across screens (robpaaspoker.com/guy/play, 2026-12-02) ────────────────
  // Each figure is run by one screen: the overlay runs the computer's (NPCs),
  // a player's browser runs theirs. The others draw it from snapshots, about
  // 12 a second, and a hit on it goes to the screen that runs it.
  // snap(s): what one figure looks like this frame, for the other screens.
  Stage.prototype.snap = function (s) {
    const N = s.net;
    if (!N) return null;
    const r1 = v => Math.round(v * 10) / 10;
    const st = (shielded(s) ? 'G' : '') + (s.fly ? 'F' : '') + (s.down ? 'D' : '') + (s.ball ? 'B' : '') + (s.climb ? 'C' : '') +
      (s.dying ? 'X' : '') + (s.drop ? 'V' : '') + (N.hide ? 'H' : '') + (shieldUp(s) ? 'S' : '');
    return { k: s.key, z: s.size, x: r1(N.x), y: r1(N.y), a: r1(hOf(s)), d: N.d, r: Math.round(N.r),
      n: Math.round(N.n), f: N.f || 0, h: s.hp || 0, m: s.maxHp || 0, st,
      // The move it's swinging (for the other screens' guys to shield against).
      mv: s.move && !s.move.done && MOVE[s.move.name] && !MOVE[s.move.name].calm ? s.move.name : '',
      P: NET_P.map(n => Math.round(N.P[n] * 100) / 100) };
  };
  // A snapshot for a remote figure.
  Stage.prototype.feed = function (key, snap) {
    const s = this.figs.get(key);
    if (!s || !s.remote || !snap || !Array.isArray(snap.P)) return;
    snap.at = performance.now();
    s.snaps.push(snap);
    if (s.snaps.length > 30) s.snaps.splice(0, s.snaps.length - 30);
  };
  // Another screen's figure hit one of ours. by: {k, big, size, dir, x, bw,
  // mv, who} as onRemoteHit's caller sent it. False if it can't be hit now.
  Stage.prototype.hitFrom = function (key, by, power) {
    const s = this.figs.get(key);
    if (!s || s.remote || !by || s.fly || s.drop || s.ball || s.bench || s.dying || shielded(s)) return false;
    const num = (v, d) => (isFinite(+v) ? +v : d);
    const proxy = { key: String(by.k || ''), big: clamp(num(by.big, s.big), 8, 600), size: clamp(num(by.size, s.size), 8, 600),
      dir: num(by.dir, 1) < 0 ? -1 : 1, x: num(by.x, s.x), bw: num(by.bw, s.bw),
      move: MOVE[by.mv] ? { name: by.mv } : null, who: by.who && by.who.login ? by.who : null, remote: true,
      atk: clamp(Math.floor(num(by.atk, 1)), 1, 251) };
    this.knock(s, proxy, clamp(num(power, 1), 0, 2));
    return true;
  };
  // What onRemoteHit sends for the hitter.
  Stage.wireBy = function (by) {
    return { k: by.key, big: Math.round(by.big), size: Math.round(by.size || by.big), dir: by.dir, x: Math.round(by.x),
      bw: Math.round(by.bw), mv: by.move ? by.move.name : '', who: by.who || null, atk: by.atk || 1 };
  };
  // Draws a remote figure NET_LAG ms behind its newest snapshot, between the
  // two either side of then. Its state flags (flying, down...) are copied so
  // the figures here treat it as they would one of their own.
  Stage.prototype._puppet = function (s, t) {
    const B = s.snaps, g = s.fig;
    if (!B.length) return;
    const rt = performance.now() - NET_LAG;
    while (B.length > 2 && B[1].at <= rt) B.shift();
    const a = B[0], b = B[1] || B[0];
    let k = b === a ? 1 : clamp((rt - a.at) / Math.max(1, b.at - a.at), 0, 1);
    if (Math.abs(b.x - a.x) > 300 || Math.abs(b.y - a.y) > 300) k = 1;    // a respawn: no slide across
    const L = B[B.length - 1], lerp = (u, v) => u + (v - u) * k;
    const P = {};
    NET_P.forEach((n, i) => { P[n] = lerp(+a.P[i] || 0, +b.P[i] || 0); });
    const x = lerp(a.x, b.x), y = lerp(a.y, b.y);
    s.x = x; s.air = lerp(a.a, b.a); s.dir = b.d < 0 ? -1 : 1; s.rot = lerp(a.r, b.r);
    const st = String(L.st || '');
    s.fly = st.includes('F') ? (s.fly || {}) : null;
    s.down = st.includes('D') ? (s.down || {}) : null;
    s.ball = st.includes('B') ? (s.ball || {}) : null;
    s.climb = st.includes('C') ? (s.climb || {}) : null;
    s.drop = st.includes('V') ? (s.drop || {}) : null;
    s.dying = st.includes('X'); s.guard = st.includes('G'); s.shieldOn = st.includes('S');
    s.swing = MOVE[L.mv] ? String(L.mv) : '';
    if (L.m && (L.h !== s.hp || L.m !== s.maxHp)) { s.hp = L.h; s.maxHp = L.m; g.setHealth(L.h, L.m); }
    const hide = st.includes('H') ? '0' : '';
    if (g.el.style.opacity !== hide) g.el.style.opacity = hide;
    g.draw(P, b.d, t, 0.5);
    g.rotate(s.rot);
    g.nameAt(lerp(a.n, b.n));
    g.el.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px)`;
    s.drawTop = y;
    if (s.down && !s.dying && !s.fx.dizzy) {
      s.fx.dizzy = document.createElement('div'); s.fx.dizzy.className = 'rpp-fx dizzy';
      s.fx.dizzy.textContent = '\u{1F4AB}'; s.fx.dizzy.style.fontSize = Math.round(s.big * 0.45) + 'px'; this.layer.appendChild(s.fx.dizzy);
    } else if ((!s.down || s.dying) && s.fx.dizzy) { s.fx.dizzy.remove(); s.fx.dizzy = null; }
    s.fxKind = b.f || null;
    this._fx(s, x, y, t);
  };
  // A player's guy (extra.ctrl): s.input {l, r, down, jump, atk}; jump and atk are
  // presses, used up here. The move goes once every moveEvery ms, counted
  // from the press (2026-12-02, by request: Shift, once every 5 s).
  // Momentum (same night, his ask: "run, jump, and karate kick someone"):
  // s.mvx is their sideways speed. It builds up while a key is held, carries
  // on through a jump with no key held (keys only steer in the air) and
  // through a move (_carry), and only the ground's friction stops it.
  Stage.prototype._drive = function (s, t, dt, lo, hi, G) {
    const I = s.input || (s.input = {}), D = s.big, mv = s.fig.look.move;
    const want = (I.r ? 1 : 0) - (I.l ? 1 : 0);
    const onFeet = !this._airborne(s);
    // Down held with the jump (2026-12-03, his ask): off the platform or rung
    // they stand on, down through it. Platforms are one-way (_floor), so feet
    // a pixel under its top are below it and they fall. On the floor it's a jump.
    if (I.jump) { I.jump = false; if (onFeet) { if (I.down && s.air > 0.5) { s.air -= 1; s.vy = 0; } else this._jump(s, true); } }
    // W: a wave, for two seconds (2026-12-02, his ask). It shows standing;
    // running, the run pose takes over the arm.
    if (I.wave) { I.wave = false; s.waveUntil = t + 2000; }
    // Ctrl: the shield, when it's ready.
    if (I.shield) { I.shield = false; this.shieldOn(s, t); }
    if (I.atk) {
      I.atk = false;
      // Shield up: the press does nothing and the move stays loaded.
      if (t >= s.moveAt && MOVE[mv] && !shieldUp(s)) { s.moveAt = t + this.moveEvery; this.play(s.key, mv); }
    }
    const speed = this._run(s);
    if (want) s.dir = want;
    const rate = want ? (onFeet ? 12 : 4) : (onFeet ? 9 : 0.3);
    s.mvx = (s.mvx || 0) + (want * speed - (s.mvx || 0)) * Math.min(1, dt * rate);
    if (Math.abs(s.mvx) < 2 && !want) s.mvx = 0;
    s.x += s.mvx * dt;
    if (s.x <= lo || s.x >= hi) { s.x = clamp(s.x, lo, hi); s.mvx = 0; }
    const run = Math.min(1, Math.abs(s.mvx) / speed);
    s.phase += dt * Math.abs(s.mvx) / D * Math.PI * 2 * 0.5;
    s.act += ((onFeet ? run : want ? 1 : run) - s.act) * Math.min(1, dt * 10);
    const inAir = this._fall(s, dt, G);
    let P = mix(idlePose(t, t < (s.waveUntil || 0)), runPose(s.phase), s.act);
    if (inAir) P = mix(P, JUMP, 0.85);
    s.fxKind = null;
    return { P, lift: inAir ? 0 : s.act * Math.abs(Math.sin(s.phase)) * D * 0.05, flow: s.act };
  };

  // Up goes the shield, if it's ready and they're on their feet or in the air.
  Stage.prototype.shieldOn = function (s, t) {
    // Not mid-move either (2026-12-03, his ask: attack or shield, never both),
    // the cannonball's run to the wall included.
    if (t < (s.shieldAt || 0) || s.fly || s.down || s.drop || s.dying || s.bench || s.ball || s.climb || s.move || s.wallGo) return false;
    s.shieldUntil = t + SHIELD_MS + SHIELD_PT * (s.shd || 0);
    s.shieldAt = t + SHIELD_EVERY;
    return true;
  };
  // The computer's guys: half the time, someone close swinging a move their
  // way gets the shield (once per swing).
  Stage.prototype._autoShield = function (s, list, t) {
    if (t < (s.shieldAt || 0) || shieldUp(s)) return;
    const cx = s.x + s.bw / 2;
    for (const b of list) {
      if (b === s || b.dying || b.bench) continue;
      const mv = b.remote ? b.swing : b.move && !b.move.done ? b.move.name : '', M = MOVE[mv];
      if (!M || M.calm || !M.reach) continue;
      const dx = (cx - (b.x + b.bw / 2)) * b.dir;
      if (dx < -b.big * 0.3 || dx > M.reach[1] * b.big + b.bw / 2 + s.bw / 2 + b.big) continue;
      if (Math.abs(hOf(b) - hOf(s)) > (s.big + b.big) * 0.75) continue;
      const seen = s.sawSwing || (s.sawSwing = {});
      if (seen[b.key] > t) continue;
      seen[b.key] = t + 1500;
      if (rand() < 0.5 && this.shieldOn(s, t)) return;
    }
  };

  Stage.prototype.tick = function () {
    const now = performance.now(), dt = Math.min(0.1, (now - this.last) / 1000);
    this.last = now;
    const t = Date.now(), A = this.area, G = 2600 * this.scale;
    const list = [...this.figs.values()];
    if (this.bombs && this.bombs.length) this._bombTick();
    for (const s of list) {
      const g = s.fig, D = s.big;
      if (s.remote) { this._puppet(s, t); continue; }
      const lo = A.left + 10, hi = A.right - s.bw - 10;
      let x, y, rot = 0;
      if (this.place === 'screen') {
        s.x += s.vx * dt; s.y += s.vy * dt;
        if (s.x < 0) { s.x = 0; s.vx = Math.abs(s.vx); }
        if (s.x > A.W - s.bw) { s.x = A.W - s.bw; s.vx = -Math.abs(s.vx); }
        if (s.y < g.top) { s.y = g.top; s.vy = Math.abs(s.vy); }
        if (s.y > A.H - g.h - g.big * 0.5) { s.y = A.H - g.h - g.big * 0.5; s.vy = -Math.abs(s.vy); }
        s.phase += dt * 11;
        g.nameAt(g.draw(flyPose(s.phase), s.vx < 0 ? -1 : 1, t, 0.8));
        g.rotate(0);
        s.drawTop = s.y;
        g.el.style.transform = `translate(${s.x.toFixed(1)}px, ${s.y.toFixed(1)}px)`;
        continue;
      }
      if (s.bench) {
        // On the bench: standing where they were put, breathing, nothing else.
        // benchLift raises them; benchRow 1 puts the name a line lower, so
        // packed names can alternate rows.
        const foot = g.draw(idlePose(t, false), s.dir, t, 0);
        g.rotate(0);
        y = A.ground - (s.benchLift || 0) - foot; s.drawTop = y;
        g.nameAt(foot + (s.benchRow || 0) * 20);
        g.el.style.transform = `translate(${s.x.toFixed(1)}px, ${y.toFixed(1)}px)`;
        continue;
      }
      let P, lift = 0, flow = s.act, face = 1;
      // Knocked about, dropped in or landing hard: their run is gone.
      if (s.mvx && (s.drop || s.fly || s.ball || s.down || s.climb || s.wallGo || s.landT && t - s.landT < 450)) s.mvx = 0;
      // A player's jump calls off the wall cannonball (same night, his ask):
      // on the way to the wall they jump instead; on the wall they let go and
      // drop. Once they've kicked off into the ball it's too late. The move
      // still waits its 5 s.
      if (s.ctrl && s.input && s.input.jump && (s.wallGo || (s.climb && s.climb.slip == null))) {
        if (s.climb) { s.air = s.climb.h; s.climb = null; s.vy = 0; s.input.jump = false; }
        else { s.wallGo = false; s.wallSide = null; }
      }
      if (this.fight && !s.ctrl && !s.bench) this._autoShield(s, list, t);
      if (s.drop) {
        // Falling in from the top, arms up; landing knocks over anyone under them.
        const Dr = s.drop;
        if (t >= Dr.at) {
          g.el.style.visibility = '';
          const was = s.air;
          Dr.vy -= G * dt; s.air += Dr.vy * dt;
          // Through the ladders and the top row (2026-12-02): a drop-in lands
          // on the floor or the low platforms, as it did before them.
          const fl = this._floor(s, Math.min(was, DROP_LAND));
          if (s.air <= fl && Dr.vy <= 0) {
            s.air = fl; s.drop = null; s.landT = t; s.pauseUntil = t + 700; s.act = 0;
            this.burst('dust', s.x + s.bw / 2, A.ground - fl, D * 1.4, 1);
            this.burst('dust', s.x + s.bw / 2, A.ground - fl, D * 1.4, -1);
            // Calm: a drop-in lands without knocking anyone over.
            if (!this.calm) for (const b of list) {
              if (b === s || b.fly || b.drop || b.climb || b.ball || b.bench || b.dying || shielded(b)) continue;
              if (Math.abs((b.air || 0) - fl) > D) continue;
              if (Math.abs((b.x + b.bw / 2) - (s.x + s.bw / 2)) < (D + b.big) * 0.45) {
                s.move = { name: 'doublejump', hit: new Set() };
                this.knock(b, s, 0.7);
                s.move = null;
              }
            }
          }
        }
        P = s.drop ? JUMP : mix(idlePose(t, false), LAND, 1); flow = 1;
      }
      if (P) { /* dropping */ }
      else if (s.landT && t - s.landT < 450) {
        // Crouched from the landing, then up.
        P = mix(LAND, idlePose(t, false), ease((t - s.landT) / 450)); flow = 0;
      } else if (s.fly) {
        // Knocked flying: tumbling, bouncing off the ends, then down.
        const F = s.fly, was = s.air;
        s.x += F.vx * dt; s.air += F.vy * dt; F.vy -= G * dt; s.rot += F.vr * dt;
        // Only bounce when heading into an end: one falling off a wall starts
        // past it and drifts back in.
        if (s.x < lo && F.vx <= 0) { s.x = lo; F.vx = Math.abs(F.vx) * 0.6; F.vr = -F.vr; }
        if (s.x > hi && F.vx >= 0) { s.x = hi; F.vx = -Math.abs(F.vx) * 0.6; F.vr = -F.vr; }
        const fl = this._floor(s, was);
        if (s.air <= fl && F.vy < 0) {
          s.air = fl;
          if (Math.abs(F.vy) > 520 * this.scale) { F.vy = -F.vy * 0.35; F.vx *= 0.55; F.vr *= 0.5; }
          else {
            s.fly = null; s.rot = F.vx > 0 ? 90 : -90; s.down = { t0: t }; s.safeUntil = t + SAFE_MS;
            this.burst('dust', s.x + s.bw / 2, A.ground - fl, D, 1);
            this.burst('dust', s.x + s.bw / 2, A.ground - fl, D, -1);
          }
        }
        s.phase += dt * 16;
        P = flyPose(s.phase); flow = 1; rot = s.rot;
      } else if (s.ball) {
        // Cannonball off the wall: tucked and spinning, then the splash.
        const B = s.ball, was = s.air;
        s.x += B.vx * dt; s.air += B.vy * dt; B.vy -= G * dt; s.rot += B.vr * dt;
        if (s.x < lo && B.vx < 0) { s.x = lo; B.vx = -B.vx * 0.5; }
        if (s.x > hi && B.vx > 0) { s.x = hi; B.vx = -B.vx * 0.5; }
        P = TUCK; rot = s.rot; flow = 1;
        // Through every platform, ladders and top row too (2026-12-02, his
        // ask): it lands on the floor.
        const fl = 0;
        if (s.air <= fl && B.vy < 0) {
          s.air = fl; s.ball = null; s.rot = 0; rot = 0;
          s.landT = t; s.pauseUntil = t + 900; s.act = 0;
          this.splash(s, list, t, { self: 0 });
        }
      } else if (s.down) {
        // Lying dazed, then up again.
        const k = (t - s.down.t0) / 1400;
        P = idlePose(t, false);
        if (s.dying) {
          // Out of health: lies there, then a puff and off (the caller sends
          // them back to the bench).
          rot = s.rot;
          if (k >= 1 && !s.dead) {
            s.dead = true;
            this.burst('pop', s.x + s.bw / 2, A.ground - s.air - D * 0.4, D * 1.6, 1);
            g.el.style.transition = 'opacity .3s'; g.el.style.opacity = '0';
            if (this.onDie) setTimeout(() => this.onDie(s), 300);
          }
        } else if (k < 1) rot = s.rot;
        else if (k < 1.3) rot = s.rot * (1 - ease((k - 1) / 0.3));
        else { s.down = null; s.rot = 0; s.pauseUntil = t + 400; }
        if (k < 1.1) {
          if (!s.fx.dizzy) { s.fx.dizzy = document.createElement('div'); s.fx.dizzy.className = 'rpp-fx dizzy';
            s.fx.dizzy.textContent = '\u{1F4AB}'; s.fx.dizzy.style.fontSize = Math.round(D * 0.45) + 'px'; this.layer.appendChild(s.fx.dizzy); }
        } else if (s.fx.dizzy) { s.fx.dizzy.remove(); s.fx.dizzy = null; }
        flow = 0;
      } else if (s.climb) {
        // Up the wall, hands on it; at the top a scramble, then off backwards
        // (the fly code above lands them and lays them out dazed).
        const C = s.climb;
        const wallX = C.side < 0 ? A.left + D * 0.4 - s.bw / 2 : A.right - D * 0.4 - s.bw / 2;
        s.x += (wallX - s.x) * Math.min(1, dt * 8);
        s.dir = C.side;
        if (C.slip == null) {
          C.h = Math.min(C.top, C.h + C.speed * dt);
          s.phase += dt * clamp(C.speed / D * 2.2, 5, 14);
          P = climbPose(s.phase);
          if (C.h >= C.top) C.slip = t;
        } else {
          // At the top: crouch against the wall, then kick off it into a ball.
          const k = Math.min(1, (t - C.slip) / 350);
          P = mix(climbPose(s.phase), TUCK, ease(k));
          if (k >= 1) {
            s.climb = null; s.air = C.h; s.dir = -C.side;
            s.ball = { vx: -C.side * (520 + 300 * rand()) * this.scale, vy: 380 * this.scale,
              vr: -C.side * (620 + 200 * rand()) };
            if (!s.ctrl) s.moveAt = t + this.moveEvery * (0.8 + rand() * 0.4);
          }
        }
        lift = s.climb ? C.h : 0;
        flow = 0.3;
      } else if (s.move) {
        const M = MOVE[s.move.name], k = (t - s.move.t0) / M.ms;
        // Since the last frame, so a slow frame can't skip the part that hits.
        const k0 = s.move.k == null ? 0 : s.move.k;
        s.move.k = k;
        const hitting = k0 <= M.hit[1] && k >= M.hit[0];
        if (k >= 1) { s.move.done = true; }
        if (s.move) {
          const o = movePose(s.move.name, Math.min(k, 0.999), idlePose(t, false), t);
          P = o.P; lift = o.lift * D; rot = o.rot * s.dir; flow = 0.6 + o.vx / 10; face = o.face || 1;
          s.x = clamp(s.x + s.dir * o.vx * D * dt, lo, hi);
          // A player's run carries into the move: slides on, slowing on the
          // ground, hardly at all in the air.
          if (s.ctrl && s.mvx) {
            s.mvx *= Math.max(0, 1 - dt * (this._airborne(s) ? 0.3 : 2.5));
            s.x += s.mvx * dt;
            if (s.x <= lo || s.x >= hi) { s.x = clamp(s.x, lo, hi); s.mvx = 0; }
          }
          // Used in the air or slid off a platform: still falling.
          this._fall(s, dt, G);
          s.fxKind = o.fx;
          if (hitting) {
            for (const b of list) {
              if (b === s || b.fly || b.drop || b.ball || b.bench || b.dying || shielded(b) || s.move.hit.has(b)) continue;
              // Only someone at about their height (not on a platform overhead).
              // A climber counts: kicked off the wall (2026-12-02, his ask).
              if (Math.abs(hOf(b) - (s.air || 0)) > (D + b.big) * 0.75) continue;
              const d = ((b.x + b.bw / 2) - (s.x + s.bw / 2)) * s.dir;
              if (d >= M.reach[0] * D - b.big * 0.25 && d <= M.reach[1] * D + b.big * 0.25) {
                s.move.hit.add(b);
                this.knock(b, s, M.power);
              }
            }
          }
          if (s.move.done) {
            // The fetal position goes off: a blast a bit smaller than the
            // cannonball's, then back on their feet out of a crouch.
            if (s.move.name === 'fetal') { this.splash(s, list, t, { fetal: true, self: 0, boom: true }); s.landT = t; s.pauseUntil = t + 700; }
            s.move = null; s.fxKind = null;
            if (!s.ctrl) s.moveAt = t + this.moveEvery * (0.8 + rand() * 0.4);
          }
        } else {
          s.fxKind = null;
          P = idlePose(t, false);
        }
      }
      if (!P && s.ctrl && !s.wallGo) {
        // A player's guy: their keys, not the computer.
        const r = this._drive(s, t, dt, lo, hi, G);
        P = r.P; lift = r.lift; flow = r.flow;
      }
      if (!P && this.fight && !s.ctrl && !s.wallGo) {
        // The computer's guy, platforms and all (_brain); null: he has just
        // started his move (the cannonball's run to the wall goes below).
        const r = this._brain(s, t, dt, lo, hi, G, list);
        if (r) { P = r.P; lift = r.lift; flow = r.flow; }
        else if (!s.wallGo) { P = idlePose(t, false); flow = 0; }
      }
      if (!P) {
        // Running along the ground: the odd stop (sometimes with a wave), the
        // odd jump with arms up, a turn at either end, and the move now and then.
        // The move loads every 2 minutes or so and stays loaded until they run
        // into a guy on their feet they can hit; then they turn to them and
        // use it (2026-12-02, by request: no chasing, never at nobody).
        // Fetal position hits no one, so it goes off as soon as it loads.
        // Fight mode (opts.fight, the overlay; 2026-12-02, by request): with
        // the move loaded they hunt the nearest guy on his feet and use it on
        // him; without it they run from anyone close (backed into a wall, they
        // turn and jump back past), and stroll once nobody is near. Fetal runs
        // into the crowd first; the cannonball still heads for a wall.
        const mv = s.fig.look.move;
        s.chase = false;
        let pace = 1, flee = false;
        const loaded = !(this.calm && !s.ctrl) && mv !== 'none' && MOVE[mv] && t > s.moveAt;
        const airNow = this._airborne(s);
        let prey = null;
        // Mid-jump after someone (up a ladder, across a gap): still after
        // them, the same way, at the same pace, with no stop or turn.
        const hunted = s.hunt;
        s.hunt = false;
        if (loaded && airNow && hunted && !s.wallGo) {
          s.chase = true; s.hunt = true; pace = s.huntPace || 2.2; s.wave = false;
          // The way they set off: touching a wall turns a guy round (below),
          // which pulled a climber off the ladder mid-jump.
          if (s.huntDir) s.dir = s.huntDir;
        } else if (loaded && !airNow && !s.wallGo) {
          const M = MOVE[mv];
          prey = this.fight ? this._nearest(s, A.right - A.left) : null;
          if (M.wall || (M.calm && (!prey || this._nearest(s, this._blastR(s, true) * 0.8, this._blastR(s, true) * 0.6)))) this.play(s.key, mv);
          else if (M.calm) s.chase = true;
          else {
            const tg = this._nearest(s, M.go * D + (s.bw / 2) * 0.2, D * 1.5);
            if (tg) {
              s.dir = (tg.x + tg.bw / 2) >= (s.x + s.bw / 2) ? 1 : -1;
              // The one about to be hit stops until it lands, so it can't
              // walk out of reach during the wind-up.
              tg.pauseUntil = Math.max(tg.pauseUntil, t + M.ms * M.hit[1] + 150); tg.wave = false;
              this.play(s.key, mv);
            } else if (prey) s.chase = true;
          }
          if (s.chase) {
            const pcx = prey.x + prey.bw / 2, cx = s.x + s.bw / 2;
            s.dir = pcx >= cx ? 1 : -1; pace = 2.2; s.wave = false;
            // Up on a platform: jump when under them. Below: off the end.
            const up = (prey.air || 0) - (s.air || 0), dx = Math.abs(pcx - cx);
            // Up the ladders after them (2026-12-02, his ask: an NPC stood
            // stuck at the wall once you climbed). Where they stand (not where
            // a jump has them) is more than a jump over: to the ladder on
            // their side (or on, if already on one), and up it rung by rung,
            // jumping while pressed to the wall. On a platform they run at a
            // player's pace and jump the gaps toward them.
            const pH = this._floor(prey, prey.air || 0), atL = s.x <= lo + 2, atR = s.x >= hi - 2;
            const onLadder = (s.air || 0) > 0 && (atL || atR);
            const climb = this._ladders() && (pH - (s.air || 0) > (A.jumpH || 0) - 10 || (onLadder && pH - (s.air || 0) > 40));
            if (climb) {
              const side = onLadder ? (atL ? -1 : 1) : pcx < (A.left + A.right) / 2 ? -1 : 1;
              s.dir = side;
              if (side < 0 ? atL : atR) this._jump(s, true);
            } else if (up > 40 && dx < Math.max(prey.bw, s.bw) && this._under(s)) this._jump(s, true);
            else if (up < -40 && dx < D * 2.5) s.dir = this._edgeDir(s);
            else if ((s.air || 0) > 0 && up > -40) this._gapJump(s);
            if ((s.air || 0) > 0) pace = Math.max(pace, (A.runSpeed || 330) * this.scale / s.speed);
            s.hunt = true; s.huntPace = pace; s.huntDir = s.dir;
          }
        } else if (this.fight && !loaded && !s.move && !s.wallGo && !s.climb) {
          // Away from whoever is closest, if they're within 5 head widths.
          const cx = s.x + s.bw / 2;
          let th = null, bd = Infinity;
          for (const b of list) {
            if (b === s || b.bench || b.dying || b.ball || b.climb || (b.drop && b.air > 0)) continue;
            const d = Math.abs(b.x + b.bw / 2 - cx);
            if (d < bd) { bd = d; th = b; }
          }
          if (th && bd < 5 * Math.max(D, th.big)) {
            flee = true; pace = 1.4; s.wave = false;
            if (t > (s.turnUntil || 0)) {
              s.dir = (th.x + th.bw / 2) > cx ? -1 : 1;
              if ((s.dir < 0 && s.x <= lo + 4) || (s.dir > 0 && s.x >= hi - 4)) {
                s.dir = -s.dir; s.turnUntil = t + 1500;
                if (!this._airborne(s)) this._jump(s, false);
              }
            }
          }
        }
        // Knocked about on the way to the wall: still that wall.
        if (s.wallGo && s.wallSide) s.dir = s.wallSide;
        // wallGo: off to a wall to climb it, a bit quicker and no stops. A
        // player's guy goes at 1.5x their own run (same night, his ask: it was
        // the computer's walk x 2.2, a third of that).
        const wallPace = s.ctrl ? 1.5 * this._run(s) / s.speed : 2.2 * (1 + SPD_RUN * (s.spd || 0));
        const keen = s.chase || s.wallGo || flee;
        const moving = (s.chase || s.wallGo) ? true : t > s.pauseUntil;
        if (moving) {
          s.x += s.dir * s.speed * (s.wallGo ? wallPace : pace) * dt;
          // About 40% of the time walking, the rest standing (2026-12-02, by
          // request: half the walking; was a stop every ~8 s for 1-3.5 s).
          // A stop is 3-9 s now, so a wave only lasts the first 1.5-3 s of it.
          if (!keen && rand() < dt * 0.25) {
            s.pauseUntil = t + 3000 + rand() * 6000;
            s.wave = rand() < 0.4; s.waveUntil = t + 1500 + rand() * 1500;
          }
          if (!keen && rand() < dt * 0.04) s.dir *= -1;
          s.phase += dt * s.speed * (s.wallGo ? wallPace : pace) / D * Math.PI * 2;
        }
        if (s.wallGo && (s.x <= lo || s.x >= hi)) {
          // At the wall: up it, about halfway (40-60% of the area's height),
          // in about 26 to 39 s whatever their size (half speed, then a third
          // of that, 2026-12-02, by request: slow enough to be kicked off; half
          // that again 2026-12-03, then 70% of the 2026-12-02 speed the same
          // night, his ask: half was "far too slow"). Then a quarter of the way
          // up (22-28%) at half as fast again as that, about 9 to 13 s
          // (2026-12-03, his ask: "almost never going to happen"); 30% faster
          // again after he watched it; then, his ask, the very first speed
          // (2026-12-02, before any slowing: half the room in 3-4.5 s), keeping
          // the quarter height: about 1.5 to 2.3 s. Then 20% slower than that
          // (his ask): about 1.9 to 2.8 s. Then one speed for all: a quarter of
          // the room in CLIMB_S 4 s, so a climb from the floor takes about 4 s
          // and one started higher just gets there sooner (his ask).
          s.x = clamp(s.x, lo, hi);
          // From where they are (2026-12-02, his report: set off on a rung or
          // in the air it started from the floor's count on top of their
          // height, shot up and lost its place): the climb takes over their
          // height, and goes at least a bit higher, never past the room.
          const room = A.ground - (A.top || 0), h0 = s.air || 0, CLIMB_S = 4;
          let top = room * (0.22 + rand() * 0.06);
          top = Math.min(Math.max(top, h0 + room * 0.1), Math.max(h0, room - 150));
          s.air = 0; s.vy = 0;
          s.climb = { side: s.x <= lo ? -1 : 1, h: h0, top, speed: room * 0.25 / CLIMB_S, slip: null };
          s.wallGo = false; s.jumpT = -1; s.wave = false;
        }
        if (s.x < lo) { s.x = lo; s.dir = 1; }
        if (s.x > hi) { s.x = hi; s.dir = -1; }
        s.act += ((moving ? 1 : 0) - s.act) * Math.min(1, dt * 8);
        P = mix(idlePose(t, s.wave && t < (s.waveUntil || 0)), runPose(s.phase), s.act);
        lift = s.act * Math.abs(Math.sin(s.phase)) * D * 0.05;
        // Jumps are real now (2026-12-02, platforms): up, gravity, land on
        // the floor or a platform; walking off one, they fall. Every 3-10 s a
        // hop, and under a platform mostly a full jump up onto it. Not for a player on the way to the wall: their Space calls it off (it must find them on their feet).
        const inAir = this._fall(s, dt, G);
        if (!inAir && t > s.jumpAt && !s.ctrl) {
          this._jump(s, this._under(s) && rand() < 0.7);
          s.jumpAt = t + 3000 + rand() * 7000;
        }
        if (inAir) { P = mix(P, JUMP, 0.85); lift = 0; }
        flow = s.act;
        s.fxKind = null;
      }
      const foot = g.draw(P, s.dir * face, t, flow);
      g.rotate(rot);
      // Upright, the lower foot is on the ground; turned over, the middle of
      // the body sits just above it.
      const fr = Math.abs(Math.sin(rot * Math.PI / 180));
      const stand = A.ground - foot - lift - s.air, lie = A.ground - D * PIVOT - D * 0.3 - s.air;
      y = stand * (1 - fr) + lie * fr;
      x = s.x;
      s.drawTop = y;
      // Under the feet (in the air too); lying down, on the ground.
      const fn = s.fly || s.ball ? 0 : fr;
      const nAt = foot * (1 - fn) + (A.ground - s.air - y) * fn;
      g.nameAt(nAt);
      g.el.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px)`;
      this._fx(s, x, y, t);
      // What the other screens draw of it (snap).
      s.net = { x, y, d: s.dir * face, r: rot, P, n: nAt, f: s.fxKind,
        hide: !!s.dead || g.el.style.visibility === 'hidden' };
    }
  };

  // Effects that follow a figure: the punch's fire, the slide's dust, the
  // kick's swish, the dazed stars.
  Stage.prototype._fx = function (s, x, y, t) {
    const g = s.fig, p = g.pts, D = s.big, kind = s.fxKind;
    // The shield's bubble: half the guy's height across, on his middle (it
    // went round the whole guy, 1.2x, until 2026-12-03, his ask).
    if (shieldUp(s) && !s.dead) {
      if (!s.fx.shield) { s.fx.shield = document.createElement('div'); s.fx.shield.className = 'rpp-fx shield'; this.layer.appendChild(s.fx.shield); }
      const r = g.h * 0.25, cy = y + g.h * 0.52;
      const e = s.fx.shield;
      e.style.width = e.style.height = (r * 2).toFixed(1) + 'px';
      e.style.borderWidth = Math.max(2, D * 0.04).toFixed(1) + 'px';
      e.style.transform = `translate(${(x + s.bw / 2 - r).toFixed(1)}px, ${(cy - r).toFixed(1)}px)`;
    } else if (s.fx.shield) { s.fx.shield.remove(); s.fx.shield = null; }
    if (kind === 'charge') {
      if (!s.fx.fire) { s.fx.fire = document.createElement('div'); s.fx.fire.className = 'rpp-fx fire'; this.layer.appendChild(s.fx.fire); }
      const k = s.move ? Math.min(1, (t - s.move.t0) / (MOVE.punch.ms * 0.46)) : 1;
      const r = D * (0.25 + 0.45 * k) * (0.9 + 0.2 * Math.sin(t / 40));
      const e = s.fx.fire;
      e.style.width = e.style.height = (r * 2).toFixed(1) + 'px';
      e.style.transform = `translate(${(x + p.hA.x - r).toFixed(1)}px, ${(y + p.hA.y - r).toFixed(1)}px)`;
    } else if (s.fx.fire) { s.fx.fire.remove(); s.fx.fire = null; }
    if (kind === 'blast' && !s.blasted) { s.blasted = true; this.burst('blast', x + p.hA.x + s.dir * D * 0.5, y + p.hA.y, D, s.dir, true); }
    if (kind !== 'blast' && kind !== 'charge') s.blasted = false;
    if (kind === 'swish' && !s.swished) {
      s.swished = true;
      const at = s.move && s.move.name === 'uppercut' ? p.hA : p.fA;
      this.burst('swish', x + at.x, y + at.y, D, s.dir, true);
    }
    if (kind === 'slam' && !s.slammed) {
      s.slammed = true;
      const gx = x + s.bw / 2, gy = y + Math.max(p.fA.y, p.fB.y);
      for (let i = 0; i < 3; i++) { this.burst('dust', gx, gy, D * 1.6, 1, true); this.burst('dust', gx, gy, D * 1.6, -1, true); }
      this.burst('pop', gx, gy, D * 1.4, 1, true);
    }
    if (kind !== 'slam') s.slammed = false;
    if (kind !== 'swish') s.swished = false;
    if (kind === 'dust' && (!s.dustAt || t - s.dustAt > 45)) {
      s.dustAt = t;
      this.burst('dust', x + (p.fA.x + p.fB.x) / 2, y + Math.max(p.fA.y, p.fB.y), D, s.dir, true);
    }
    if (s.fx.dizzy) {
      const e = s.fx.dizzy;
      const hx = x + s.bw / 2 + (s.rot < 0 ? -1 : 1) * D * (PIVOT - 1 + HEAD / 2 + 0.1), hy = y + D * 0.6;
      e.style.transform = `translate(${(hx - D * 0.22).toFixed(1)}px, ${(hy - D * 0.5 + Math.sin(t / 120) * D * 0.06).toFixed(1)}px)`;
    }
  };

  // The platforms of an area, drawn into layer (the same coordinates as the
  // figures). Returns the elements, to show or hide. ghost: hidden until
  // someone stands on one (Stage.standing, the caller lights them).
  function drawPlatforms(layer, area, ghost) {
    css();
    return (area.platforms || []).map(p => {
      const e = div('rpp-plat' + (ghost ? ' ghost' : ''));
      e.style.left = p.left + 'px'; e.style.width = (p.right - p.left) + 'px';
      e.style.top = (area.ground - p.h) + 'px';
      layer.appendChild(e);
      return e;
    });
  }

  root.RPPGuy = { BODY, LEGS, COLORS, SKINS, HEADS, HAIR, EYES, BROWS, MOUTHS, GLASSES, BEARDS, SCARS, HATS, TOPS, PANTS,
    SHOES, MOVES, STYLES, MOVE, HEAD, ARENA, sanitize, create, Stage, faceSvg, nameFace, nameMove, nameStyle, randomLook, drawPlatforms,
    STATS, statPoints, statsFor, cleanStats,
    // What a figure fights with, for Stage.add's extra: {maxHp, atk, shd, blast, spd}.
    // seed (their login): unspent points go to random stats (autoSpend).
    fightExtra: (look, months, seed) => { const f = statsFor(look, months); return seed ? autoSpend(f, seed) : { maxHp: f.maxHp, atk: f.atk, shd: f.shd, blast: f.blast, spd: f.spd }; },
    autoSpend,
    SHIELD_MS, SHIELD_PT, SHIELD_EVERY,
    poses: { runPose, idlePose, flyPose, mix, JUMP }, movePose };
})(window);
