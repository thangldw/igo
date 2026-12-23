// Presentational panels of the training page. They take data and callbacks as arguments
// and touch only the container they are given, so they carry no shared page state.

/**
 * @typedef {{ topic: string, clean: number, total: number, due: number, weak?: boolean }} TopicStat
 * @typedef {{ date: string, note: string, url?: string }} JournalGame
 */

/** The last seven days as dots. @param {HTMLElement} box @param {number} streak @param {{ on?: boolean, today?: boolean, day: string }[]} dots */
export function renderWeek(box, streak, dots) {
  const line = document.createElement('p'),
    week = document.createElement('div');
  line.textContent = streak
    ? `Chuỗi ${streak} ngày liên tiếp.`
    : 'Giải một thẻ để bắt đầu chuỗi ngày.';
  week.className = 'week-dots';
  week.setAttribute('role', 'img');
  week.setAttribute(
    'aria-label',
    `7 ngày gần nhất: ${dots.filter((d) => d.on).length} ngày có luyện`
  );
  for (const d of dots) {
    const i = document.createElement('i');
    i.className = `${d.on ? 'on' : ''} ${d.today ? 'today' : ''}`;
    i.title = d.day;
    week.append(i);
  }
  box.replaceChildren(line, week);
}

/**
 * Level bar and badge row.
 * @param {HTMLElement} card
 * @param {import('./achievements.js').Level} lvl
 * @param {import('./achievements.js').Badge[]} list
 */
export function renderBadges(card, lvl, list) {
  const box = document.createElement('div');
  box.className = 'level-box';
  const head = document.createElement('p');
  head.className = 'level-head';
  head.textContent = `Cấp ${lvl.level} · ${lvl.title} · ${lvl.into}/${lvl.need} XP`;
  const bar = document.createElement('div');
  bar.className = 'level-bar';
  bar.setAttribute('role', 'progressbar');
  bar.setAttribute('aria-valuemin', '0');
  bar.setAttribute('aria-valuemax', String(lvl.need));
  bar.setAttribute('aria-valuenow', String(lvl.into));
  bar.setAttribute('aria-label', `Tiến tới cấp ${lvl.level + 1}`);
  const fill = document.createElement('i');
  fill.style.width = `${Math.round((100 * lvl.into) / lvl.need)}%`;
  bar.append(fill);
  const row = document.createElement('ul');
  row.className = 'badge-row';
  row.setAttribute('aria-label', 'Huy hiệu');
  for (const b of list) {
    const li = document.createElement('li');
    li.className = b.earned ? 'earned' : '';
    li.textContent = b.icon;
    li.title = `${b.name}: ${b.desc}${b.earned ? '' : ' (chưa đạt)'}`;
    li.setAttribute('aria-label', li.title);
    row.append(li);
  }
  box.append(head, bar, row);
  card.append(box);
}

/**
 * 12-week activity heatmap.
 * @param {HTMLElement} card @param {{ day: string, count: number, level: number }[][]} cols
 */
export function renderHeatmap(card, cols) {
  const box = document.createElement('div');
  box.className = 'heat';
  const title = document.createElement('p');
  title.className = 'heat-title';
  const active = cols.flat().filter((c) => c.count > 0).length;
  title.textContent = `12 tuần gần đây · ${active} ngày luyện`;
  const grid = document.createElement('div');
  grid.className = 'heat-grid';
  grid.setAttribute('role', 'img');
  grid.setAttribute('aria-label', `Lịch luyện 12 tuần: ${active} ngày có luyện`);
  for (const col of cols)
    for (const c of col) {
      const i = document.createElement('i');
      i.className = `l${c.level}`;
      if (c.level >= 0) i.title = `${c.day}: ${c.count} bài`;
      grid.append(i);
    }
  box.append(title, grid);
  card.append(box);
}

/**
 * Short celebration toast for newly earned badges or a level-up.
 * @param {string} icon @param {string} text
 */
export function celebrate(icon, text) {
  const toast = document.createElement('div');
  toast.className = 'cheer';
  toast.setAttribute('role', 'status');
  const i = document.createElement('span');
  i.textContent = icon;
  const t = document.createElement('b');
  t.textContent = text;
  toast.append(i, t);
  document.body.append(toast);
  setTimeout(() => toast.remove(), 3200);
}

/** Strong/weak topic list; `onPick(topicStat)` runs when a topic row is clicked. */
/** @param {HTMLElement} box @param {TopicStat[]} stats @param {(stat: TopicStat) => void} onPick */
export function renderTopics(box, stats, onPick) {
  box.replaceChildren();
  if (!stats.length) {
    const p = document.createElement('p');
    p.textContent = 'Chưa có dữ liệu. Làm vài bài để xem chủ đề nào cần luyện.';
    box.append(p);
    return;
  }
  for (const t of stats) {
    const row = document.createElement('button');
    row.type = 'button';
    row.className = `topic-row${t.weak ? ' weak' : ''}`;
    const head = document.createElement('span'),
      name = document.createElement('b'),
      num = document.createElement('small');
    name.textContent = t.topic;
    num.textContent = `${t.clean}/${t.total}${t.due ? ` · ${t.due} cần ôn` : ''}`;
    head.append(name, num);
    const bar = document.createElement('span'),
      fill = document.createElement('i');
    bar.className = 'topic-bar';
    fill.style.width = `${Math.round((100 * t.clean) / t.total)}%`;
    bar.append(fill);
    row.append(head, bar);
    row.onclick = () => onPick(t);
    box.append(row);
  }
}

/** Last ten post-game notes; links are only rendered for http(s) URLs. */
/** @param {HTMLElement} list @param {JournalGame[]} games */
export function renderJournal(list, games) {
  list.replaceChildren();
  for (const game of [...games].reverse().slice(0, 10)) {
    const item = document.createElement('div');
    item.className = 'game-item';
    const date = document.createElement('small');
    date.textContent = game.date;
    const note = document.createElement('p');
    note.textContent = game.note;
    item.append(date, note);
    try {
      const url = new URL(game.url);
      if (['http:', 'https:'].includes(url.protocol)) {
        const link = document.createElement('a');
        link.href = url.href;
        link.textContent = 'Xem ván ↗';
        link.target = '_blank';
        link.rel = 'noopener';
        item.append(link);
      }
    } catch {
      // no or malformed URL on this note: show it without a link
    }
    list.append(item);
  }
}
