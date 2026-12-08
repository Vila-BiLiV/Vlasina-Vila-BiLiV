'use strict';

const menuToggle = document.querySelector('#menu-toggle');
const menu = document.querySelector('#nav-menu');
const mobileNav = matchMedia('(max-width: 900px)');

function setMenu(open) {
    menuToggle.setAttribute('aria-expanded', String(open));
    menu.classList.toggle('is-open', open);
    menu.inert = mobileNav.matches && !open;
}

menuToggle.closest('.navbar').classList.add('is-enhanced');
menuToggle.hidden = false;
setMenu(false);
menuToggle.addEventListener('click', () => setMenu(menuToggle.getAttribute('aria-expanded') === 'false'));
mobileNav.addEventListener('change', () => setMenu(false));
menu.addEventListener('click', (event) => {
    const link = event.target.closest('a');
    if (!link || !mobileNav.matches || event.defaultPrevented) return;
    setMenu(false);
    document.querySelector(link.hash)?.focus({ preventScroll: true });
});
document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && menuToggle.getAttribute('aria-expanded') === 'true') {
        setMenu(false);
        menuToggle.focus();
    }
});

const form = document.querySelector('#booking-form');
const { arrival, departure, guests } = form.elements;
const stayWeather = document.querySelector('#stay-weather');

document.querySelectorAll('a[href="#termin"]').forEach(link => {
    link.addEventListener('click', () => form.closest('section').focus({ preventScroll: true }));
});

// Budući adapter prima lokalne datume YYYY-MM-DD i broj gostiju.
// Vraća available, unavailable ili disconnected. Greška servisa se prosleđuje kao greška.
async function checkAvailability({ arrival, departure, guests }) {
    return 'disconnected';
}

function localDate(date) {
    const year = String(date.getFullYear()).padStart(4, '0');
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const day = String(date.getDate()).padStart(2, '0');
    return [year, month, day].join('-');
}

function departureMinimum(firstDay) {
    const [year, month, day] = firstDay.split('-').map(Number);
    const nextDay = new Date();
    nextDay.setFullYear(year, month - 1, day + 1);
    return localDate(nextDay);
}

function updateMinimums() {
    const today = localDate(new Date());
    arrival.min = today;
    const firstDay = arrival.value >= today ? arrival.value : today;
    departure.min = departureMinimum(firstDay);
}

function fieldError(field, message = '') {
    document.getElementById(field.getAttribute('aria-describedby')).textContent = message;
    if (message) field.setAttribute('aria-invalid', 'true');
    else field.removeAttribute('aria-invalid');
}

updateMinimums();
form.hidden = false;
form.addEventListener('focusin', updateMinimums);
form.addEventListener('input', (event) => {
    updateMinimums();
    if (event.target.matches('input')) fieldError(event.target);
    if (event.target === arrival) fieldError(departure);
});

form.addEventListener('submit', (event) => {
    event.preventDefault();
    updateMinimums();

    const errors = [
        [arrival, !arrival.value ? 'Izaberite datum dolaska.' :
            arrival.validity.rangeUnderflow ? 'Dolazak ne može biti u prošlosti.' : ''],
        [departure, !departure.value ? 'Izaberite datum odlaska.' :
            departure.validity.rangeUnderflow ? 'Odlazak mora biti posle dolaska i posle današnjeg dana.' : ''],
        [guests, !guests.validity.valid ? 'Unesite ceo broj gostiju, najmanje 1.' : '']
    ];
    errors.forEach(([field, message]) => fieldError(field, message));
    const firstError = errors.find(([, message]) => message);
    if (firstError) {
        firstError[0].focus();
        return;
    }

    form.dispatchEvent(new Event('show-stay-weather'));
    if (!stayWeather.hidden) stayWeather.focus();
});

const reviews = document.querySelector('#recenzije');
const reviewTrack = reviews.querySelector('#review-slides');
const reviewSlides = [...reviews.querySelectorAll('.review-card')];
const reviewPosition = reviews.querySelector('#review-position');
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
const wideReviews = matchMedia('(min-width: 1200px)');
let activeReview = 0;

function visibleReviewCount() {
    return wideReviews.matches ? 2 : 1;
}

function setActiveReview(index) {
    activeReview = index;
    const end = index + visibleReviewCount();
    reviewSlides.forEach((slide, i) => slide.setAttribute('aria-hidden', String(i < index || i >= end)));
    const range = end === index + 1 ? String(end) : (index + 1) + '–' + end;
    reviewPosition.textContent = range + ' / ' + reviewSlides.length;
    reviewPosition.setAttribute('aria-label', 'Recenzije ' + range + ' od ' + reviewSlides.length);
}

function showReview(index, animate = true) {
    const positions = reviewSlides.length - visibleReviewCount() + 1;
    const next = (index + positions) % positions;
    setActiveReview(next);
    reviewTrack.scrollTo({
        left: reviewSlides[next].offsetLeft - reviewSlides[0].offsetLeft,
        behavior: animate && !reducedMotion.matches ? 'smooth' : 'instant'
    });
}

function closestReview() {
    const start = reviewSlides[0].offsetLeft + reviewTrack.scrollLeft;
    return reviewSlides.slice(0, reviewSlides.length - visibleReviewCount() + 1).reduce((nearest, slide, index) =>
        Math.abs(slide.offsetLeft - start) < Math.abs(reviewSlides[nearest].offsetLeft - start) ? index : nearest, 0);
}

