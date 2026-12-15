import { answerMatches, createTask, math, operationNames, postorder, ruleFor, solutionSteps, term, tipFor } from './rechnen.mjs';

const element = id => document.getElementById(id);
const form = element('practice');
const category = element('category');
const level = element('level');
const operation = element('operation');
const answer = element('answer');
const feedback = element('feedback');
const tip = element('hint');
const picture = element('picture');
const showSolution = element('show-solution');
const solutionNote = element('solution-note');
const solution = element('solution');
const dialog = element('rule-dialog');
let currentTask, currentTerm;

function addRule(title, text) {
  const button = document.createElement('button');
  button.type = 'button';
  button.textContent = 'ⓘ ' + title;
  button.setAttribute('aria-haspopup', 'dialog');
  button.addEventListener('click', () => {
    element('rule-title').textContent = title;
    element('rule-text').textContent = text;
    dialog.showModal();
  });
  element('rules').append(button);
}

function showRules(task) {
  element('rules').replaceChildren();
  const decimals = task.category === 'decimals';
  const expressions = postorder(task.node);
  for (const op of new Set(expressions.map(node => node.op))) {
    addRule(operationNames[op], ruleFor(op, decimals));
  }
  if (task.leaves.some(leaf => leaf.style === 'mixed')) {
    addRule('Gemischte Zahl', 'Multipliziere die ganze Zahl mit dem Nenner und addiere den Zähler. Der Nenner bleibt gleich. Bei einer negativen gemischten Zahl gehört das Minus zur ganzen Zahl einschließlich ihres Bruchteils.');
  }
  if (!decimals && task.leaves.some(leaf => leaf.style === 'decimal')) {
    addRule('Dezimalzahl als Bruch', 'Schreibe die Ziffern ohne Komma in den Zähler. Eine Nachkommastelle bedeutet Zehntel, zwei bedeuten Hundertstel, drei Tausendstel. Kürze bei Bedarf.');
  }
  if (expressions.length > 1) {
    addRule('Rechenreihenfolge', 'Rechne zuerst in den Klammern, dann Punkt vor Strich. Gleichrangige Rechenzeichen rechnest du innerhalb derselben Ebene der Reihe nach von links nach rechts.');
  }
  if (task.level >= 2) {
    addRule('Vorzeichen', 'Bei der Addition mit verschiedenen Vorzeichen subtrahierst du die Beträge und übernimmst das Vorzeichen des größeren Betrags. Bei der Subtraktion addierst du die Gegenzahl. Zwei negative Faktoren oder eine Division zweier negativer Zahlen ergeben ein positives Ergebnis.');
  }
}

function fractionFigure(leaf, dense = false) {
  const { n, d, raw } = leaf.value;
  const numerator = Math.abs(raw ? raw[0] : n);
  const denominator = raw ? raw[1] : d;
  const wholes = Math.floor(numerator / denominator);
  const rest = numerator % denominator;
  const strips = Array.from({ length: Math.max(1, wholes + Number(rest > 0)) }, (_, index) => {
    const marked = index < wholes ? denominator : rest;
    const pieces = Array.from({ length: denominator }, (_, part) =>
      part < marked ? '<span class="filled"></span>' : '<span></span>'
    ).join('');
    return '<span class="strip" style="--parts:' + denominator + '">' + pieces + '</span>';
  }).join('');
  const description = (wholes ? wholes + (wholes === 1 ? ' Ganzes' : ' Ganze') + (rest ? ' und ' : '') : '') + (rest ? rest + ' von ' + denominator + ' gleich großen Stücken' : wholes ? '' : 'Keine Stücke');
  return '<figure class="fraction-figure"><figcaption>' + math(term(leaf)) +
    '</figcaption><div class="fraction-units' + (dense ? ' dense' : '') + '" role="img" aria-label="' + description +
    (n < 0 ? ', dargestellt ist der Betrag' : '') + '">' + strips + '</div></figure>';
}

function fractionFigures(leaves) {
  if (!leaves.length) return '';
  const figures = leaves.map(leaf => fractionFigure(leaf)).join('');
  const signed = leaves.some(({ value }) => value.n < 0) ? ' Bei einer negativen Zahl zeigen die Stücke den Betrag. Das Minuszeichen steht am Bruch.' : '';
  return '<h3>Bruchstücke</h3><p>Jeder Streifen ist ein Ganzes. Der Nenner gibt die Einteilung an. Die magentafarbenen Stücke zeigen, wie viele Teile gemeint sind.' +
    signed + '</p>' + figures;
}

