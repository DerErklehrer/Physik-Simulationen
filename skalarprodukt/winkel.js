const angle = document.getElementById('angle');
const angleValue = document.getElementById('angle-value');
const dotValue = document.getElementById('dot-value');
const angleKind = document.getElementById('angle-kind');
const vector = document.getElementById('vector-v');
const vectorLabel = document.getElementById('v-label');
const arc = document.getElementById('angle-arc');
const arcLabel = document.getElementById('angle-label');
const rightDot = document.getElementById('right-dot');
const origin = {x: 180, y: 115};
const format = new Intl.NumberFormat('de-DE', {maximumFractionDigits: 2});

function pointOnArc(radius, radians) {
  return [origin.x + radius * Math.cos(radians), origin.y - radius * Math.sin(radians)];
}

function setPosition(element, [x, y], xAttribute = 'x', yAttribute = 'y') {
  element.setAttribute(xAttribute, x);
  element.setAttribute(yAttribute, y);
}

function drawAngle() {
  const degrees = angle.valueAsNumber;
  const radians = degrees * Math.PI / 180;
  const [endX, endY] = pointOnArc(96, radians);
  vector.setAttribute('transform', `rotate(${-degrees})`);
  vectorLabel.setAttribute('transform', `translate(${endX} ${endY - 9})`);

  const radius = 31;
  const [arcX, arcY] = pointOnArc(radius, radians);
  arc.setAttribute('d', degrees === 0 ? '' : `M${origin.x + radius} ${origin.y} A${radius} ${radius} 0 0 0 ${arcX} ${arcY}`);
  const [labelX, labelY] = pointOnArc(radius + 14, radians / 2);
  setPosition(arcLabel, [labelX, labelY - 5]);
  rightDot.setAttribute('visibility', degrees === 90 ? 'visible' : 'hidden');
  setPosition(rightDot, pointOnArc(radius / 2, Math.PI / 4), 'cx', 'cy');

  angleValue.value = `${degrees}°`;
  angle.setAttribute('aria-valuetext', `${degrees} Grad`);
  dotValue.textContent = format.format(degrees === 90 ? 0 : 12 * Math.cos(radians));

  if (degrees === 0) angleKind.textContent = 'gleichgerichtet';
  else if (degrees < 90) angleKind.textContent = 'spitzer Winkel';
  else if (degrees === 90) angleKind.textContent = 'rechter Winkel';
  else if (degrees < 180) angleKind.textContent = 'stumpfer Winkel';
  else angleKind.textContent = 'entgegengesetzt gerichtet';
}

function setAngle(degrees) {
  angle.value = String(degrees);
  drawAngle();
}

const rightPreset = document.getElementById('angle-right');
const randomPreset = document.getElementById('angle-random');
angle.addEventListener('input', drawAngle);
rightPreset.addEventListener('click', () => setAngle(90));
randomPreset.addEventListener('click', () => {
  const availableAngles = Array.from({length: 181}, (_, degrees) => degrees)
    .filter(degrees => degrees !== 90 && degrees !== angle.valueAsNumber);
  setAngle(availableAngles[Math.floor(Math.random() * availableAngles.length)]);
});
drawAngle();
for (const control of [angle, rightPreset, randomPreset]) control.disabled = false;
