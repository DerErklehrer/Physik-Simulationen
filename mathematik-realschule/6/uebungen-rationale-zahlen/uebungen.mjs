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

function fractionFigures(leaves) {
  if (!leaves.length) return '';
  const figures = leaves.map(leaf => {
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
      '</figcaption><div class="fraction-units" role="img" aria-label="' + description + (n < 0 ? ', dargestellt ist der Betrag' : '') + '">' + strips + '</div></figure>';
  }).join('');
  const signed = leaves.some(({ value }) => value.n < 0) ? ' Bei einer negativen Zahl zeigen die Stücke den Betrag. Das Minuszeichen steht am Bruch.' : '';
  return '<h3>Bruchstücke</h3><p>Jeder Streifen ist ein Ganzes. Der Nenner gibt die Einteilung an. Die magentafarbenen Stücke zeigen, wie viele Teile gemeint sind.' +
    signed + '</p>' + figures;
}

function decimalFigures(leaves) {
  if (!leaves.length) return '';
  const scale = 1000;
  const values = leaves.map(({ value }) => Math.round(value.n * scale / value.d));
  const min = Math.min(0, Math.floor(Math.min(...values) / scale)) * scale;
  const max = Math.max(0, Math.ceil(Math.max(...values) / scale)) * scale;
  const label = value => String(value / scale).replace('-', '−').replace('.', ',');
  function numberLine(value, start, end, step, majorStep, zoom = false) {
    const position = tick => (tick - start) / (end - start) * 100;
    const count = (end - start) / step;
    const ticks = Array.from({ length: count + 1 }, (_, index) => {
      const tick = start + index * step;
      const major = (tick - start) % majorStep === 0;
      const zero = tick === 0 ? ' zero' : '';
      return '<span class="tick' + (major ? ' major' : '') + zero + '" style="left:' + position(tick) + '%">' +
        (major ? '<span>' + label(tick) + '</span>' : '') + '</span>';
    }).join('');
    const precision = label(step);
    return '<div class="decimal-line' + (zoom ? ' zoom' : '') + '" role="img" aria-label="' +
      (zoom ? 'Ausschnitt. ' : 'Zahlengerade. ') + label(value) + ' liegt zwischen ' + label(start) + ' und ' + label(end) +
      '. Teilstriche im Abstand von ' + precision + '.">' + ticks +
      '<span class="decimal-point" style="left:' + position(value) + '%"></span></div>';
  }
  const figures = leaves.map((leaf, index) => {
    const value = values[index];
    const step = value % 10 !== 0 ? 1 : value % 100 !== 0 ? 10 : 100;
    const span = 10 * step;
    const start = Math.floor(value / span) * span;
    const zoom = step < 100
      ? '<div class="decimal-zoom"><p class="note">Ausschnitt · Ein Teilstrich entspricht ' + label(step) +
        '.</p>' + numberLine(value, start, start + span, step, span / 2, true) + '</div>' : '';
    return '<figure class="decimal-figure"><figcaption>' + math(term(leaf)) + '</figcaption>' +
      numberLine(value, min, max, 100, scale) + zoom + '</figure>';
  }).join('');
  return '<h3>Dezimalzahlen auf der Zahlengeraden</h3><p>Der Punkt markiert die Zahl. Zwischen zwei ganzen Zahlen liegen zehn gleich große Schritte.</p>' + figures;
}

function showPicture(task) {
  const fractions = task.leaves.filter(leaf => leaf.style !== 'decimal');
  const decimals = task.leaves.filter(leaf => leaf.style === 'decimal');
  const nodes = postorder(task.node);
  const plan = nodes.length > 1 ? '<h3>Rechenplan</h3><ol>' +
    nodes.slice(0, -1).map(node => '<li>Berechne ' + math(term(node)) + '.</li>').join('') +
    '<li>Setze die Zwischenergebnisse in den ganzen Term ein.</li></ol>' : '';
  element('picture-content').innerHTML = fractionFigures(fractions) + decimalFigures(decimals) + plan;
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
