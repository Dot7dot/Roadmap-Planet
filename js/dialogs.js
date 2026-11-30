// Keep keyboard navigation and focus restoration aligned with the visible dialog.
export function createDialogController(onChange) {
  const stack = [];
  const views = document.querySelectorAll('.app-view');
  const dialogs = document.querySelectorAll('.modal-backdrop');
  const focusable = 'button:not(:disabled), input:not(:disabled), a[href], select:not(:disabled), textarea:not(:disabled), [tabindex="0"]';

  function sync() {
    const current = stack[stack.length - 1]?.dialog;
    for (const view of views) view.inert = Boolean(current);
    for (const dialog of dialogs) dialog.inert = dialog !== current;
    onChange();
  }

  function focusInitial(dialog) {
    const initial = dialog.querySelector('[data-dialog-initial]');
    if (!initial) return;
    initial.focus({ preventScroll: true });
    if (!dialog.contains(document.activeElement)) {
      requestAnimationFrame(() => {
        if (stack[stack.length - 1]?.dialog === dialog && !dialog.contains(document.activeElement)) {
          initial.focus({ preventScroll: true });
        }
      });
    }
  }

  function open(dialog) {
    if (stack[stack.length - 1]?.dialog !== dialog) {
      stack.push({ dialog, trigger: document.activeElement });
      dialog.classList.add('active');
      sync();
    }
    focusInitial(dialog);
  }

  function close(dialog) {
    const entry = stack[stack.length - 1];
    if (entry?.dialog !== dialog) return;
    stack.pop();
    dialog.classList.remove('active');
    sync();
    const trigger = entry.trigger;
    if (trigger?.isConnected && trigger !== document.body && !trigger.closest('[hidden], [inert]')) {
      trigger.focus({ preventScroll: true });
    } else if (stack.length) {
      focusInitial(stack[stack.length - 1].dialog);
    } else {
      document.querySelector('.app-view:not([hidden]) h1')?.focus({ preventScroll: true });
    }
  }

  function closeAll() {
    for (const { dialog } of stack) dialog.classList.remove('active');
    stack.length = 0;
    sync();
  }

  document.addEventListener('keydown', event => {
    const dialog = stack[stack.length - 1]?.dialog;
    if (!dialog || event.isComposing || event.defaultPrevented) return;
    if (event.key === 'Escape') {
      event.preventDefault();
      dialog.querySelector('[data-dialog-dismiss]').click();
    } else if (event.key === 'Tab') {
      const controls = [...dialog.querySelectorAll(focusable)].filter(el => el.getClientRects().length && !el.closest('[inert]'));
      const first = controls[0], last = controls[controls.length - 1];
      const active = document.activeElement;
      if (!dialog.contains(active) || (event.shiftKey ? active === first : active === last)) {
        event.preventDefault();
        (event.shiftKey ? last : first)?.focus();
      }
    }
  });
  for (const dialog of dialogs) dialog.inert = true;
  return { open, close, closeAll };
}
