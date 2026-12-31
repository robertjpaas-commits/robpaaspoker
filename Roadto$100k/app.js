// --up / --down from C:\StreamScripts\DESIGN.md: softer than Tailwind's defaults.
const POSITIVE = "#5fb67c";
const NEGATIVE = "#e0675c";
const GOLD = "#c9a84c";
const WEEKDAYS = ["S", "M", "T", "W", "T", "F", "S"];
const MONTH_NAMES = [
  "January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December",
];

// This script runs two pages: 2026's Road to $100K (here) and 2027's Life Roll
// (../liferoll/, whose <body data-src> names its file). A file with a `roll`
// block is a roll: its "All sites" view is the money after expenses, from
// roll.from up to the goal. Everything else, and every single site, is profit.
let DATA = null;
let currentSite = "ALL";
let currentMode = "cumulative";
let chart = null;

// Chart.js animates each draw over 1s by default; that read as rushed, so run at half speed.
// The home page's hand-built curve uses the same 2s to match.
Chart.defaults.animation.duration = 2000;

// Each site is in its own currency (DATA.currency): CAD is "$", USD "US$".
// "All sites" is the Road to $100K figure, CAD plus USD at DATA.goal_rate,
// and is the only place the two are added (2026-11-14).
function curOf(site) {
  return site === "ALL" ? "CAD" : (DATA.currency || {})[site] || "CAD";
}

function fmtMoney(value, { signed = false, compact = false, cur = curOf(currentSite) } = {}) {
  const sign = value < 0 ? "-" : signed ? "+" : "";
  const abs = Math.abs(value);
  let body;
  if (compact && abs >= 1000) {
    body = (abs / 1000).toFixed(1) + "k";
  } else {
    body = abs.toLocaleString("en-US", { maximumFractionDigits: 0 });
  }
  return `${sign}${cur === "USD" ? "US$" : "$"}${body}`;
}

const isRoll = () => Boolean(DATA.roll) && currentSite === "ALL";
const shortK = (v) => "$" + v / 1000 + "K";

function dayValue(day) {
  return currentSite === "ALL" ? day.total : day.sites[currentSite] || 0;
}

const prefersReducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

// Bumped by anything that writes the hero figure. A count-up whose token is stale
// stops on its next frame: without this, picking a site during the opening animation
// left that animation to finish and overwrite the site's total with the combined one.
let countUpToken = 0;

function cancelCountUp() {
  countUpToken += 1;
}