const decimalLabel = value => String(value / 1000).replace('-', '−').replace('.', ',');

function numberLine(value, start, end, step, majorStep, { zoom = false, destination } = {}) {
  const position = tick => (tick - start) / (end - start) * 100;
  const count = (end - start) / step;
  const ticks = Array.from({ length: count + 1 }, (_, index) => {
    const tick = start + index * step;
    const major = (tick - start) % majorStep === 0;
    const zero = tick === 0 ? ' zero' : '';
    return '<span class="tick' + (major ? ' major' : '') + zero + '" style="left:' + position(tick) + '%">' +
      (major ? '<span>' + decimalLabel(tick) + '</span>' : '') + '</span>';
  }).join('');
  const stepping = destination !== undefined;
  const direction = stepping && destination < value ? 'links' : 'rechts';
  const movement = stepping
    ? 'Zahlengerade. Start ' + decimalLabel(value) + '. Der Pfeil führt um ' + decimalLabel(Math.abs(destination - value)) + ' nach ' + direction + '.'
    : (zoom ? 'Ausschnitt. ' : 'Zahlengerade. ') + decimalLabel(value) + ' liegt zwischen ' + decimalLabel(start) + ' und ' + decimalLabel(end) + '.';
  const arrow = stepping ? '<span class="calculation-arrow' + (direction === 'links' ? ' backwards' : '') +
    '" style="left:' + position(Math.min(value, destination)) + '%;width:' +
    Math.abs(position(destination) - position(value)) + '%"></span>' : '';
  return '<div class="decimal-line' + (zoom ? ' zoom' : '') + (stepping ? ' with-arrow' : '') + '" role="img" aria-label="' +
    movement + ' Teilstriche im Abstand von ' + decimalLabel(step) + '.">' + ticks + arrow +
    '<span class="decimal-point" style="left:' + position(value) + '%"></span></div>';
}

function decimalFigures(leaves) {
  if (!leaves.length) return '';
  const scale = 1000;
  const values = leaves.map(({ value }) => Math.round(value.n * scale / value.d));
  const min = Math.min(0, Math.floor(Math.min(...values) / scale)) * scale;
  const max = Math.max(0, Math.ceil(Math.max(...values) / scale)) * scale;
  const figures = leaves.map((leaf, index) => {
    const value = values[index];
    const step = value % 10 !== 0 ? 1 : value % 100 !== 0 ? 10 : 100;
    const span = 10 * step;
    const start = Math.floor(value / span) * span;
    const zoom = step < 100
      ? '<div class="decimal-zoom"><p class="note">Ausschnitt · Ein Teilstrich entspricht ' + decimalLabel(step) +
        '.</p>' + numberLine(value, start, start + span, step, span / 2, { zoom: true }) + '</div>' : '';
    return '<figure class="decimal-figure"><figcaption>' + math(term(leaf)) + '</figcaption>' +
      numberLine(value, min, max, 100, scale) + zoom + '</figure>';
  }).join('');
  return '<h3>Dezimalzahlen auf der Zahlengeraden</h3><p>Der Punkt markiert die Zahl. Zwischen zwei ganzen Zahlen liegen zehn gleich große Schritte.</p>' + figures;
}

function equalDenominator(node) {
  const values = [node.left.value, node.right.value];
  const denominators = values.map(value => value.raw?.[1] ?? value.d);
  const [first, second] = denominators;
  if (first === second) {
    return '<p>Beide Zahlen lassen sich bereits in gleich große Stücke mit dem Nenner ' + first + ' einteilen.</p>';
  }
  let common = first;
  while (common % second !== 0) common += first;
  const equivalents = values.map(value => ({
    style: 'fraction',
    value: { ...value, raw: [value.n * (common / value.d), common] }
  }));
  const description = node.op === '+'
    ? 'Addiere jetzt die Zähler und beachte ihre Vorzeichen.'
    : 'Ziehe jetzt den zweiten Zähler vom ersten ab und beachte die Vorzeichen.';
  const expanded = common <= 90
    ? equivalents.map(leaf => fractionFigure(leaf, common > 24)).join('')
    : '<p>Bei ' + common + ' Stücken pro Ganzem wäre die Einteilung zu fein zum Ablesen.</p><ul>' +
      equivalents.map(leaf => '<li>' + math(term(leaf)) + '</li>').join('') + '</ul>';
  return '<details class="operation-visual"><summary>Gleichnamig machen</summary><p>Unterteile jedes Ganze in ' +
    common + ' gleich große Stücke. Die markierte Menge bleibt gleich.</p>' + expanded + '<p>' + description + '</p></details>';
}

