document.addEventListener('DOMContentLoaded', () => {
  const body = document.body;
  const sidebar = document.querySelector('[data-sidebar]');
  const overlay = document.querySelector('[data-overlay]');
  const menuToggle = document.querySelector('[data-menu-toggle]');

  const closeSidebar = () => {
    body.classList.remove('sidebar-open');
    if (menuToggle) menuToggle.setAttribute('aria-expanded', 'false');
  };

  if (menuToggle && sidebar) {
    menuToggle.addEventListener('click', () => {
      const willOpen = !body.classList.contains('sidebar-open');
      body.classList.toggle('sidebar-open', willOpen);
      menuToggle.setAttribute('aria-expanded', String(willOpen));
    });
  }

  if (overlay) overlay.addEventListener('click', closeSidebar);

  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape') closeSidebar();
  });

  document.querySelectorAll('[data-password-toggle]').forEach((button) => {
    button.addEventListener('click', () => {
      const target = document.querySelector(button.getAttribute('data-password-toggle'));
      if (!target) return;
      const isPassword = target.getAttribute('type') === 'password';
      target.setAttribute('type', isPassword ? 'text' : 'password');
      button.setAttribute('aria-label', isPassword ? 'Hide password' : 'Show password');
      button.classList.toggle('is-active', isPassword);
    });
  });

  document.querySelectorAll('form[data-mock-form]').forEach((form) => {
    form.addEventListener('submit', (event) => {
      event.preventDefault();
      const button = form.querySelector('[type="submit"]');
      if (!button) return;
      const label = button.dataset.loadingLabel || 'Signing in…';
      const original = button.innerHTML;
      button.disabled = true;
      button.innerHTML = label;
      window.setTimeout(() => {
        button.disabled = false;
        button.innerHTML = original;
      }, 900);
    });
  });

  document.querySelectorAll('[data-tab-group]').forEach((group) => {
    const buttons = group.querySelectorAll('[data-tab]');
    buttons.forEach((button) => {
      button.addEventListener('click', () => {
        buttons.forEach((item) => item.classList.remove('is-active'));
        button.classList.add('is-active');
      });
    });
  });

  document.querySelectorAll('[data-filter-chip]').forEach((chip) => {
    chip.addEventListener('click', () => {
      const group = chip.closest('[data-filter-group]');
      if (!group) return;
      group.querySelectorAll('[data-filter-chip]').forEach((item) => item.classList.remove('is-active'));
      chip.classList.add('is-active');
    });
  });
});