function animateCountUp(el, to, duration, formatFn) {
  const token = (countUpToken += 1);
  if (prefersReducedMotion) {
    el.textContent = formatFn(to);
    return;
  }
  const start = performance.now();
  function frame(now) {
    if (token !== countUpToken) return;
    const t = Math.min(1, (now - start) / duration);
    const eased = 1 - Math.pow(1 - t, 3);
    el.textContent = formatFn(to * eased);
    if (t < 1) requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
}

function buildDayMap() {
  const map = new Map();
  for (const day of DATA.days) map.set(day.date, day);
  return map;
}

// Every calendar date in `year`, Jan 1 through Dec 31, as "YYYY-MM-DD" strings —
// used so the chart's x-axis always spans the full year, not just tracked days.
function fullYearLabels(year) {
  const start = Date.UTC(year, 0, 1);
  const end = Date.UTC(year, 11, 31);
  const count = Math.round((end - start) / 86400000) + 1;
  return Array.from({ length: count }, (_, i) =>
    new Date(start + i * 86400000).toISOString().slice(0, 10)
  );
}

// Bounds for a single site's cumulative axis. Chart.js fits one tight to the data,
// which parks the peak flat against the top of the plot. This rounds out to a "nice"
// step and then adds one more step of headroom, so the line always has room above it.
// Not used for All Sites — that axis is pinned to the $100K goal on purpose.
function paddedAxis(values) {
  if (!values.length) return { min: 0, max: 1000 };   // January, before the first session
  const lo = Math.min(0, ...values);
  const hi = Math.max(0, ...values);
  const span = (hi - lo) || 1;
  const rough = span / 6;                       // aim for roughly six gridlines
  const mag = Math.pow(10, Math.floor(Math.log10(rough)));
  const norm = rough / mag;
  const step = (norm <= 1 ? 1 : norm <= 2 ? 2 : norm <= 5 ? 5 : 10) * mag;
  return {
    min: lo < 0 ? Math.floor(lo / step) * step : 0,
    max: Math.ceil(hi / step) * step + step,
  };
}

// Indices (into `labels`) that land on the 1st of a month — the only x-axis ticks we show.
function monthStartIndices(labels) {
  const set = new Set();
  labels.forEach((date, i) => {
    if (date.endsWith("-01")) set.add(i);
  });
  return set;
}

function makeTooltip(dateLabel) {
  const tip = document.createElement("div");
  tip.className = "cell-tooltip";
  const dateEl = document.createElement("div");
  dateEl.className = "tt-date";
  dateEl.textContent = dateLabel;
  tip.appendChild(dateEl);
  return tip;
}

function addTooltipLine(tip, label, value, isTotal, cur) {
  const line = document.createElement("div");
  line.className = "tt-line" + (isTotal ? " tt-total" : "");
  line.appendChild(document.createTextNode(label));
  const val = document.createElement("span");
  val.className = value >= 0 ? "tt-positive" : "tt-negative";
  val.textContent = fmtMoney(value, { signed: true, cur: cur || curOf(currentSite) });
  line.appendChild(val);
  tip.appendChild(line);
}

function addTooltipNote(tip, text) {
  const line = document.createElement("div");
  line.className = "tt-line tt-muted";
  line.textContent = text;
  tip.appendChild(line);
}

// What's on the day page beyond the money — photos and clips — plus the hint that the
// cell is clickable at all. All three fields come from export_daily_pages.py.
function addDayExtras(tip, entry) {
  if (!entry.page) return;
  const bits = [];
  if (entry.photos) bits.push(`${entry.photos} photo${entry.photos === 1 ? "" : "s"}`);
  if (entry.clips) bits.push(`${entry.clips} clip${entry.clips === 1 ? "" : "s"}`);
  if (bits.length) addTooltipNote(tip, bits.join(" · "));

  const cta = document.createElement("div");
  cta.className = "tt-line tt-cta";
  cta.textContent = "View day →";
  tip.appendChild(cta);
}

/* ---------------- hero ---------------- */

// Every figure here follows the site filter, so it re-runs on each pill click. The
// count-up only plays on first load — re-animating on every click, with each click
// starting a fresh rAF loop writing to the same element, looked broken.
function renderHero({ animate = false } = {}) {
  const days = DATA.days;
  const isAll = currentSite === "ALL";
  const total = days.reduce((sum, d) => sum + dayValue(d), 0);

  // One figure, no "USD at 1.35" and no CAD / USD split under it (2026-11-19,
  // by request: that detail is for the day pages).
  const rollView = isRoll();
  if (DATA.roll) renderRollRow(rollView);
  document.getElementById("hero-label").textContent = rollView
    ? `${DATA.roll.name} · ${shortK(DATA.roll.from)} to ${shortK(DATA.goal)} after expenses`
    : `${isAll ? "All sites" : DATA.site_names[currentSite] || currentSite} · ${DATA.year} profit`;

  const heroEl = document.getElementById("hero-total");
  heroEl.className = "hero-figure " + (rollView ? "" : total >= 0 ? "positive" : "negative");
  if (rollView) {
    const { from, now } = DATA.roll;
    const show = (up) => fmtMoney(from + up);
    if (animate) {
      animateCountUp(heroEl, now - from, 3200, show);
    } else {
      cancelCountUp();
      heroEl.textContent = show(now - from);
    }
  } else if (animate) {
    animateCountUp(heroEl, total, 3200, (v) => fmtMoney(v, { signed: true }));
  } else {
    cancelCountUp();
    heroEl.textContent = fmtMoney(total, { signed: true });
  }

  // Across every site, "played" means a day with logged session hours. For a single
  // site there are no per-site hours to filter on — one session covers every table on
  // every site at once — so a day counts for a site when that site produced a result.
  const activeDays = isAll
    ? days.filter((d) => (d.hours || 0) > 0)
    : days.filter((d) => Math.abs(dayValue(d)) > 0.005);
  const activeTotal = activeDays.reduce((sum, d) => sum + dayValue(d), 0);

  // Hours are only ever the session's total. Per site that's the hours logged on the
  // days that site was active, not hours spent on the site itself. The tile reads
  // "Hours played" either way; its title spells out the per-site meaning.
  const hours = (isAll ? days : activeDays)
    .reduce((sum, d) => sum + (d.hours || 0), 0);

  document.getElementById("label-days").textContent = isAll ? "Days played" : "Days active";
  document.getElementById("label-avg").textContent = isAll ? "Avg / day played" : "Avg / active day";
  document.getElementById("label-hours").textContent = "Hours played";
  document.getElementById("label-hourly").textContent = "Hourly rate";

  const perSiteNote = isAll ? "" :
    "Session hours cover every site at once, so this is " +
    (DATA.site_names[currentSite] || currentSite) +
    "'s result over the hours played on the days it was active.";
  document.getElementById("stat-hourly-tile").title = perSiteNote;
  document.getElementById("stat-hours-tile").title = perSiteNote;

  document.getElementById("stat-days").textContent = activeDays.length.toLocaleString();

  const avg = activeDays.length ? activeTotal / activeDays.length : 0;
  const avgEl = document.getElementById("stat-avg");
  avgEl.textContent = activeDays.length ? fmtMoney(avg, { signed: true }) : "—";
  avgEl.className = "stat-value " + (!activeDays.length ? "" : avg >= 0 ? "positive" : "negative");

  const bestEl = document.getElementById("stat-best");
  if (activeDays.length) {
    const best = Math.max(...activeDays.map(dayValue));
    bestEl.textContent = fmtMoney(best, { signed: true });
    // A site that only ever lost has a negative "best day" — don't paint it green.
    bestEl.className = "stat-value " + (best >= 0 ? "positive" : "negative");
  } else {
    bestEl.textContent = "—";
    bestEl.className = "stat-value";
  }

  const hourlyRate = hours > 0 ? total / hours : null;
  const hourlyEl = document.getElementById("stat-hourly");
  hourlyEl.textContent = hourlyRate === null ? "—" : fmtMoney(hourlyRate, { signed: true }) + "/hr";
  hourlyEl.className = "stat-value " + (hourlyRate === null ? "" : hourlyRate < 0 ? "negative" : "positive");
  document.getElementById("stat-hours").textContent =
    hours.toLocaleString("en-US", { maximumFractionDigits: 1 });
}

// The sum behind the roll, over the usual tiles: poker, less expenses, plus any
// other money in, and how that sits against a straight line to the goal. Hidden on
// a single site, which has no expenses of its own.
function renderRollRow(show) {
  const row = document.getElementById("roll-row");
  row.hidden = !show;
  if (!show) return;
  const { roll, goal, year, days } = DATA;
  const poker = days.reduce((sum, d) => sum + d.total, 0);
  const sign = (v) => (v > 0.5 ? "positive" : v < -0.5 ? "negative" : "");
  const tiles = [
    ["Poker", fmtMoney(poker, { signed: poker > 0.5 }), sign(poker)],
    ["Expenses", fmtMoney(-roll.spent || 0), ""],
  ];
  if (roll.earned > 0.5) tiles.push(["Other income", fmtMoney(roll.earned, { signed: true }), "positive"]);
  if (roll.series.length) {
    const start = Date.UTC(year, 0, 1);
    const yearDays = Math.round((Date.UTC(year, 11, 31) - start) / 86400000) + 1;
    const day = Math.round((Date.parse(roll.series.at(-1)[0] + "T00:00:00Z") - start) / 86400000) + 1;
    const ahead = roll.now - (roll.from + (goal - roll.from) * (day / yearDays));
    tiles.push([ahead >= 0 ? "Ahead of pace" : "Behind pace", fmtMoney(Math.abs(ahead)), ahead >= 0 ? "positive" : "negative"]);
    tiles.push(["Day", `${day} / ${yearDays}`, ""]);
  } else {
    tiles.push(["Starts", "January 1", ""]);
  }
  row.innerHTML = tiles.map(([label, value, cls]) =>
    `<div class="stat"><div class="stat-label">${label}</div><div class="stat-value ${cls}">${value}</div></div>`).join("");
}

/* ---------------- site filter ---------------- */

function renderFilter() {
  const row = document.getElementById("site-filter");
  row.textContent = "";

  const makePill = (key, label) => {
    const btn = document.createElement("button");
    btn.className = "pill" + (key === currentSite ? " active" : "");
    btn.type = "button";
    btn.textContent = label;
    btn.addEventListener("click", () => {
      currentSite = key;
      renderFilter();
      renderHero();
      renderCalendar();
      renderChart();
    });
    return btn;
  };

  row.appendChild(makePill("ALL", "All Sites"));
  for (const site of DATA.sites) {
    row.appendChild(makePill(site, DATA.site_names[site] || site));
  }
}

/* ---------------- calendar ---------------- */

function renderCalendar() {
  const grid = document.getElementById("calendar-grid");
  grid.textContent = "";
  const dayMap = buildDayMap();

  const visibleValues = DATA.days
    .map(dayValue)
    .filter((v) => Math.abs(v) > 0.005);
  const maxAbs = visibleValues.length ? Math.max(...visibleValues.map(Math.abs)) : 1;

  for (let month = 1; month <= 12; month++) {
    const card = document.createElement("div");
    card.className = "month-card";

    const daysInMonthCount = new Date(Date.UTC(DATA.year, month, 0)).getUTCDate();
    let monthTotal = 0;
    let monthHasData = false;
    for (let d = 1; d <= daysInMonthCount; d++) {
      const dateStr = `${DATA.year}-${String(month).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
      const entry = dayMap.get(dateStr);
      if (entry) {
        monthTotal += dayValue(entry);
        monthHasData = true;
      }
    }

    const heading = document.createElement("h3");
    heading.className = "month-heading";
    const nameEl = document.createElement("span");
    nameEl.textContent = `${MONTH_NAMES[month - 1]} ${DATA.year}`;
    heading.appendChild(nameEl);
    if (monthHasData) {
      const totalEl = document.createElement("span");
      totalEl.className = "month-total " + (monthTotal >= 0.005 ? "positive" : monthTotal <= -0.005 ? "negative" : "neutral");
      totalEl.textContent = fmtMoney(monthTotal, { signed: true, compact: true });
      heading.appendChild(totalEl);
    }
    card.appendChild(heading);

    const weekdayRow = document.createElement("div");
    weekdayRow.className = "month-weekdays";
    for (const w of WEEKDAYS) {
      const cell = document.createElement("div");
      cell.textContent = w;
      weekdayRow.appendChild(cell);
    }
    card.appendChild(weekdayRow);

    const daysRow = document.createElement("div");
    daysRow.className = "month-days";

    const firstOfMonth = new Date(Date.UTC(DATA.year, month - 1, 1));
    const leadingBlanks = firstOfMonth.getUTCDay(); // 0 = Sunday
    for (let i = 0; i < leadingBlanks; i++) {
      const blank = document.createElement("div");
      blank.className = "day-cell empty";
      daysRow.appendChild(blank);
    }

    for (let d = 1; d <= daysInMonthCount; d++) {
      const dateStr = `${DATA.year}-${String(month).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
      const entry = dayMap.get(dateStr);
      // `page` is set by export_daily_pages.py for every date it actually generated a
      // file for, so a cell only ever links to a page that exists.
      const hasPage = Boolean(entry && entry.page);
      const cell = document.createElement(hasPage ? "a" : "div");
      if (hasPage) {
        cell.href = `../daily/${dateStr}.html`;
      }

      const dateLabel = `${MONTH_NAMES[month - 1]} ${d}`;

      if (!entry) {
        cell.className = "day-cell no-session";
        cell.textContent = d;
        const tip = makeTooltip(dateLabel);
        addTooltipNote(tip, "No session");
        cell.appendChild(tip);
      } else {
        const value = dayValue(entry);
        const played = (entry.hours || 0) > 0;
        const isWin = value > 0.005;
        const isLoss = value < -0.005;
        cell.className = "day-cell " + (isWin ? "win" : isLoss ? "loss" : "no-session");
        cell.textContent = isWin || isLoss
          ? (Math.abs(value) < 0.005 ? "$0" : fmtMoney(value, { signed: true, compact: true }))
          : d;

        if (isWin || isLoss) {
          const alpha = 0.28 + 0.62 * Math.min(1, Math.abs(value) / maxAbs);
          const rgb = isWin ? "95,182,124" : "224,103,92";
          cell.style.background = `rgba(${rgb},${alpha})`;
        }

        const tip = makeTooltip(dateLabel);
        if (currentSite === "ALL") {
          const activeSites = DATA.sites.filter((s) => Math.abs(entry.sites[s]) > 0.005);
          if (activeSites.length) {
            for (const s of activeSites) {
              addTooltipLine(tip, `${DATA.site_names[s] || s}: `, entry.sites[s], false, curOf(s));
            }
            addTooltipLine(tip, Math.abs(entry.usd || 0) > 0.005 ? `Total (USD at ${DATA.goal_rate}): ` : "Total: ",
                           entry.total, true, "CAD");
          } else {
            addTooltipNote(tip, played ? "Played — broke even" : "No activity");
          }
        } else {
          addTooltipLine(tip, `${DATA.site_names[currentSite] || currentSite}: `, value, false);
        }
        addDayExtras(tip, entry);
        cell.appendChild(tip);
      }

      if (hasPage) {
        cell.classList.add("has-page");
        // A marker dot, not a count: the cell is 9px of text already and the tooltip
        // carries the actual numbers.
        if (entry.photos || entry.clips) {
          const dot = document.createElement("span");
          dot.className = "day-dot";
          cell.appendChild(dot);
        }
      }

      daysRow.appendChild(cell);
    }

    card.appendChild(daysRow);
    grid.appendChild(card);
  }
}

/* ---------------- graph ---------------- */

// Dashed line across the top of the cumulative chart at the $100K goal. Cumulative
// mode only — on the daily bars a $100K line would be meaningless.
const goalLinePlugin = {
  id: "goalLine",
  afterDatasetsDraw(chartInstance) {
    const yScale = chartInstance.scales.y;
    const y = yScale.getPixelForValue(DATA.goal);
    if (y < chartInstance.chartArea.top || y > chartInstance.chartArea.bottom) return;

    const { ctx, chartArea } = chartInstance;
    ctx.save();
    ctx.beginPath();
    ctx.setLineDash([5, 4]);
    ctx.strokeStyle = "#7a5e28";
    ctx.lineWidth = 1;
    ctx.moveTo(chartArea.left, y);
    ctx.lineTo(chartArea.right, y);
    ctx.stroke();
    ctx.restore();
  },
};

// The roll's even pace: from its start on Jan 1 to the goal on Dec 31. The home
// page's curve has the same line.
const paceLinePlugin = {
  id: "paceLine",
  beforeDatasetsDraw({ ctx, chartArea, scales }) {
    ctx.save();
    ctx.beginPath();
    ctx.setLineDash([3, 5]);
    ctx.strokeStyle = "#4a4a44";
    ctx.lineWidth = 1;
    ctx.moveTo(chartArea.left, scales.y.getPixelForValue(DATA.roll.from));
    ctx.lineTo(chartArea.right, scales.y.getPixelForValue(DATA.goal));
    ctx.stroke();
    ctx.restore();
  },
};

// Draws a gold spade at the last real (non-null) point of the cumulative line —
// a little flourish marking "you are here". No-op for the daily bar chart.
//
// A vector path, never the "♠" character: phones render U+2660 as their own black
// emoji, which ignores fillStyle. The home page's hero chart uses the same path.
// Spans x 4–20, y 2–22 in a 24-unit box centred on (12, 12).
const SPADE_PATH = new Path2D(
  "M12 2C9 7 4 9 4 14c0 2 2 4 4 4 1 0 2 0 3-1 0 0 .32 2-2 5h6c-2-3-2-5-2-5 1 1 2 1 3 1 2 0 4-2 4-4 0-5-5-7-8-12Z");

// The line's gold glow went on 2026-11-11: DESIGN.md section 6 rules out glows on
// chart lines. A no-op, so the plugin lists below read the same.
const lineGlowPlugin = { id: "lineGlow" };

const spadeEndpointPlugin = {
  id: "spadeEndpoint",
  afterDatasetsDraw(chartInstance) {
    const data = chartInstance.data.datasets[0].data;
    let lastIndex = -1;
    for (let i = data.length - 1; i >= 0; i--) {
      if (data[i] !== null && data[i] !== undefined) {
        lastIndex = i;
        break;
      }
    }
    if (lastIndex === -1) return;
    const point = chartInstance.getDatasetMeta(0).data[lastIndex];
    if (!point) return;

    const { ctx } = chartInstance;
    ctx.save();
    ctx.translate(point.x, point.y);
    ctx.scale(0.9, 0.9);
    ctx.translate(-12, -12);
    ctx.fillStyle = GOLD;
    ctx.fill(SPADE_PATH);
    ctx.restore();
  },
};

function renderChart() {
  const ctx = document.getElementById("profit-chart");
  const labels = fullYearLabels(DATA.year);
  const dayMap = buildDayMap();
  const monthStarts = monthStartIndices(labels);
  const lastRecordedDate = DATA.days.length ? DATA.days[DATA.days.length - 1].date : null;

  if (chart) {
    chart.destroy();
  }

  const commonScales = {
    x: {
      ticks: {
        color: "#8c867b",
        autoSkip: false,
        callback: (value, index, ticks) => {
          const date = labels[ticks[index].value];
          return MONTH_NAMES[Number(date.slice(5, 7)) - 1].slice(0, 3);
        },
      },
      afterBuildTicks: (axis) => {
        axis.ticks = axis.ticks.filter((t) => monthStarts.has(t.value));
      },
      grid: { display: false },
    },
    y: {
      ticks: {
        color: "#8c867b",
        // Sign outside the dollar sign: "$-20,000" reads as a typo.
        callback: (v) => (v < 0 ? "-$" : "$") + Math.abs(v).toLocaleString("en-US"),
      },
      grid: { color: "#2a2722" },
    },
  };

  const tooltipBase = {
    displayColors: false,
    backgroundColor: "#24221e",
    borderColor: "#3b372f",
    borderWidth: 1,
    titleColor: "#bdb7aa",
    bodyColor: "#e8e2d6",
    bodyFont: { weight: "600" },
    callbacks: {
      title: (items) => {
        const d = new Date(items[0].label + "T00:00:00");
        return d.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
      },
    },
  };

  if (currentMode === "cumulative") {
    // Real tracked days accumulate; untracked gap days within the tracked range
    // carry the running total flat (nothing happened); days beyond the last
    // recorded date are null so the line simply stops there.
    const rollView = isRoll();
    let running = rollView ? DATA.roll.from : 0;
    const rollOn = rollView ? new Map(DATA.roll.series) : null;
    const rollEnd = rollView ? (DATA.roll.series.at(-1) || [labels[0]])[0] : null;
    const cumulative = labels.map((date) => {
      if (rollView) {
        if (date > rollEnd) return null;
        running = rollOn.get(date) ?? running;
        return running;
      }
      const entry = dayMap.get(date);
      if (entry) {
        running += dayValue(entry);
        return running;
      }
      if (lastRecordedDate && date <= lastRecordedDate) return running;
      return null;
    });
    const realCumulative = cumulative.filter((v) => v !== null);
    const isAll = currentSite === "ALL";
    chart = new Chart(ctx, {
      type: "line",
      data: {
        labels,
        datasets: [{
          data: cumulative,
          borderColor: GOLD,
          borderWidth: 2,
          pointRadius: 0,
          pointHoverRadius: 5,
          pointHoverBackgroundColor: GOLD,
          pointHoverBorderColor: "#0d0d0d",
          pointHoverBorderWidth: 2,
          fill: rollView ? { value: DATA.roll.from } : true,
          backgroundColor: "rgba(201,168,76,0.10)",
          tension: 0.15,
          spanGaps: false,
        }],
      },
      // The goal line is meaningless on one site's own curve.
      plugins: rollView
        ? [paceLinePlugin, goalLinePlugin, spadeEndpointPlugin]
        : isAll
        ? [lineGlowPlugin, goalLinePlugin, spadeEndpointPlugin]
        : [lineGlowPlugin, spadeEndpointPlugin],
      options: {
        responsive: true,
        maintainAspectRatio: false,
        interaction: { mode: "index", intersect: false },
        plugins: {
          legend: { display: false },
          tooltip: {
            ...tooltipBase,
            callbacks: {
              ...tooltipBase.callbacks,
              label: (item) => rollView
                ? `${DATA.roll.name}: ` + fmtMoney(item.parsed.y)
                : "Cumulative: " + fmtMoney(item.parsed.y, { signed: true }),
            },
            filter: (item) => item.parsed.y !== null,
          },
        },
        scales: {
          ...commonScales,
          // Combined: pin the axis so the $100K goal line is always the ceiling.
          // Asking Chart.js for that ceiling instead made it step ticks by 20K and
          // open a dead -$20,000 band under a curve that barely dips below zero.
          // Single site: let Chart.js fit the site's own range, or a site that made
          // $2,000 would be a flat line along the bottom of a $100,000 axis.
          y: rollView
            ? {
                ...commonScales.y,
                ticks: { ...commonScales.y.ticks, stepSize: 25000 },
                min: Math.floor(Math.min(DATA.roll.from, ...realCumulative) / 25000) * 25000,
                max: Math.max(DATA.goal, ...realCumulative),
              }
            : isAll
            ? {
                ...commonScales.y,
                min: Math.min(0, Math.floor(Math.min(...realCumulative) / 5000) * 5000),
                max: Math.max(DATA.goal, ...realCumulative),
              }
            : { ...commonScales.y, ...paddedAxis(realCumulative) },
        },
      },
    });
  } else if (currentMode === "daily") {
    const values = labels.map((date) => {
      const entry = dayMap.get(date);
      return entry ? dayValue(entry) : null;
    });
    chart = new Chart(ctx, {
      type: "bar",
      data: {
        labels,
        datasets: [{
          data: values,
          backgroundColor: values.map((v) => (v >= 0 ? POSITIVE : NEGATIVE)),
          borderRadius: 2,
          maxBarThickness: 10,
        }],
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        interaction: { mode: "index", intersect: false },
        plugins: {
          legend: { display: false },
          tooltip: {
            ...tooltipBase,
            callbacks: {
              ...tooltipBase.callbacks,
              label: (item) => "Profit: " + fmtMoney(item.parsed.y, { signed: true }),
            },
            filter: (item) => item.parsed.y !== null,
          },
        },
        scales: DATA.days.length ? commonScales : { ...commonScales, y: { ...commonScales.y, ...paddedAxis([]) } },
      },
    });
  } else {
    // Monthly: one bar per month, that month's net for the selected site. A month
    // with no tracked day at all stays null — no bar — so the months after the latest
    // session read as not-yet-played rather than as break-even.
    const monthly = Array(12).fill(null);
    for (const day of DATA.days) {
      const m = Number(day.date.slice(5, 7)) - 1;
      monthly[m] = (monthly[m] || 0) + dayValue(day);
    }
    const realMonthly = monthly.filter((v) => v !== null);
    chart = new Chart(ctx, {
      type: "bar",
      data: {
        labels: MONTH_NAMES.map((name) => name.slice(0, 3)),
        datasets: [{
          data: monthly,
          backgroundColor: monthly.map((v) => (v >= 0 ? POSITIVE : NEGATIVE)),
          borderRadius: 3,
          maxBarThickness: 48,
        }],
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        interaction: { mode: "index", intersect: false },
        plugins: {
          legend: { display: false },
          tooltip: {
            ...tooltipBase,
            callbacks: {
              // The shared title callback parses its label as a date; "Jan" isn't one.
              title: (items) => `${MONTH_NAMES[items[0].dataIndex]} ${DATA.year}`,
              label: (item) => "Profit: " + fmtMoney(item.parsed.y, { signed: true }),
            },
            filter: (item) => item.parsed.y !== null,
          },
        },
        scales: {
          // Twelve real categories, so none of the daily axis's tick filtering applies.
          x: { ticks: { color: "#8c867b" }, grid: { display: false } },
          y: { ...commonScales.y, ...paddedAxis(realMonthly) },
        },
      },
    });
  }
}

function renderGraphToggle() {
  document.querySelectorAll("#graph-toggle .pill").forEach((btn) => {
    btn.classList.toggle("active", btn.dataset.mode === currentMode);
  });
}

// Bound once, at boot. This used to live inside renderGraphToggle(), which each click
// re-ran — so every click stacked another listener, and after a few toggles a single
// click redrew the chart once per accumulated listener.
function bindGraphToggle() {
  document.querySelectorAll("#graph-toggle .pill").forEach((btn) => {
    btn.addEventListener("click", () => {
      currentMode = btn.dataset.mode;
      renderGraphToggle();
      renderChart();
    });
  });
}

/* ---------------- boot ---------------- */

async function init() {
  const res = await fetch(document.body.dataset.src || "data/2026.json", { cache: "no-store" });
  DATA = await res.json();

  renderHero({ animate: true });
  renderFilter();
  renderCalendar();
  bindGraphToggle();
  renderGraphToggle();
  renderChart();
}

// The HTML carries a pre-rendered total (site_prerender.py), hidden while the script
// runs so the count-up starts from $0. If loading fails, show it rather than nothing.
init().catch(() => {
  document.getElementById("hero-total").classList.remove("prerendered");
});

/* ---------------- cross-page view transition ---------------- */

// The cell being navigated to is the one that flies out of the calendar and lands as the
// day page's headline figure. It is tagged here at the last moment rather than in
// renderCalendar because a view-transition-name has to be unique in the document, and
// tagging all 365 cells up front would make every one of them its own transition group.
//
// pageswap fires once the navigation is committed but before the outgoing snapshot is
// taken, so what is set here is what gets captured.
addEventListener("pageswap", (event) => {
  if (!event.viewTransition) return;
  const activation = event.activation;
  const target = activation && activation.entry ? activation.entry.url : null;
  if (!target) return;

  // A cell can still be carrying the name from an earlier navigation (the back button
  // restores this page from bfcache untouched). Two cells sharing a name makes the
  // browser skip the group, so clear before tagging. Leaving the name on until then is
  // deliberate: it is what gives the return trip the same morph in reverse.
  for (const stale of document.querySelectorAll("a.day-cell.vt-leaving")) {
    stale.classList.remove("vt-leaving");
    stale.style.viewTransitionName = "";
  }

  for (const cell of document.querySelectorAll("a.day-cell")) {
    if (cell.href !== target) continue;
    cell.classList.add("vt-leaving");
    cell.style.viewTransitionName = "day-figure";
    break;
  }
});
