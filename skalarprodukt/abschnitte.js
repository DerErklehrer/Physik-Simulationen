const topicLinks = [...document.querySelectorAll('.sections a[href^="#"]')];
const topics = topicLinks.map(link => document.getElementById(link.hash.slice(1)));
const stepNavigation = document.querySelector('.section-steps');
const previous = document.getElementById('section-prev');
const next = document.getElementById('section-next');
const position = document.getElementById('section-position');
let currentTopic = 0;

function showTopic(index, moveFocus = false) {
  currentTopic = index;
  for (const [topicIndex, topic] of topics.entries()) {
    const selected = topicIndex === index;
    topic.hidden = !selected;
    if (selected) topicLinks[topicIndex].setAttribute('aria-current', 'page');
    else topicLinks[topicIndex].removeAttribute('aria-current');
  }

  previous.disabled = index === 0;
  next.disabled = index === topics.length - 1;
  position.textContent = `${index + 1} von ${topics.length}`;

  if (moveFocus) {
    topics[index].querySelector('h2').focus({preventScroll: true});
    window.scrollTo(0, 0);
  }
}

function openTopic(index) {
  if (index === currentTopic) return;
  history.pushState(null, '', topicLinks[index].hash);
  showTopic(index, true);
}

function showTopicFromAddress(moveFocus) {
  const index = topicLinks.findIndex(link => link.hash === location.hash);
  showTopic(Math.max(0, index), moveFocus);
}

for (const [index, link] of topicLinks.entries()) {
  link.addEventListener('click', event => {
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    openTopic(index);
  });
}
previous.addEventListener('click', () => openTopic(currentTopic - 1));
next.addEventListener('click', () => openTopic(currentTopic + 1));
window.addEventListener('hashchange', () => showTopicFromAddress(true));

stepNavigation.hidden = false;
showTopicFromAddress(false);
