const header = document.querySelector('.site-header');
const nav = document.querySelector('#site-nav');
const navToggle = document.querySelector('.nav-toggle');
const mobile = window.matchMedia('(max-width: 760px)');
const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
const navLinks = [...nav.querySelectorAll('a')];
const navSections = navLinks.map(link => document.querySelector(link.hash));

function setNavigation(open) {
  nav.classList.toggle('is-open', open);
  nav.inert = mobile.matches && !open;
  navToggle.setAttribute('aria-expanded', String(open));
  navToggle.setAttribute('aria-label', open ? 'Закрыть навигацию' : 'Открыть навигацию');
}

header.classList.add('nav-ready');
setNavigation(false);
mobile.addEventListener('change', () => setNavigation(false));
navToggle.addEventListener('click', () => {
  const opening = navToggle.getAttribute('aria-expanded') === 'false';
  setNavigation(opening);
  if (opening) navLinks[0].focus();
});
header.addEventListener('keydown', event => {
  if (event.key === 'Escape' && nav.classList.contains('is-open')) {
    setNavigation(false);
    navToggle.focus();
  }
});
header.addEventListener('focusout', event => {
  if (nav.classList.contains('is-open') && !header.contains(event.relatedTarget)) setNavigation(false);
});
document.addEventListener('click', event => {
  if (nav.classList.contains('is-open') && !header.contains(event.target)) setNavigation(false);
});
navLinks.forEach((link, index) => {
  link.addEventListener('click', () => {
    setNavigation(false);
    if (mobile.matches) {
      navSections[index].tabIndex = -1;
      navSections[index].focus({ preventScroll: true });
    }
  });
});

let scrollFrame = 0;
let currentSection;
let sectionTops = [];
let readingOffset = 0;
function updateNavigation(pageY) {
  const readingLine = pageY + readingOffset;
  let index = sectionTops.length - 1;
  while (index >= 0 && sectionTops[index] > readingLine) index--;
  if (index === currentSection) return;
  currentSection = index;
  navLinks.forEach((link, position) => {
    if (position === index) link.setAttribute('aria-current', 'location');
    else link.removeAttribute('aria-current');
  });
}
function scheduleScrollUpdate() {
  if (scrollFrame) return;
  scrollFrame = requestAnimationFrame(() => {
    scrollFrame = 0;
    const pageY = window.scrollY;
    updateNavigation(pageY);
    updateCupScroll(pageY);
  });
}

const tabsContainer = document.querySelector('.menu-tabs');
const tabs = [...tabsContainer.querySelectorAll('button')];
const panels = tabs.map(tab => document.getElementById(tab.getAttribute('aria-controls')));
const panelsContainer = document.querySelector('.menu-panels');
let activeCategory = -1;

tabsContainer.setAttribute('role', 'tablist');
tabs.forEach((tab, index) => {
  tab.setAttribute('role', 'tab');
  panels[index].setAttribute('role', 'tabpanel');
  panels[index].setAttribute('aria-labelledby', tab.id);
  tab.addEventListener('click', () => selectCategory(index));
});

function selectCategory(active) {
  if (active === activeCategory) return;
  const offset = activeCategory < 0 ? 0 : Math.sign(active - activeCategory) * 12;
  panelsContainer.style.setProperty('--menu-enter', `${offset}px`);
  activeCategory = active;
  tabs.forEach((tab, index) => {
    const selected = index === active;
    tab.setAttribute('aria-selected', String(selected));
    tab.tabIndex = selected ? 0 : -1;
    panels[index].inert = !selected;
    panels[index].setAttribute('aria-hidden', String(!selected));
    panels[index].classList.toggle('is-active', selected);
    panels[index].tabIndex = selected ? 0 : -1;
  });
}

function syncCategoryToHash() {
  const index = panels.findIndex(panel => '#' + panel.id === location.hash);
  if (index >= 0) selectCategory(index);
}

selectCategory(0);
syncCategoryToHash();
window.addEventListener('hashchange', syncCategoryToHash);
tabsContainer.hidden = false;
panelsContainer.classList.add('enhanced-menu');

tabsContainer.addEventListener('keydown', event => {
  const index = tabs.indexOf(event.target);
  if (index === -1) return;

  let next;
  switch (event.key) {
    case 'ArrowRight': next = (index + 1) % tabs.length; break;
    case 'ArrowLeft': next = (index + tabs.length - 1) % tabs.length; break;
    case 'Home': next = 0; break;
    case 'End': next = tabs.length - 1; break;
    default: return;
  }
  event.preventDefault();
  selectCategory(next);
  tabs[next].focus();
});

