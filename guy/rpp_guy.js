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
 * A figure is the person's Twitch picture for a head on a stick body. A look
 * ({color, hat, top, outfit, move}) from the guys Worker colours the body and
 * adds a hat, a top and a move. The Worker (C:\StreamScripts\guys-relay)
 * checks looks against the same lists: keep the keys in step.
 *
 * Stage runs figures in an area: running, stopping, waving, jumping, each
 * one's move every couple of minutes, and anyone a move connects with goes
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

  const COLORS = {
    gold: ['Gold', '#C9A84C'], cream: ['Cream', '#E8E2D6'], red: ['Red', '#E0483E'],
    orange: ['Orange', '#F08A24'], yellow: ['Yellow', '#F2D03B'], green: ['Green', '#4CC26A'],
    teal: ['Teal', '#2EC4B6'], blue: ['Blue', '#4A90E2'], purple: ['Purple', '#9B5DE5'],
    pink: ['Pink', '#F15BB5'], silver: ['Silver', '#A8B0B8'], black: ['Black', '#262626'],
    white: ['White', '#FFFFFF'],
  };
  const HATS = { none: 'No hat', cap: 'Cap', cowboy: 'Cowboy hat', tophat: 'Top hat', beanie: 'Beanie',
    party: 'Party hat', wizard: 'Wizard hat', headband: 'Headband', viking: 'Viking helmet' };
  const TOPS = { none: 'Nothing', tshirt: 'T-shirt', vest: 'Vest', jacket: 'Jacket', hoodie: 'Hoodie', cape: 'Cape' };
  const MOVES = { none: 'None', kick: 'Karate kick', doublejump: 'Double jump', punch: 'Fire punch', slide: 'Power slide' };
  // How far each hat reaches above the head, so the name and badge clear it.
  const HAT_UP = { none: 0, cap: 0.06, cowboy: 0.2, tophat: 0.55, beanie: 0.2, party: 0.65, wizard: 0.8,
    headband: 0, viking: 0.3 };

  function sanitize(l) {
    l = l || {};
    return { color: COLORS[l.color] ? l.color : '', hat: HATS[l.hat] ? l.hat : 'none',
      top: TOPS[l.top] ? l.top : 'none', outfit: COLORS[l.outfit] ? l.outfit : 'red',
      move: MOVES[l.move] ? l.move : 'none', text: COLORS[l.text] ? l.text : '' };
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
  const short = (s, n) => { s = String(s || ''); return s.length > n ? s.slice(0, n - 1) + '…' : s; };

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
  function mix(a, b, k) { const o = {}; for (const n in a) o[n] = a[n] + (b[n] - a[n]) * k; return o; }

  // ── moves ──────────────────────────────────────────────────────────────────
  // ms: how long; hit: the part of it that connects; reach: where, in the
  // mover's head diameters ahead of their middle; power: how hard.
  const MOVE = {
    kick:       { ms: 1150, hit: [0.26, 0.6],  reach: [0.1, 1.15], power: 1,   go: 0.7 },
    doublejump: { ms: 1400, hit: [0.3, 0.75],  reach: [-0.5, 0.7], power: 0.8, go: 1 },
    punch:      { ms: 1700, hit: [0.46, 0.68], reach: [0.1, 1.35], power: 1.5, go: 1.8 },
    slide:      { ms: 1500, hit: [0.05, 0.85], reach: [0, 1.05],   power: 1.1, go: 2.2 },
  };
  const CHAMBER = { lean: -0.1, tA: 1.5, kA: 2.2, tB: -0.05, kB: 0.15, uA: 0.9, fA: 2.4, uB: 0.5, fB: 2.0 };
  const KICK = { lean: -0.45, tA: 1.75, kA: 0, tB: -0.15, kB: 0.05, uA: 0.6, fA: 1.9, uB: -0.9, fB: -0.4 };
  const TUCK = { lean: 0.3, tA: 1.6, kA: 2.4, tB: 1.4, kB: 2.3, uA: 1.0, fA: 2.0, uB: 1.0, fB: 2.0 };
  const WIND = { lean: -0.35, tA: 0.5, kA: 0.7, tB: -0.5, kB: 0.2, uA: -1.9, fA: -0.6, uB: 1.3, fB: 1.7 };
  const PUNCH = { lean: 0.55, tA: 1.0, kA: 0.9, tB: -0.9, kB: 0.05, uA: 1.62, fA: 1.58, uB: -0.8, fB: -0.2 };
  const LAND = { lean: 0.3, tA: 1.05, kA: 1.95, tB: 0.45, kB: 1.7, uA: 1.3, fA: 1.0, uB: -1.1, fB: -0.6 };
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
    background:#111 center/cover no-repeat; border:4px solid #C9A84C; box-shadow:0 6px 18px rgba(0,0,0,.6); }
  .rpp-sp .av.letter { display:flex; align-items:center; justify-content:center; color:#E8CC7A;
    font-family:'Cormorant Garamond',serif; font-weight:700; }
  .rpp-sp .hat { z-index:2; }
  .rpp-sp .tag { position:absolute; left:50%; top:0; transform:translateX(-50%); z-index:3;
    color:#FFFFFF; font-weight:700; letter-spacing:.02em; white-space:nowrap; line-height:1.1; }
  .rpp-sp .badge { position:absolute; left:50%; transform:translateX(-50%); z-index:3; line-height:1;
    filter:drop-shadow(0 3px 6px rgba(0,0,0,.7)); }
  .rpp-sp.vip { z-index:1000; }
  .rpp-sp.vip .av { border-width:6px; box-shadow:0 0 28px rgba(232,204,122,.75), 0 6px 18px rgba(0,0,0,.6); }
  .rpp-sp.pop { animation: rpp-sp-pop .9s ease-out; }
  @keyframes rpp-sp-pop { 0% { opacity:0; } 30% { opacity:1; } 100% { opacity:1; } }
  .rpp-fx { position:absolute; left:0; top:0; pointer-events:none; z-index:1100; }
  .rpp-fx.pop { animation: rpp-fx-pop .42s ease-out forwards; }
  @keyframes rpp-fx-pop { from { transform:translate(-50%,-50%) scale(.3); opacity:1; }
    to { transform:translate(-50%,-50%) scale(1.3); opacity:0; } }
  .rpp-fx.dust { border-radius:50%; background:rgba(214,204,186,.75); animation: rpp-fx-dust .6s ease-out forwards; }
  @keyframes rpp-fx-dust { from { transform:translate(-50%,-50%) scale(.6); opacity:.85; }
    to { transform:translate(calc(-50% + var(--dx)), calc(-50% - var(--dy))) scale(1.5); opacity:0; } }
  .rpp-fx.fire { border-radius:50%;
    background:radial-gradient(circle, #FFF4B0 0%, #FFD23F 30%, #F08A24 55%, rgba(224,72,62,.55) 70%, rgba(224,72,62,0) 72%); }
  .rpp-fx.dizzy { line-height:1; }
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
        ['M0.1 0.36 C0.08 -0.08 0.92 -0.08 0.9 0.36 Z', c],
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
        ['M0.06 0.36 C0.03 -0.14 0.97 -0.14 0.94 0.36 Z', c],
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
        ['M0.06 0.34 C0.05 -0.1 0.95 -0.1 0.94 0.34 Z', sv],
        ['M0.03 0.25 Q0.5 0.37 0.97 0.25 L0.97 0.36 Q0.5 0.48 0.03 0.36 Z', c]];
    }
    return [];
  }

  function create(person, size, look) {
    css();
    look = sanitize(look);
    const vip = !!(person.crown || person.gem);
    const big = vip ? Math.round(size * 1.35) : Math.round(size);
    const bw = Math.round(big * BODY.wide), sw = Math.max(3, big * 0.085);
    const base = look.color ? COLORS[look.color][1]
      : person.kind === 'guest' ? '#7AB3E8' : person.kind === 'kick' ? '#53FC18'
      : person.dummy ? '#8C867B' : '#C9A84C';
    const farC = shade(base, 0.62), line = isDark(base) ? 'rgba(255,255,255,.6)' : 'rgba(0,0,0,.8)';
    const oc = COLORS[look.outfit][1], ocFar = shade(oc, 0.72), ocDark = shade(oc, 0.6);
    const ocLine = isDark(oc) ? 'rgba(255,255,255,.45)' : 'rgba(0,0,0,.75)';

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
    const top = look.top;
    const sleeves = top === 'tshirt' || top === 'jacket' || top === 'hoodie';
    const sleeveW = big * 0.17;
    if (top === 'cape') path('cape', { fill: oc, stroke: ocLine, 'stroke-width': 2 });
    if (top === 'hoodie') path('hood', { fill: ocFar, stroke: ocLine, 'stroke-width': 2 });
    path('ol', { stroke: line, 'stroke-width': sw + 5 });
    path('far', { stroke: farC, 'stroke-width': sw });
    if (sleeves) {
      path('farSleeveOl', { stroke: ocLine, 'stroke-width': sleeveW + 4 });
      path('farSleeve', { stroke: ocFar, 'stroke-width': sleeveW });
    }
    path('trunk', { stroke: base, 'stroke-width': sw });
    if (top !== 'none' && top !== 'cape') {
      path('shirt', { fill: oc, stroke: ocLine, 'stroke-width': 2 });
      path('detail', { stroke: ocDark, 'stroke-width': Math.max(2, big * 0.035) });
    }
    path('armOl', { stroke: line, 'stroke-width': sw + 5 });
    path('arm', { stroke: base, 'stroke-width': sw });
    if (sleeves) {
      path('sleeveOl', { stroke: ocLine, 'stroke-width': sleeveW + 4 });
      path('sleeve', { stroke: oc, 'stroke-width': sleeveW });
    }

    const av = div('av');
    av.style.width = av.style.height = big + 'px';
    av.style.left = Math.round((bw - big) / 2) + 'px';
    av.style.borderColor = base;
    if (person.img) av.style.backgroundImage = `url("${person.img}")`;
    else if (person.dummy) av.style.background = '#2A2722';
    else {
      av.classList.add('letter'); av.style.fontSize = Math.round(big * 0.55) + 'px';
      av.textContent = (String(person.name || '?')[0] || '?').toUpperCase();
    }
    fig.appendChild(av);

    let hatG = null;
    if (look.hat !== 'none') {
      const hs = svgEl('svg', { class: 'hat', width: big * 2, height: big * 2 });
      hs.style.left = Math.round((bw - big) / 2 - big * 0.5) + 'px';
      hs.style.top = -big + 'px';
      hatG = svgEl('g', {});
      hatParts(look.hat, oc).forEach(([d, fill, lineOnly]) => {
        hatG.appendChild(svgEl('path', lineOnly
          ? { d, fill: 'none', stroke: fill, 'stroke-width': 0.05, 'stroke-linecap': 'round' }
          : { d, fill, stroke: ocLine, 'stroke-width': 0.03, 'stroke-linejoin': 'round' }));
      });
      hs.appendChild(hatG);
      fig.appendChild(hs);
    }
    const up = HAT_UP[look.hat] * big;
    if (vip) {
      const b = div('badge');
      b.textContent = person.crown ? '\u{1F451}' : '\u{1F48E}';
      b.style.fontSize = Math.round(big * 0.5) + 'px';
      b.style.top = -Math.round(big * 0.42 + up) + 'px';
      fig.appendChild(b);
    }
    // The name sits under the feet, in the colour they picked (white unless
    // they did) with a black outline, no box (by request, 2026-12-02).
    const fs = Math.min(36, Math.max(18, Math.round(size * 0.27)));
    const lift = Math.round((vip ? big * 0.46 : 0) + up + 8);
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
      tag.textContent = short(person.name, 16);
      el.appendChild(tag);
    }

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
        // Along the torso and across it, for the clothes.
        const len = Math.hypot(hip.x - neck.x, hip.y - neck.y) || 1;
        const u = { x: (hip.x - neck.x) / len, y: (hip.y - neck.y) / len }, n = { x: -u.y, y: u.x };
        const pt = (b, a, wn, wu) => ({ x: b.x + n.x * wn * D + u.x * (wu || 0) * D, y: b.y + n.y * wn * D + u.y * (wu || 0) * D });
        if (sleeves) {
          const sl = (s, e, h) => top === 'tshirt'
            ? `M${f(s)}L${f({ x: s.x + (e.x - s.x) * 0.45, y: s.y + (e.y - s.y) * 0.45 })}`
            : `M${f(s)}L${f(e)}L${f({ x: e.x + (h.x - e.x) * 0.7, y: e.y + (h.y - e.y) * 0.7 })}`;
          const a = sl(sh, eA, hA), b = sl(sh, eB, hB);
          P.sleeveOl.setAttribute('d', a); P.sleeve.setAttribute('d', a);
          P.farSleeveOl.setAttribute('d', b); P.farSleeve.setAttribute('d', b);
        }
        if (P.shirt) {
          const wT = 0.18, wB = 0.15;
          const tl = pt(neck, 0, wT, 0.02), tr = pt(neck, 0, -wT, 0.02);
          const bl = pt(hip, 0, wB, 0.07), br = pt(hip, 0, -wB, 0.07);
          const dome = pt(neck, 0, 0, -0.08);
          if (top === 'vest') {
            const ml = pt(neck, 0, 0.04, 0.02), mr = pt(neck, 0, -0.04, 0.02);
            const nl = pt(hip, 0, 0.04, 0.07), nr = pt(hip, 0, -0.04, 0.07);
            P.shirt.setAttribute('d', `M${f(tl)}L${f(ml)}L${f(nl)}L${f(bl)}ZM${f(tr)}L${f(mr)}L${f(nr)}L${f(br)}Z`);
            P.detail.setAttribute('d', '');
          } else {
            P.shirt.setAttribute('d', `M${f(tl)}Q${f(dome)} ${f(tr)}L${f(br)}L${f(bl)}Z`);
            if (top === 'jacket') P.detail.setAttribute('d', `M${f(pt(neck, 0, 0, 0.04))}L${f(pt(hip, 0, 0, 0.06))}`);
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
          hatG.setAttribute('transform', `translate(${(big * 0.5 + (dir < 0 ? big : 0)).toFixed(1)} ${big}) scale(${dir * big} ${big})`);
        }
        lastDir = dir;
        this.pts = { hA, fA, fB, neck };
        return Math.max(fA.y, fB.y) + sw / 2;
      },
      rotate(deg) { fig.style.transform = deg ? `rotate(${deg.toFixed(1)}deg)` : ''; },
      // Where the name goes, in px below the top of the head.
      nameAt(px) {
        if (!tag) return;
        const v = Math.round(px);
        if (v !== tagAt) { tagAt = v; tag.style.top = v + 'px'; }
      },
    };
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
    this.figs = new Map();
    this.last = performance.now();
  }
  Stage.prototype.add = function (key, person, size, look, extra) {
    const A = this.area, g = create(person, size, look);
    const t = Date.now();
    const s = Object.assign({ key, fig: g, big: g.big, bw: g.bw,
      x: A.left + 20 + rand() * Math.max(1, A.right - A.left - g.bw - 40),
      y: A.top || 0, dir: rand() < 0.5 ? -1 : 1,
      speed: (60 + rand() * 70) * Math.sqrt(size / 88) * this.scale,
      vx: (rand() < 0.5 ? -1 : 1) * (120 + rand() * 120) * this.scale,
      vy: (rand() < 0.5 ? -1 : 1) * (100 + rand() * 120) * this.scale,
      phase: rand() * Math.PI * 2, act: 1, wave: false, pauseUntil: 0,
      jumpAt: t + 1500 + rand() * 6000, jumpT: -1, rot: 0, air: 0,
      move: null, moveAt: t + rand() * this.moveEvery, fly: null, down: null, fx: {} }, extra || {});
    if (this.place === 'screen') s.y = (A.top || 0) + 200 * this.scale + rand() * Math.max(1, A.H - 600 * this.scale);
    // extra.drop: ms from now until they fall in from above the top edge.
    else if (s.drop != null) {
      s.drop = { at: t + (+s.drop || 0), vy: 0 };
      s.air = A.ground + 80 * this.scale + 60;
      g.el.style.visibility = 'hidden';
    }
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
  Stage.prototype.play = function (key, name) {
    const s = this.figs.get(key);
    if (!s || !MOVE[name] || s.fly || s.down) return;
    s.move = { name, t0: Date.now(), hit: new Set() };
    s.jumpT = -1; s.pauseUntil = 0;
  };

  Stage.prototype.burst = function (kind, x, y, size, dir) {
    const e = document.createElement('div');
    e.className = 'rpp-fx ' + (kind === 'dust' ? 'dust' : 'pop');
    e.style.left = x.toFixed(1) + 'px'; e.style.top = y.toFixed(1) + 'px';
    if (kind === 'dust') {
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
    // Farther the bigger the hitter is than them.
    const ratio = clamp(by.big / s.big, 0.35, 4), sc = this.scale;
    const dir = by.move && by.move.name === 'doublejump'
      ? ((s.x + s.bw / 2) >= (by.x + by.bw / 2) ? 1 : -1) : by.dir;
    // They turn to face the hitter and go backwards, flipping head over heels.
    s.dir = -dir;
    s.fly = { vx: dir * (460 + 180 * rand()) * power * ratio * sc,
      vy: (900 + 250 * rand()) * power * Math.sqrt(ratio) * sc, vr: dir * (540 + 360 * rand()) };
    s.move = null; s.down = null; s.jumpT = -1; s.air = Math.max(s.air, 1);
    const g = s.fig;
    this.burst('pop', s.x + s.bw / 2, this._top(s) + g.big * 0.9, by.big * 1.2, dir);
  };
  Stage.prototype._top = function (s) { return s.drawTop || 0; };
  // The closest other figure standing on the ground, within range px.
  Stage.prototype._nearest = function (s, range) {
    let best = null, bd = range;
    for (const b of this.figs.values()) {
      if (b === s || b.fly || b.drop || b.down) continue;
      const d = Math.abs((b.x + b.bw / 2) - (s.x + s.bw / 2));
      if (d < bd) { bd = d; best = b; }
    }
    return best;
  };

  Stage.prototype.tick = function () {
    const now = performance.now(), dt = Math.min(0.1, (now - this.last) / 1000);
    this.last = now;
    const t = Date.now(), A = this.area, G = 2600 * this.scale;
    const list = [...this.figs.values()];
    for (const s of list) {
      const g = s.fig, D = s.big;
      const lo = A.left + 10, hi = A.right - s.bw - 10;
      let x, y, rot = 0;
      if (this.place === 'screen') {
        s.x += s.vx * dt; s.y += s.vy * dt;
        if (s.x < 0) { s.x = 0; s.vx = Math.abs(s.vx); }
        if (s.x > A.W - s.bw) { s.x = A.W - s.bw; s.vx = -Math.abs(s.vx); }
        if (s.y < g.top) { s.y = g.top; s.vy = Math.abs(s.vy); }
        if (s.y > A.H - g.h - g.big * 0.5) { s.y = A.H - g.h - g.big * 0.5; s.vy = -Math.abs(s.vy); }
        s.phase += dt * 11;
        g.nameAt(g.draw(flyPose(s.phase), s.vx < 0 ? -1 : 1, t, 0.8) + 2);
        g.rotate(0);
        s.drawTop = s.y;
        g.el.style.transform = `translate(${s.x.toFixed(1)}px, ${s.y.toFixed(1)}px)`;
        continue;
      }
      let P, lift = 0, flow = s.act;
      if (s.drop) {
        // Falling in from the top, arms up; landing knocks over anyone under them.
        const Dr = s.drop;
        if (t >= Dr.at) {
          g.el.style.visibility = '';
          Dr.vy -= G * dt; s.air += Dr.vy * dt;
          if (s.air <= 0) {
            s.air = 0; s.drop = null; s.landT = t; s.pauseUntil = t + 700; s.act = 0;
            this.burst('dust', s.x + s.bw / 2, A.ground, D * 1.4, 1);
            this.burst('dust', s.x + s.bw / 2, A.ground, D * 1.4, -1);
            for (const b of list) {
              if (b === s || b.fly || b.drop) continue;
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
        const F = s.fly;
        s.x += F.vx * dt; s.air += F.vy * dt; F.vy -= G * dt; s.rot += F.vr * dt;
        if (s.x < lo) { s.x = lo; F.vx = Math.abs(F.vx) * 0.6; F.vr = -F.vr; }
        if (s.x > hi) { s.x = hi; F.vx = -Math.abs(F.vx) * 0.6; F.vr = -F.vr; }
        if (s.air <= 0 && F.vy < 0) {
          s.air = 0;
          if (Math.abs(F.vy) > 520 * this.scale) { F.vy = -F.vy * 0.35; F.vx *= 0.55; F.vr *= 0.5; }
          else {
            s.fly = null; s.rot = F.vx > 0 ? 90 : -90; s.down = { t0: t };
            this.burst('dust', s.x + s.bw / 2, A.ground, D, 1);
            this.burst('dust', s.x + s.bw / 2, A.ground, D, -1);
          }
        }
        s.phase += dt * 16;
        P = flyPose(s.phase); flow = 1; rot = s.rot;
      } else if (s.down) {
        // Lying dazed, then up again.
        const k = (t - s.down.t0) / 1400;
        P = idlePose(t, false);
        if (k < 1) rot = s.rot;
        else if (k < 1.3) rot = s.rot * (1 - ease((k - 1) / 0.3));
        else { s.down = null; s.rot = 0; s.pauseUntil = t + 400; }
        if (k < 1.1) {
          if (!s.fx.dizzy) { s.fx.dizzy = document.createElement('div'); s.fx.dizzy.className = 'rpp-fx dizzy';
            s.fx.dizzy.textContent = '\u{1F4AB}'; s.fx.dizzy.style.fontSize = Math.round(D * 0.45) + 'px'; this.layer.appendChild(s.fx.dizzy); }
        } else if (s.fx.dizzy) { s.fx.dizzy.remove(); s.fx.dizzy = null; }
        flow = 0;
      } else if (s.move) {
        const M = MOVE[s.move.name], k = (t - s.move.t0) / M.ms;
        // Since the last frame, so a slow frame can't skip the part that hits.
        const k0 = s.move.k == null ? 0 : s.move.k;
        s.move.k = k;
        const hitting = k0 <= M.hit[1] && k >= M.hit[0];
        if (k >= 1) { s.move.done = true; }
        if (s.move) {
          const o = movePose(s.move.name, Math.min(k, 0.999), idlePose(t, false), t);
          P = o.P; lift = o.lift * D; rot = o.rot * s.dir; flow = 0.6 + o.vx / 10;
          s.x = clamp(s.x + s.dir * o.vx * D * dt, lo, hi);
          s.fxKind = o.fx;
          if (hitting) {
            for (const b of list) {
              if (b === s || b.fly || b.drop || s.move.hit.has(b)) continue;
              const d = ((b.x + b.bw / 2) - (s.x + s.bw / 2)) * s.dir;
              if (d >= M.reach[0] * D - b.big * 0.25 && d <= M.reach[1] * D + b.big * 0.25) {
                s.move.hit.add(b);
                this.knock(b, s, M.power);
              }
            }
          }
          if (s.move.done) { s.move = null; s.fxKind = null; s.moveAt = t + this.moveEvery * (0.8 + rand() * 0.4); }
        } else {
          s.fxKind = null;
          P = idlePose(t, false);
        }
      }
      if (!P) {
        // Running along the ground: the odd stop (sometimes with a wave), the
        // odd jump with arms up, a turn at either end, and the move now and then.
        // When the move is due they go after the nearest guy on their feet
        // and do it once in range; alone, or after 6 s of chasing, anyway.
        const mv = s.fig.look.move;
        s.chase = false;
        if (mv !== 'none' && MOVE[mv] && t > s.moveAt && s.jumpT < 0) {
          if (!s.seekEnd) s.seekEnd = t + 6000;
          const tg = this._nearest(s, 1100 * this.scale);
          let go = !tg || t > s.seekEnd;
          if (tg) {
            const d = (tg.x + tg.bw / 2) - (s.x + s.bw / 2);
            s.dir = d >= 0 ? 1 : -1;
            if (Math.abs(d) <= MOVE[mv].go * D) go = true; else s.chase = true;
          }
          if (go) { s.seekEnd = 0; s.chase = false; this.play(s.key, mv); }
        }
        const moving = s.chase || t > s.pauseUntil;
        if (moving) {
          s.x += s.dir * s.speed * (s.chase ? 2.2 : 1) * dt;
          if (!s.chase && rand() < dt * 0.12) { s.pauseUntil = t + 1000 + rand() * 2500; s.wave = rand() < 0.4; }
          if (!s.chase && rand() < dt * 0.04) s.dir *= -1;
          s.phase += dt * s.speed / D * Math.PI * 2;
        }
        if (s.x < lo) { s.x = lo; s.dir = 1; }
        if (s.x > hi) { s.x = hi; s.dir = -1; }
        s.act += ((moving ? 1 : 0) - s.act) * Math.min(1, dt * 8);
        P = mix(idlePose(t, s.wave), runPose(s.phase), s.act);
        lift = s.act * Math.abs(Math.sin(s.phase)) * D * 0.05;
        if (t > s.jumpAt && s.jumpT < 0) s.jumpT = t;
        if (s.jumpT >= 0) {
          const j = (t - s.jumpT) / 900;
          if (j >= 1) { s.jumpT = -1; s.jumpAt = t + 3000 + rand() * 7000; }
          else {
            P = mix(P, JUMP, Math.min(1, Math.sin(j * Math.PI) * 2.2));
            lift += Math.sin(j * Math.PI) * D * 1.3;
          }
        }
        flow = s.act;
        s.fxKind = null;
      }
      const foot = g.draw(P, s.dir, t, flow);
      g.rotate(rot);
      // Upright, the lower foot is on the ground; turned over, the middle of
      // the body sits just above it.
      const fr = Math.abs(Math.sin(rot * Math.PI / 180));
      const stand = A.ground - foot - lift - s.air, lie = A.ground - D * PIVOT - D * 0.3 - s.air;
      y = stand * (1 - fr) + lie * fr;
      x = s.x;
      s.drawTop = y;
      // Under the feet (in the air too); lying down, on the ground.
      const fn = s.fly ? 0 : fr;
      g.nameAt(foot * (1 - fn) + (A.ground - y) * fn + 2);
      g.el.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px)`;
      this._fx(s, x, y, t);
    }
  };

  // Effects that follow a figure: the punch's fire, the slide's dust, the
  // kick's swish, the dazed stars.
  Stage.prototype._fx = function (s, x, y, t) {
    const g = s.fig, p = g.pts, D = s.big, kind = s.fxKind;
    if (kind === 'charge') {
      if (!s.fx.fire) { s.fx.fire = document.createElement('div'); s.fx.fire.className = 'rpp-fx fire'; this.layer.appendChild(s.fx.fire); }
      const k = s.move ? Math.min(1, (t - s.move.t0) / (MOVE.punch.ms * 0.46)) : 1;
      const r = D * (0.25 + 0.45 * k) * (0.9 + 0.2 * Math.sin(t / 40));
      const e = s.fx.fire;
      e.style.width = e.style.height = (r * 2).toFixed(1) + 'px';
      e.style.transform = `translate(${(x + p.hA.x - r).toFixed(1)}px, ${(y + p.hA.y - r).toFixed(1)}px)`;
    } else if (s.fx.fire) { s.fx.fire.remove(); s.fx.fire = null; }
    if (kind === 'blast' && !s.blasted) { s.blasted = true; this.burst('blast', x + p.hA.x + s.dir * D * 0.5, y + p.hA.y, D, s.dir); }
    if (kind !== 'blast' && kind !== 'charge') s.blasted = false;
    if (kind === 'swish' && !s.swished) { s.swished = true; this.burst('swish', x + p.fA.x, y + p.fA.y, D, s.dir); }
    if (kind !== 'swish') s.swished = false;
    if (kind === 'dust' && (!s.dustAt || t - s.dustAt > 45)) {
      s.dustAt = t;
      this.burst('dust', x + (p.fA.x + p.fB.x) / 2, y + Math.max(p.fA.y, p.fB.y), D, s.dir);
    }
    if (s.fx.dizzy) {
      const e = s.fx.dizzy;
      const hx = x + s.bw / 2 + (s.rot < 0 ? -1 : 1) * D * 0.9, hy = y + D * 0.6;
      e.style.transform = `translate(${(hx - D * 0.22).toFixed(1)}px, ${(hy - D * 0.5 + Math.sin(t / 120) * D * 0.06).toFixed(1)}px)`;
    }
  };

  root.RPPGuy = { BODY, LEGS, COLORS, HATS, TOPS, MOVES, MOVE, sanitize, create, Stage,
    poses: { runPose, idlePose, flyPose, mix, JUMP }, movePose };
})(window);
