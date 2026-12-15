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

function showPicture(task) {
  const values = task.leaves.map(({ value }) => value.n / value.d);
  const min = Math.min(0, Math.floor(Math.min(...values)));
  const max = Math.max(0, Math.ceil(Math.max(...values)));
  const position = value => (value - min) / (max - min) * 100;
  const zero = position(0);
  const display = element('picture-content');
  const label = value => (value < 0 ? '−' : '') + Math.abs(value);
  const ticks = [...new Set([min, 0, max])].map(value =>
    '<span style="left:' + position(value) + '%">' + label(value) + '</span>'
  ).join('');
  const segments = task.leaves.map((leaf, i) => {
    const end = position(values[i]);
    return '<span>' + math(term(leaf)) + '</span><div class="axis" style="--zero:' + zero +
      '%" aria-hidden="true"><div class="segment" style="left:' + Math.min(zero, end) + '%;width:' +
      Math.abs(zero - end) + '%"></div></div>';
  }).join('');
  const nodes = postorder(task.node);
  const plan = nodes.length > 1 ? '<p><strong>Rechenplan</strong></p><ol>' +
    nodes.slice(0, -1).map(node => '<li>Berechne ' + math(term(node)) + '.</li>').join('') +
    '<li>Setze die Zwischenergebnisse in den ganzen Term ein.</li></ol>' : '';
  display.innerHTML = '<p>Jeder Balken reicht von null bis zur angegebenen Zahl. Alle Balken haben denselben Maßstab.</p>' +
    '<div class="operands"><span></span><div class="axis-labels" aria-hidden="true">' + ticks +
    '</div>' + segments + '</div>' + plan;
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
