// app.js – navigation toggle and shared UI utilities

document.addEventListener('DOMContentLoaded', () => {
  const navToggle = document.getElementById('navToggle');
  const nav       = document.getElementById('nav');
  if (!navToggle || !nav) return;

  const navList = nav.querySelector('ul');

  function openMenu() {
    navList.classList.add('open');
    navToggle.textContent = '✕';
    navToggle.setAttribute('aria-expanded', 'true');
  }

  function closeMenu() {
    navList.classList.remove('open');
    navToggle.textContent = '☰';
    navToggle.setAttribute('aria-expanded', 'false');
  }

  function toggleMenu() {
    navList.classList.contains('open') ? closeMenu() : openMenu();
  }

  // Toggle on hamburger click
  navToggle.addEventListener('click', (e) => {
    e.stopPropagation();
    toggleMenu();
  });

  // Close when any nav link is clicked
  navList.querySelectorAll('a').forEach(link => {
    link.addEventListener('click', closeMenu);
  });

  // Close when clicking anywhere outside the nav
  document.addEventListener('click', (e) => {
    if (!nav.contains(e.target)) closeMenu();
  });
});
