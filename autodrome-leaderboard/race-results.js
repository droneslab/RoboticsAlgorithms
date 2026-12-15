'use strict';

const pairName = race => race.groups.map(groupName).join(' vs ');
const byTime = new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeStyle: 'short' });

function resultLabel(race) {
  if (race.winner != null) return groupName(race.winner) + ' wins';
  if (race.status === 'complete') return 'No winner';
  return race.status === 'interrupted' ? 'Interrupted' : 'Run error';
}

function openRaceReplay(race) {
  openReplay(race.media.mp4, pairName(race) + ' · Gate ' + race.start_gate);
}

function renderOverview(races, matchCount) {
  const stats = byId('overview-stats');
  const cleanTimes = races.flatMap(race => Object.values(race.cars || {}))
    .filter(car => car.lap_complete && car.obstacle_collisions === 0 && car.lap_time_s != null)
    .map(car => car.lap_time_s);
  const entries = [
    ['Matches run', matchCount],
    ['Recorded runs', races.length],
    ['Fastest clean finish', lapTime(cleanTimes.length ? Math.min(...cleanTimes) : null)],
  ];
  for (const [label, value] of entries) {
    const stat = element('div', '', 'stat');
    stat.append(element('dt', label), element('dd', String(value)));
    stats.append(stat);
  }
  stats.hidden = false;

  const latest = races[0];
  const caption = byId('featured-caption');
  const details = element('div', '', 'feature-text');
  details.append(element('p', 'Latest run · Gate ' + latest.start_gate, 'eyebrow'),
    element('h2', pairName(latest)), element('p', resultLabel(latest), 'feature-result'));
  caption.append(details);
  if (latest.media.mp4) {
    caption.append(button('Watch replay', () => openRaceReplay(latest), 'play-button'));
  }
  caption.hidden = false;
}

function matchCard(match, races, openResult) {
  const race = races.get(match.runs.at(-1));
  const card = element('article', '', 'match-card' + (match.winner != null ? ' decided' : ''));
  const heading = element('div', '', 'match-heading');
  const attemptCount = match.runs.length;
  heading.append(element('h4', 'Match ' + match.id),
    element('span', attemptCount + (attemptCount === 1 ? ' run' : ' runs')));
  card.append(heading);
  for (const [index, group] of race.groups.entries()) {
    const winner = group === match.winner;
    const entry = element('div', '', 'match-team' + (winner ? ' advanced' : ''));
    const name = element('span', groupName(group));
    if (winner) name.append(element('small', match.override ? 'Advanced' : 'Winner'));
    entry.append(name, element('span', lapTime(race.cars?.[index + 1]?.lap_time_s), 'time'));
    card.append(entry);
  }
  const link = element('a', 'Race results', 'match-link');
  link.href = '#' + race.run_id;
  link.addEventListener('click', event => {
    event.preventDefault();
    openResult(race.run_id);
  });
  card.append(link);
  return card;
}

function renderBracket(rounds, races, openResult) {
  const bracket = byId('bracket');
  const links = element('canvas', '', 'bracket-links');
  links.setAttribute('aria-hidden', 'true');
  bracket.append(links);
  bracket.style.setProperty('--rounds', rounds.length);
  const cards = new Map();
  for (const round of rounds) {
    const column = element('section', '', 'bracket-round');
    const heading = element('div', '', 'round-heading');
    heading.append(element('h3', round.name),
      element('span', String(round.matches.length), 'round-count'));
    const matches = element('div', '', 'round-matches');
    for (const match of round.matches) {
      const card = matchCard(match, races, openResult);
      cards.set(match.id, card);
      matches.append(card);
    }
    column.append(heading, matches);
    bracket.append(column);
  }
  function drawLinks() {
    const bounds = bracket.getBoundingClientRect();
    if (!bounds.width || getComputedStyle(links).display === 'none') return;
    const scale = window.devicePixelRatio || 1;
    links.width = bounds.width * scale;
    links.height = bounds.height * scale;
    const context = links.getContext('2d');
    context.scale(scale, scale);
    context.lineWidth = 1.5;
    context.strokeStyle = '#aab0bf';
    for (const { matches } of rounds) {
      for (const match of matches) {
        const target = cards.get(match.id).getBoundingClientRect();
        match.sources.filter(source => cards.has(source)).forEach(source => {
          const origin = cards.get(source).getBoundingClientRect();
          const x1 = origin.right - bounds.left;
          const x2 = target.left - bounds.left;
          const y1 = origin.top + origin.height / 2 - bounds.top;
          const y2 = target.top + target.height / 2 - bounds.top;
          const bend = (x1 + x2) / 2;
          context.beginPath();
          context.moveTo(x1, y1);
          context.lineTo(bend, y1);
          context.lineTo(bend, y2);
          context.lineTo(x2, y2);
          context.stroke();
        });
      }
    }
  }
  new ResizeObserver(drawLinks).observe(bracket);
}

