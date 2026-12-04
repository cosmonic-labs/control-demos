// Embedded at build time. No requests, storage, or runtime dependencies.
(() => {
  const status = document.getElementById('copy-status');

  function copyFallback(text) {
    const field = document.createElement('textarea');
    field.value = text;
    field.style.cssText = 'position:fixed;left:-9999px;top:0';
    field.setAttribute('aria-label', 'Command to copy');
    document.body.appendChild(field);
    field.select();
    try {
      return document.execCommand('copy');
    } finally {
      field.remove();
    }
  }

  document.querySelectorAll('[data-copy]').forEach((button) => {
    button.hidden = false;
    button.addEventListener('click', async () => {
      const code = document.getElementById(button.dataset.copy);
      const text = code.textContent;
      const label = button.getAttribute('aria-label');
      status.textContent = '';
      let copied = false;
      try {
        if (window.isSecureContext && navigator.clipboard) {
          await navigator.clipboard.writeText(text);
          copied = true;
        }
      } catch {
        // Clipboard permissions may be denied even on a secure origin.
      }
      if (!copied) {
        try {
          copied = copyFallback(text);
        } catch {
          copied = false;
        }
      }
      if (copied) {
        button.focus({ preventScroll: true });
        status.textContent = label.replace(/^Copy /, '') + ' copied.';
      } else {
        // Focus before selecting: focusing afterwards can collapse the range.
        code.closest('pre').focus({ preventScroll: true });
        const selection = window.getSelection();
        const range = document.createRange();
        range.selectNodeContents(code);
        selection.removeAllRanges();
        selection.addRange(range);
        status.textContent = 'Copy unavailable. Command selected; press Control+C or Command+C to copy.';
      }
      button.textContent = copied ? 'Copied ✓' : 'Select & copy';
      window.clearTimeout(button.copyTimer);
      button.copyTimer = window.setTimeout(() => { button.textContent = 'Copy ⧉'; }, 2500);
    });
  });
})();
