(function () {
  'use strict';
  const widget = document.getElementById('pod-contact');
  if (!widget || !('open' in widget)) return;
  const trigger = widget.querySelector('summary');
  const close = widget.querySelector('.pod-contact__close');
  if (close) {
    close.hidden = false;
    close.addEventListener('click', () => {
      widget.open = false;
      trigger.focus();
    });
  }

  document.addEventListener('pointerdown', (event) => {
    if (widget.open && !widget.contains(event.target)) widget.open = false;
  });
  document.addEventListener('keydown', (event) => {
    if (widget.open && event.key === 'Escape') {
      const inside = widget.contains(document.activeElement);
      widget.open = false;
      if (inside) trigger.focus();
    }
  });
})();