reviews.classList.add('is-enhanced');
reviews.querySelector('.review-controls').hidden = false;
reviews.querySelector('#review-prev').addEventListener('click', () => showReview(activeReview - 1));
reviews.querySelector('#review-next').addEventListener('click', () => showReview(activeReview + 1));
reviewTrack.addEventListener('keydown', event => {
    if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
    event.preventDefault();
    showReview(activeReview + (event.key === 'ArrowRight' ? 1 : -1));
});
reviewTrack.addEventListener('scrollend', () => {
    const nearest = closestReview();
    if (nearest !== activeReview) setActiveReview(nearest);
});

let reviewDrag;
reviewTrack.addEventListener('pointerdown', event => {
    if (event.pointerType !== 'mouse' || event.button !== 0) return;
    reviewDrag = { id: event.pointerId, x: event.clientX, left: reviewTrack.scrollLeft };
    reviewTrack.setPointerCapture(event.pointerId);
});
reviewTrack.addEventListener('pointermove', event => {
    if (reviewDrag?.id !== event.pointerId) return;
    const distance = event.clientX - reviewDrag.x;
    if (Math.abs(distance) < 6 && !reviewTrack.classList.contains('is-dragging')) return;
    reviewTrack.classList.add('is-dragging');
    reviewTrack.scrollLeft = reviewDrag.left - distance;
});
reviewTrack.addEventListener('lostpointercapture', () => {
    if (!reviewDrag) return;
    const nearest = closestReview();
    reviewDrag = undefined;
    if (reviewTrack.classList.contains('is-dragging')) {
        reviewTrack.classList.remove('is-dragging');
        showReview(nearest);
    }
});
showReview(0, false);
wideReviews.addEventListener('change', () => showReview(Math.min(activeReview, reviewSlides.length - visibleReviewCount()), false));

const galleryItems = [
    ...document.querySelectorAll('#galerija [data-gallery]'),
    document.querySelector('.villa-photo')
];
const openGallery = document.querySelector('#open-gallery');
const dialog = document.querySelector('#photo-dialog');
const photo = document.querySelector('#full-photo');
const caption = document.querySelector('#photo-caption');
const count = document.querySelector('#photo-count');
let activePhoto = 0;
let opener;

function showPhoto(index) {
    activePhoto = (index + galleryItems.length) % galleryItems.length;
    const link = galleryItems[activePhoto];
    const description = link.querySelector('img')?.alt || link.textContent.trim();
    photo.alt = description;
    photo.src = link.href;
    caption.textContent = description;
    count.textContent = 'Fotografija ' + (activePhoto + 1) + ' od ' + galleryItems.length;
}

function showGallery(index, trigger) {
    opener = trigger;
    showPhoto(index);
    dialog.showModal();
}

if (typeof dialog.showModal === 'function') {
    openGallery.querySelector('.gallery-total').textContent = '(' + galleryItems.length + ')';
    openGallery.hidden = false;
    openGallery.addEventListener('click', () => showGallery(0, openGallery));
    galleryItems.filter(link => !link.closest('[hidden]')).forEach(link => link.addEventListener('click', event => {
        if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
        event.preventDefault();
        showGallery(galleryItems.indexOf(link), link);
    }));
}

document.querySelector('#prev-photo').addEventListener('click', () => showPhoto(activePhoto - 1));
document.querySelector('#next-photo').addEventListener('click', () => showPhoto(activePhoto + 1));
document.querySelector('#close-photo').addEventListener('click', () => dialog.close());
dialog.addEventListener('close', () => opener?.focus({ preventScroll: true }));
dialog.addEventListener('keydown', (event) => {
    if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
        event.preventDefault();
        showPhoto(activePhoto + (event.key === 'ArrowLeft' ? -1 : 1));
    }
});

let swipeStart;
photo.addEventListener('pointerdown', event => {
    if (event.pointerType !== 'touch' || !event.isPrimary) return;
    swipeStart = { id: event.pointerId, x: event.clientX, y: event.clientY };
    photo.setPointerCapture(event.pointerId);
});
photo.addEventListener('pointerup', event => {
    if (swipeStart?.id !== event.pointerId) return;
    const dx = event.clientX - swipeStart.x;
    const dy = event.clientY - swipeStart.y;
    swipeStart = undefined;
    if (Math.abs(dx) >= 42 && Math.abs(dx) > Math.abs(dy) * 1.4) {
        showPhoto(activePhoto + (dx < 0 ? 1 : -1));
    }
});
photo.addEventListener('pointercancel', () => { swipeStart = undefined; });

if ('IntersectionObserver' in window) {
    const observer = new IntersectionObserver((entries) => {
        for (const entry of entries) {
            const element = entry.target;
            if (!entry.isIntersecting || (entry.intersectionRatio < 0.08 && !element.matches('.gallery-item'))) continue;
            element.classList.remove('reveal-pending');
            if (!element.contains(document.activeElement)) element.classList.add('is-revealed');
            observer.unobserve(element);
        }
    }, { rootMargin: '0px 0px -8% 0px', threshold: [0, 0.08] });

    document.querySelectorAll('[data-reveal]').forEach(element => {
        element.classList.add('reveal-pending');
        observer.observe(element);
    });

    const leafObserver = new IntersectionObserver(entries => {
        entries.forEach(entry => entry.target.classList.toggle('leaves-in-view', entry.isIntersecting));
    });
    document.querySelectorAll('[data-leaf-motion]').forEach(section => leafObserver.observe(section));
}
