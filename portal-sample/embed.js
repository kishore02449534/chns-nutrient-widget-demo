(() => {
  const scriptTag = document.currentScript;
  if (!scriptTag) return;

  const baseUrl = scriptTag.src.replace(/embed\.js.*$/, '');
  const productId = scriptTag.dataset.product;
  const token = scriptTag.dataset.token;
  const markSrc = `${baseUrl}../assets/usu/u-state-logo.svg`;
  const wordmarkSrc = `${baseUrl}../assets/usu/utah-state-logo.svg`;

  function loadStylesheet(href) {
    if (document.querySelector(`link[href="${href}"]`)) return;
    const link = document.createElement('link');
    link.rel = 'stylesheet';
    link.href = href;
    document.head.appendChild(link);
  }

  function loadScript(src) {
    window.chnsEmbedScripts = window.chnsEmbedScripts || {};
    if (!window.chnsEmbedScripts[src]) {
      window.chnsEmbedScripts[src] = new Promise((resolve, reject) => {
        const script = document.createElement('script');
        script.src = src;
        script.onload = resolve;
        script.onerror = reject;
        document.head.appendChild(script);
      });
    }
    return window.chnsEmbedScripts[src];
  }

  async function loadDependencies() {
    loadStylesheet(`${baseUrl}panel.css`);
    loadStylesheet(`${baseUrl}embed.css`);
    for (const file of ['data/usda-reference.js', 'data/clients.js', 'access-store.js', 'nutrient-panel.js']) {
      await loadScript(baseUrl + file);
    }
  }

  function findProduct() {
    for (const client of window.CHNS_CLIENTS || []) {
      const project = client.projects.find((item) => item.id === productId);
      if (project) return { client, project };
    }
    return null;
  }

  function escapeHtml(value) {
    return String(value).replace(/[&<>"']/g, (character) => ({
      '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
    })[character]);
  }

  function isAllowed() {
    const access = window.ChnsAccessStore.load();
    return window.ChnsAccessStore.isValidToken(access, productId, token);
  }

  function createBadge(container, match) {
    const food = window.USDA_REFERENCE[match.project.usdaFoodId];
    const testMonth = match.project.testDate.replace(/\s*\(placeholder\)/, '');
    container.innerHTML = `
      <button type="button" class="chns-embed-badge" aria-haspopup="dialog">
        <span class="chns-embed-mark"><img src="${escapeHtml(markSrc)}" alt="Utah State University"></span>
        <span class="chns-embed-text">
          <span class="chns-embed-line1">Tested by CHNS in <span class="chns-embed-pill">${escapeHtml(testMonth)}</span></span>
          <span class="chns-embed-line2">${escapeHtml(window.NutrientPanel.measuredCount(match.project, food))} nutrients measured <span aria-hidden="true">→</span></span>
        </span>
      </button>`;
    return container.querySelector('button');
  }

  function shareLink() {
    const url = new URL(window.location.href);
    url.searchParams.set('chns-widget', productId);
    url.hash = '';
    return url.toString();
  }

  function openDialog(match, trigger) {
    const food = window.USDA_REFERENCE[match.project.usdaFoodId];
    const overlay = document.createElement('div');
    overlay.className = 'chns-embed-overlay';
    overlay.innerHTML = `
      <div class="chns-embed-dialog" role="dialog" aria-modal="true" aria-label="CHNS nutrient analysis for ${escapeHtml(match.project.productName)}">
        <button type="button" class="chns-embed-close" aria-label="Close nutrient analysis">✕</button>
        <div class="chns-embed-panel"></div>
      </div>`;
    document.body.appendChild(overlay);
    document.body.classList.add('chns-embed-scroll-lock');

    window.NutrientPanel.render(overlay.querySelector('.chns-embed-panel'), {
      client: match.client, project: match.project, food, locked: false, wordmarkSrc, shareUrl: shareLink(),
    });

    const dialog = overlay.querySelector('.chns-embed-dialog');
    const closeButton = overlay.querySelector('.chns-embed-close');

    function close() {
      overlay.remove();
      document.body.classList.remove('chns-embed-scroll-lock');
      document.removeEventListener('chns-embed-close-all', close);
      if (trigger.isConnected) trigger.focus();
    }

    function keepFocusInside(event) {
      if (event.key === 'Escape') {
        event.preventDefault();
        close();
        return;
      }
      if (event.key !== 'Tab') return;
      const focusable = [...dialog.querySelectorAll('button, input, select, a[href]')]
        .filter((element) => !element.disabled && element.offsetParent !== null);
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    }

    closeButton.addEventListener('click', close);
    overlay.addEventListener('keydown', keepFocusInside);
    overlay.addEventListener('mousedown', (event) => {
      if (event.target === overlay) close();
    });
    document.addEventListener('chns-embed-close-all', close);
    closeButton.focus();
  }

  function mount(container) {
    const match = findProduct();
    if (!match || !isAllowed()) {
      container.innerHTML = '';
      return;
    }
    if (container.querySelector('.chns-embed-badge')) return;
    const badge = createBadge(container, match);
    badge.addEventListener('click', () => openDialog(match, badge));
    if (new URLSearchParams(window.location.search).get('chns-widget') === productId) openDialog(match, badge);
  }

  async function start() {
    const container = document.createElement('div');
    container.className = 'chns-embed';
    scriptTag.insertAdjacentElement('beforebegin', container);

    try {
      await loadDependencies();
    } catch (error) {
      return;
    }

    mount(container);

    window.addEventListener('storage', () => {
      if (!isAllowed()) document.dispatchEvent(new Event('chns-embed-close-all'));
      mount(container);
    });
  }

  start();
})();