function decimalMovement(node) {
  const scale = 1000;
  const point = value => Math.round(value.n * scale / value.d);
  const from = point(node.left.value);
  const to = point(node.value);
  const direction = to < from ? 'links' : 'rechts';
  const major = Math.abs(to - from) < 400 ? 500 : 1000;
  const start = Math.floor(Math.min(from, to) / major) * major;
  const end = Math.ceil(Math.max(from, to) / major) * major;
  const step = (end - start) / 100 > 70 ? 200 : 100;
  const caption = 'Beginne bei ' + decimalLabel(from) + '. Gehe um ' + decimalLabel(Math.abs(to - from)) +
    ' nach ' + direction + '. Berechne den genauen Wert an der Pfeilspitze.';
  return '<details class="operation-visual"><summary>Rechenpfeil anzeigen</summary><p>' + caption + '</p>' +
    numberLine(from, start, end, step, major, { destination: to }) + '</details>';
}

function showPicture(task) {
  const fractions = task.leaves.filter(leaf => leaf.style !== 'decimal');
  const decimals = task.leaves.filter(leaf => leaf.style === 'decimal');
  const nodes = postorder(task.node);
  const plan = nodes.length > 1 ? '<h3>Rechenplan</h3><ol>' +
    nodes.slice(0, -1).map(node => '<li>Berechne ' + math(term(node)) + '.</li>').join('') +
    '<li>Setze die Zwischenergebnisse in den ganzen Term ein.</li></ol>' : '';
  const diagrams = nodes.filter(node =>
    (node.op === '+' || node.op === '−') && !node.left.op && !node.right.op
  ).map(node => {
    const decimalsOnly = node.left.style === 'decimal' && node.right.style === 'decimal';
    return '<div class="calculation-picture">' + (nodes.length > 1 ? '<p>' + math(term(node)) + '</p>' : '') +
      (decimalsOnly ? decimalMovement(node) : equalDenominator(node)) + '</div>';
  }).join('');
  element('picture-content').innerHTML = fractionFigures(fractions) + decimalFigures(decimals) + diagrams + plan;
}

function updateSolutionButton(visible) {
  solution.hidden = !visible;
  showSolution.setAttribute('aria-expanded', String(visible));
  showSolution.textContent = visible ? 'Musterlösung ausblenden' : 'Musterlösung anzeigen';
}

function newTask() {
  currentTask = createTask(category.value, Number(level.value), operation.value, currentTerm);
  currentTerm = term(currentTask.node);
  element('expression').innerHTML = math(currentTerm);
  tip.open = false;
  picture.open = false;
  element('hint-text').innerHTML = tipFor(currentTask);
  showPicture(currentTask);
  showRules(currentTask);
  element('solution-steps').replaceChildren();
  updateSolutionButton(false);
  showSolution.disabled = true;
  solutionNote.hidden = false;
  answer.value = '';
  feedback.textContent = '';
  delete feedback.dataset.correct;
}

form.addEventListener('submit', event => {
  event.preventDefault();
  const match = answerMatches(answer.value, currentTask.node.value);
  feedback.textContent = match === null ? 'Gib eine Zahl im angegebenen Format ein.'
    : match ? 'Richtig gerechnet.' : 'Das Ergebnis stimmt noch nicht. Prüfe deinen Rechenweg oder öffne den Tipp.';
  feedback.dataset.correct = String(match === true);
});

tip.addEventListener('toggle', () => {
  if (tip.open) {
    showSolution.disabled = false;
    solutionNote.hidden = true;
  }
});

element('next-tip').addEventListener('click', () => {
  picture.open = true;
  for (const diagram of picture.querySelectorAll('.operation-visual')) diagram.open = true;
  picture.querySelector('summary').focus();
});

showSolution.addEventListener('click', () => {
  if (showSolution.disabled) return;
  if (solution.hidden) {
    element('solution-steps').innerHTML = solutionSteps(currentTask).map(step =>
      '<li>' + step.instruction + '<p>' + math(step.expression) + '</p></li>'
    ).join('');
  }
  updateSolutionButton(solution.hidden);
});

for (const select of [category, level, operation]) select.addEventListener('change', newTask);
element('new-task').addEventListener('click', newTask);
newTask();
form.hidden = false;