const menuJump = document.querySelector('[data-menu-jump]');
menuJump.addEventListener('click', event => {
  if (event.defaultPrevented || event.button > 0 || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
  const category = panels.findIndex(panel => '#' + panel.id === menuJump.hash);
  if (category < 0) return;
  event.preventDefault();
  if (location.hash !== menuJump.hash) history.pushState(null, '', menuJump.hash);
  selectCategory(category);
  tabs[category].focus({ preventScroll: true });
  tabsContainer.closest('#menu').scrollIntoView();
});

const hero = document.querySelector('.hero');
const cup = document.querySelector('.cup-object');
const nativeCupScroll = window.CSS?.supports('(animation-timeline: scroll(root block)) and (animation-range: 0px 100px)');
let cupScrollRange = 0;
let lastCupOffset;

function updateCupScroll(pageY) {
  if (nativeCupScroll) return;
  if (reduceMotion.matches) {
    hero.style.removeProperty('--cup-scroll-y');
    lastCupOffset = undefined;
    return;
  }

  const distance = Math.min(Math.max(pageY, 0), cupScrollRange);
  if (distance === lastCupOffset) return;
  lastCupOffset = distance;
  hero.style.setProperty('--cup-scroll-y', `${(distance * 1.15).toFixed(2)}px`);
}

function measureScrollLayout() {
  const pageY = window.scrollY;
  readingOffset = header.offsetHeight + Math.min(140, window.innerHeight * .2);
  sectionTops = navSections.map(section => section.getBoundingClientRect().top + pageY);
  const height = hero.offsetHeight;
  if (nativeCupScroll && height !== cupScrollRange) hero.style.setProperty('--cup-scroll-range', `${height}px`);
  cupScrollRange = height;
  updateNavigation(pageY);
  updateCupScroll(pageY);
}

measureScrollLayout();
window.addEventListener('scroll', scheduleScrollUpdate, { passive: true });
window.addEventListener('resize', measureScrollLayout);
if ('ResizeObserver' in window) {
  const layoutObserver = new ResizeObserver(measureScrollLayout);
  layoutObserver.observe(header);
  document.querySelectorAll('main > section').forEach(section => layoutObserver.observe(section));
} else {
  window.addEventListener('load', measureScrollLayout, { once: true });
}
reduceMotion.addEventListener('change', () => updateCupScroll(window.scrollY));
const about = document.querySelector('#about');
const pukh = document.querySelector('.pukh');
const expression = pukh.querySelector('.pukh-expression');
const reply = document.querySelector('.pukh-reply');
let replyTimer;
pukh.hidden = false;
document.querySelector('.pukh-hint').hidden = false;
document.querySelector('.pukh-fallback').hidden = true;

pukh.addEventListener('click', () => {
  if (pukh.classList.contains('is-squished')) return;
  clearTimeout(replyTimer);
  pukh.classList.add('is-squished');
  reply.textContent = 'Ой, сплющили!';
  setTimeout(() => pukh.classList.remove('is-squished'), 580);
  replyTimer = setTimeout(() => { reply.textContent = ''; }, 1800);
});

function trackPointer(area, element, axes, locate, lag) {
  const rest = axes.map(() => 0);
  const position = rest.slice();
  let target = rest;
  let frame = null;
  let lastTime = null;

  function update(now) {
    const elapsed = lastTime === null ? 16 : Math.min(now - lastTime, 40);
    const step = 1 - Math.exp(-elapsed / lag);
    let moving = false;
    axes.forEach(([property, unit], index) => {
      const remaining = target[index] - position[index];
      if (Math.abs(remaining) < .02) {
        position[index] = target[index];
      } else {
        position[index] += remaining * step;
        moving = true;
      }
      element.style.setProperty(property, position[index].toFixed(2) + unit);
    });
    lastTime = moving ? now : null;
    frame = moving ? requestAnimationFrame(update) : null;
  }

  function aim(next) {
    target = next;
    if (frame === null) frame = requestAnimationFrame(update);
  }

  area.addEventListener('pointermove', event => {
    if (event.pointerType !== 'mouse' || reduceMotion.matches) return;
    const next = locate(event);
    if (next) aim(next);
  }, { passive: true });

  area.addEventListener('pointerleave', () => {
    if (!reduceMotion.matches) aim(rest);
  });

  reduceMotion.addEventListener('change', () => {
    if (!reduceMotion.matches) return;
    if (frame !== null) cancelAnimationFrame(frame);
    frame = null;
    lastTime = null;
    target = rest;
    position.fill(0);
    axes.forEach(([property]) => element.style.removeProperty(property));
  });
}

trackPointer(hero, cup, [['--cup-x', 'px'], ['--cup-y', 'px'], ['--cup-turn', 'deg']], event => {
  const rect = hero.getBoundingClientRect();
  const x = (event.clientX - rect.left) / rect.width - .5;
  const y = (event.clientY - rect.top) / rect.height - .5;
  return [x * 14, y * 10, x * 2.8];
}, 145);

const expressionAxes = [
  ['--face-x', 'px'], ['--face-y', 'px'], ['--eye-x', 'px'], ['--eye-y', 'px']
];
trackPointer(about, expression, expressionAxes, event => {
  if (pukh.classList.contains('is-squished')) return null;
  const rect = pukh.getBoundingClientRect();
  const x = (event.clientX - rect.left) / rect.width - .5;
  const y = (event.clientY - rect.top) / rect.height - .42;
  const reach = Math.max(.32, Math.hypot(x, y));
  return [x * 7 / reach, y * 5 / reach, x * 5 / reach, y * 6 / reach];
}, 92);

const orderDialog = document.querySelector('#order-dialog');
const orderOpen = document.querySelector('.order-open');
const orderForm = orderDialog.querySelector('.order-form');
const orderStatus = orderForm.querySelector('.order-status');
const orderPhone = orderForm.elements.namedItem('phone');
const orderName = orderForm.elements.namedItem('name');
const orderPicker = orderForm.querySelector('.order-picker');
const orderOptions = orderForm.querySelector('.order-options');
const orderSelection = orderForm.querySelector('.order-selection');

function populateOrderOptions() {
  const options = document.createDocumentFragment();
  for (const panel of panels) {
    const category = document.createElement('fieldset');
    category.className = 'order-category';

    const legend = document.createElement('legend');
    legend.textContent = panel.querySelector('.category-name').textContent;
    category.append(legend);

    for (const row of panel.querySelectorAll('.menu-list li')) {
      const title = row.querySelector('h4').textContent;
      const label = document.createElement('label');
      label.className = 'order-choice';

      const checkbox = document.createElement('input');
      checkbox.type = 'checkbox';
      checkbox.name = 'items';
      checkbox.value = title;

      const name = document.createElement('span');
      name.textContent = title;
      const price = document.createElement('b');
      price.textContent = row.querySelector('b').textContent;

      label.append(checkbox, name, price);
      category.append(label);
    }

    options.append(category);
  }
  orderOptions.append(options);
}

function selectedOrderItems() {
  return Array.from(orderOptions.querySelectorAll('input:checked'), item => item.value);
}

function updateOrderSelection() {
  const selected = selectedOrderItems();
  orderSelection.textContent = selected.length ? 'Выбрано: ' + selected.join(', ') : 'Позиции пока не выбраны';
}

orderOpen.addEventListener('click', () => {
  if (!orderOptions.childElementCount) populateOrderOptions();
  orderDialog.showModal();
});
orderDialog.querySelector('.order-close').addEventListener('click', () => orderDialog.close());

orderForm.addEventListener('input', ({ target }) => {
  target.setCustomValidity('');
  orderStatus.textContent = '';
  if (target.name === 'items') updateOrderSelection();
});

orderForm.addEventListener('submit', event => {
  event.preventDefault();
  if (!orderName.value.trim()) {
    orderName.setCustomValidity('Укажи имя.');
    orderName.reportValidity();
    return;
  }

  const phone = orderPhone.value.trim();
  const digitCount = phone.replace(/\D/g, '').length;
  if (!/^\+?[0-9 ()-]+$/.test(phone) || digitCount < 10 || digitCount > 15) {
    orderPhone.setCustomValidity('Введи номер телефона: от 10 до 15 цифр.');
    orderPhone.reportValidity();
    return;
  }

  if (!selectedOrderItems().length) {
    orderPicker.open = true;
    orderSelection.textContent = 'Выбери хотя бы одну позицию.';
    orderOptions.querySelector('input')?.focus();
    return;
  }

  orderStatus.textContent = 'Заявка заполнена.';
});

orderForm.querySelector('.order-fields').disabled = false;
orderOpen.disabled = false;

if ('IntersectionObserver' in window) {
  const animationVisibility = new IntersectionObserver(entries => {
    entries.forEach(({ target, isIntersecting }) => {
      target.classList.toggle('is-offscreen', !isIntersecting);
    });
  });
  animationVisibility.observe(hero);
  animationVisibility.observe(pukh);

  const appear = new IntersectionObserver(entries => {
    entries.forEach(({ target, isIntersecting }) => {
      if (!isIntersecting) return;
      if (!reduceMotion.matches) {
        const isImage = target.matches('.photo, .map-frame, .footer-logo, .mascot-art');
        const duration = isImage ? 440 : 380;
        target.animate(
          [
            { opacity: isImage ? .72 : .85, translate: isImage ? '0 16px' : '0 9px' },
            { opacity: 1, translate: 'none' }
          ],
          { duration, easing: 'cubic-bezier(.22,.75,.22,1)' }
        );
      }
      appear.unobserve(target);
    });
  }, { threshold: .12 });

  const reveal = document.querySelectorAll([
    '.section h2', '.section-label', '.section-head > p', '.drink .photo', '.drink figcaption > *',
    '.specials .button', '.menu-tabs', '.extras li', '.about-copy > p', '.mascot-art', '.mascot figcaption',
    '.atmosphere .photo', '.atmosphere-quote', '.visit-copy > p', '.visit-details', '.map-frame',
    '.map figcaption', '.order-copy > p', '.order-open', '.footer-top > *', '.footer-logo', '.footer-bottom > *'
  ].join(','));
  reveal.forEach(element => appear.observe(element));
}