function carScore(race, group, index) {
  const score = race.cars?.[index + 1];
  const card = element('section', '', 'car-score slot-' + (index + 1));
  const heading = element('div', '', 'car-heading');
  heading.append(element('span', 'Car ' + (index + 1), 'eyebrow'),
    element('h3', groupName(group)));
  const status = score?.lap_complete ? 'Finished' : score ? 'Did not finish' : 'No score';
  heading.append(element('span', status, 'finish-status'));
  card.append(heading);
  if (score) {
    const scores = element('dl', '', 'score-list');
    const values = [
      ['Lap time', lapTime(score.lap_time_s)],
      ['Gates passed', score.gates_passed == null ? '—' : score.gates_passed + '/' + score.total_gates],
      ['Obstacle hits', score.obstacle_collisions ?? '—'],
      ['Car contacts', score.car_contacts ?? '—'],
    ];
    for (const [label, value] of values) {
      scores.append(element('dt', label), element('dd', String(value)));
    }
    card.append(scores);
    if (score.error) card.append(element('p', score.error, 'run-note'));
  }
  return card;
}

function historyItem(race, matches) {
  const item = element('details', '', 'race-entry');
  item.id = race.run_id;
  const summary = element('summary');
  const date = race.ended_at ? byTime.format(new Date(race.ended_at)) : '';
  const stage = element('span', (race.round || 'Exhibition') + ' · Gate ' + race.start_gate, 'race-stage');
  const pairing = element('div', '', 'pairing');
  pairing.append(element('strong', pairName(race)), stage);
  summary.append(pairing, element('span', date, 'race-date'),
    element('span', resultLabel(race), race.winner != null ? 'outcome won' : 'outcome'),
    element('span', '', 'disclosure'));
  const body = element('div', '', 'race-body');
  const cars = element('div', '', 'car-scores');
  race.groups.forEach((group, index) => cars.append(carScore(race, group, index)));
  body.append(cars);
  const match = matches.get(race.match);
  if (match?.override && match.runs.at(-1) === race.run_id) {
    body.append(element('p', groupName(match.override.winner) + ' advanced by instructor decision' +
      (match.override.reason ? ' · ' + match.override.reason : ''), 'run-note'));
  }
  for (const note of [race.error, race.recording_error]) {
    if (note) body.append(element('p', note, 'run-note'));
  }
  const footer = element('div', '', 'run-footer');
  if (race.media.mp4) {
    footer.append(button('Watch replay', () => openRaceReplay(race), 'play-button'));
  } else {
    footer.append(element('span', 'Replay unavailable', 'race-stage'));
  }
  if (race.elapsed_s != null) {
    footer.append(element('span', 'Simulated race duration · ' + lapTime(race.elapsed_s), 'race-stage'));
  }
  body.append(footer);
  item.append(summary, body);
  return item;
}

function render({ rounds, races }) {
  const status = byId('results-status');
  if (!races.length) {
    status.textContent = 'Race results will appear when the first gated run is recorded.';
    return;
  }
  const matchList = rounds.flatMap(round => round.matches);
  const matches = new Map(matchList.map(match => [match.id, match]));
  const byRun = new Map(races.map(race => [race.run_id, race]));
  const list = byId('race-history');
  const filter = byId('round-filter');
  const items = races.map(race => ({ race, node: historyItem(race, matches) }));
  list.append(...items.map(item => item.node));
  const stages = [...rounds.map(round => round.name)];
  if (races.some(race => !race.round)) stages.push('Exhibition');
  filter.add(new Option('All rounds', ''));
  for (const stage of stages) filter.add(new Option(stage));
  byId('round-filter-label').hidden = stages.length < 2;
  function filterItems() {
    for (const { race, node } of items) {
      node.hidden = !!filter.value && filter.value !== (race.round || 'Exhibition');
    }
  }
  filter.addEventListener('change', filterItems);
  function openResult(id, changeHash = true) {
    if (!byRun.has(id)) return false;
    filter.value = '';
    filterItems();
    const result = byId(id);
    result.open = true;
    if (changeHash) history.replaceState(null, '', '#' + id);
    result.querySelector('summary').focus({ preventScroll: true });
    result.scrollIntoView({ block: 'start' });
    return true;
  }
  if (matchList.length) {
    byId('bracket-note').textContent = matchList.length + ' recorded matches';
    byId('leaderboard').hidden = false;
    renderBracket(rounds, byRun, openResult);
  }
  renderOverview(races, matchList.length);
  byId('replays').hidden = false;
  status.hidden = true;
  const fragment = location.hash.slice(1);
  if (!openResult(fragment, false)) {
    items[0].node.open = true;
    if (['leaderboard', 'replays'].includes(fragment)) byId(fragment).scrollIntoView({ block: 'start' });
  }
  window.addEventListener('hashchange', () => openResult(location.hash.slice(1), false));
}

async function load() {
  try {
    const response = await fetch('./results.json');
    if (!response.ok) throw new Error('Race results unavailable');
    render(await response.json());
  } catch {
    byId('results-status').textContent = 'Race results could not be loaded. Refresh the page to try again.';
  }
}

load();
