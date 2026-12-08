(() => {
  const categories = [
    { id: 'all', label: 'All Nutrients' },
    { id: 'vitamin', label: 'Vitamins' },
    { id: 'mineral', label: 'Minerals' },
    { id: 'macro', label: 'Macronutrients' },
    { id: 'fat', label: 'Fatty Acids' },
    { id: 'phyto', label: 'Phytonutrients' },
  ];

  const categoryNames = { vitamin: 'Vitamin', mineral: 'Mineral', macro: 'Macronutrient', fat: 'Fatty acid', phyto: 'Phytonutrient' };
  const visibleRowsWhenLocked = 4;

  function escapeHtml(value) {
    return String(value).replace(/[&<>"']/g, (character) => ({
      '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
    })[character]);
  }

  function formatAmount(amount) {
    if (amount === 0) return '0';
    if (amount >= 100) return String(Math.round(amount));
    if (amount >= 10) return String(Number(amount.toFixed(1)));
    if (amount >= 1) return String(Number(amount.toFixed(2)));
    return String(Number(amount.toPrecision(2)));
  }

  function portionText(portion) {
    return portion.label === '100 g' ? '100 g' : `${portion.label} (${formatAmount(portion.grams)} g)`;
  }

  function defaultPortionIndex(food) {
    const index = food.portions.findIndex((portion) => portion.isDefault);
    return index === -1 ? 0 : index;
  }

  function buildRows(project, food) {
    const measuredRows = food.nutrients
      .filter((nutrient) => project.results[nutrient.key] !== undefined)
      .map((nutrient) => ({ ...nutrient, measured: project.results[nutrient.key], fixed: false }));
    const extraRows = (project.extraNutrients || [])
      .map((extra) => ({ ...extra, measured: extra.value }));
    return measuredRows.concat(extraRows);
  }

  function measuredCount(project, food) {
    if (project.measuredCountLabel) return project.measuredCountLabel;
    if (project.measuredGroups) {
      return String(Object.values(project.measuredGroups).reduce((total, count) => total + count, 0));
    }
    return String(buildRows(project, food).length);
  }

  const shareIcon = '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M15 5l5 5l-5 5"/><path d="M20 10H10a6 6 0 0 0 -6 6v3"/></svg>';

  function historyMarkup(project) {
    const history = project.history || [];
    const oldest = history[history.length - 1];
    const items = history.map((entry) => `
      <li>
        <span class="panel-timeline-date">${escapeHtml(entry.date)}</span>
        <span class="panel-timeline-text">${escapeHtml(entry.text)}</span>
      </li>`).join('');
    return `
      <div class="panel-history" hidden>
        <button type="button" class="panel-back"><span aria-hidden="true">‹</span> Back</button>
        <h3 class="panel-title">Testing History</h3>
        <p class="panel-history-intro">${escapeHtml(project.productName)} has been tested ${history.length} times since ${escapeHtml(oldest ? oldest.date : '')}.</p>
        <ol class="panel-timeline">${items}</ol>
      </div>`;
  }

  function testedMarkup(project) {
    if (!project.testedOn) return '';
    const hasTimeline = (project.history || []).length > 1;
    const text = `Last tested ${escapeHtml(project.testedOn)}`;
    return `<div class="panel-tested">${hasTimeline ? `<button type="button" class="panel-history-link">${text}</button>` : `<span>${text}</span>`}</div>`;
  }

  function render(container, { client, project, food, locked, wordmarkSrc, shareUrl }) {
    const state = { category: 'all', query: '', portionIndex: defaultPortionIndex(food) };
    const allRows = buildRows(project, food);
    const shownCategories = categories.filter((category) => category.id === 'all' || allRows.some((row) => row.category === category.id));
    const hasFixedRows = allRows.some((row) => row.fixed);
    const banner = project.isRealResult
      ? ''
      : '<div class="panel-demo-banner">DEMO: Not real CHNS laboratory results</div>';
    const subtitle = project.isRealResult
      ? `${escapeHtml(client.name)} · ${escapeHtml(project.sampleLabel)} · Tested ${escapeHtml(project.testedOn)}`
      : `${escapeHtml(client.name)} · Sample ${escapeHtml(project.sampleId)} · ${escapeHtml(project.testDate)}`;
    const statusText = project.isRealResult ? 'Preview, not yet published' : 'Demo / Not verified';

    const portionOptions = food.portions
      .map((portion, index) => `<option value="${index}">${escapeHtml(portionText(portion))}</option>`)
      .join('');

    const categoryButtons = shownCategories
      .map((category) => `<button type="button" class="panel-tab" data-category="${category.id}" aria-pressed="false">${category.label}</button>`)
      .join('');

    container.innerHTML = `
      <div class="panel">
        <div class="panel-header">
          ${shareUrl ? `<button type="button" class="panel-share" aria-label="Share these results">${shareIcon}</button><span class="panel-share-status" aria-live="polite"></span>` : ''}
          <img class="panel-wordmark" src="${escapeHtml(wordmarkSrc)}" alt="Utah State University">
          <span class="panel-header-sub">Center for Human Nutrition Studies</span>
        </div>
        ${banner}
        <div class="panel-body">
          <h3 class="panel-title">${escapeHtml(project.productName)}</h3>
          <p class="panel-subtitle">${subtitle}</p>
          <p class="panel-measured"><strong>${escapeHtml(measuredCount(project, food))} nutrients measured</strong> · ${allRows.length} highlighted here</p>

          <div class="panel-serving">
            <label for="serving-${project.id}">Serving size</label>
            <select id="serving-${project.id}" class="panel-select">${portionOptions}</select>
            <span class="panel-serving-note">Sizes from USDA FoodData Central</span>
          </div>

          <div class="panel-tabs" role="group" aria-label="Nutrient category">${categoryButtons}</div>

          <div class="panel-search-row">
            <label for="search-${project.id}" class="visually-hidden">Search nutrients</label>
            <input id="search-${project.id}" class="panel-search" type="search" placeholder="Search nutrients, e.g. protein" autocomplete="off">
            <button type="button" class="panel-reset">Reset</button>
          </div>

          <p class="panel-count" aria-live="polite"></p>
          <div class="panel-results"></div>
          ${testedMarkup(project)}

          <p class="panel-source">
            Values are measured by CHNS. Serving sizes come from
            <a href="${escapeHtml(food.sourceUrl)}" target="_blank" rel="noopener">USDA FoodData Central</a>.
            ${hasFixedRows ? 'Fatty acid values are shares of total fat, so they stay the same for every serving size.' : ''}
          </p>

          <div class="panel-approval">
            <div><span class="panel-approval-label">Approval status</span> <span class="panel-status">${statusText}</span></div>
            <div class="panel-signature">Signature placeholder</div>
          </div>
        </div>
        ${historyMarkup(project)}
      </div>`;

    const elements = {
      servingSelect: container.querySelector('.panel-select'),
      tabs: [...container.querySelectorAll('.panel-tab')],
      searchInput: container.querySelector('.panel-search'),
      resetButton: container.querySelector('.panel-reset'),
      count: container.querySelector('.panel-count'),
      results: container.querySelector('.panel-results'),
    };

    elements.servingSelect.value = String(state.portionIndex);

    const mainBody = container.querySelector('.panel-body');
    const historyView = container.querySelector('.panel-history');
    const historyLink = container.querySelector('.panel-history-link');
    const backButton = container.querySelector('.panel-back');

    if (historyLink) {
      historyLink.addEventListener('click', () => {
        mainBody.hidden = true;
        historyView.hidden = false;
        backButton.focus();
      });
      backButton.addEventListener('click', () => {
        historyView.hidden = true;
        mainBody.hidden = false;
        historyLink.focus();
      });
    }

    const shareButton = container.querySelector('.panel-share');
    if (shareButton) {
      const shareStatus = container.querySelector('.panel-share-status');
      shareButton.addEventListener('click', async () => {
        const shareData = { title: `${project.productName} nutrient results`, url: shareUrl };
        if (navigator.share) {
          navigator.share(shareData).catch(() => {});
          return;
        }
        try {
          await navigator.clipboard.writeText(shareUrl);
          shareStatus.textContent = 'Link copied';
        } catch (error) {
          shareStatus.textContent = 'Could not copy link';
        }
        setTimeout(() => { shareStatus.textContent = ''; }, 2500);
      });
    }

    elements.servingSelect.addEventListener('change', () => {
      state.portionIndex = Number(elements.servingSelect.value);
      renderResults();
    });
    elements.searchInput.addEventListener('input', () => {
      state.query = elements.searchInput.value;
      renderResults();
    });
    elements.resetButton.addEventListener('click', () => {
      state.category = 'all';
      state.query = '';
      state.portionIndex = defaultPortionIndex(food);
      elements.searchInput.value = '';
      elements.servingSelect.value = String(state.portionIndex);
      renderResults();
    });
    elements.tabs.forEach((tab) => {
      tab.addEventListener('click', () => {
        state.category = tab.dataset.category;
        renderResults();
      });
    });

    function renderResults() {
      const portion = food.portions[state.portionIndex];
      const scale = portion.grams / 100;
      const query = state.query.trim().toLowerCase();
      const categoryLabel = shownCategories.find((category) => category.id === state.category).label;

      elements.tabs.forEach((tab) => {
        tab.setAttribute('aria-pressed', String(tab.dataset.category === state.category));
      });

      const inCategory = allRows.filter((nutrient) => state.category === 'all' || nutrient.category === state.category);
      const matches = inCategory.filter((nutrient) => nutrient.name.toLowerCase().includes(query));

      elements.count.textContent = `Showing ${matches.length} of ${inCategory.length} in ${categoryLabel}, per ${portionText(portion)}`;

      if (matches.length === 0) {
        elements.results.innerHTML = '<div class="panel-empty"><strong>No nutrients match your search.</strong> Try another name or category.</div>';
        return;
      }

      const rows = matches.map((nutrient, index) => {
        const hidden = locked && index >= visibleRowsWhenLocked;
        const rowScale = nutrient.fixed ? 1 : scale;
        const measuredText = formatAmount(nutrient.measured * rowScale);
        const tag = state.category === 'all' ? `<span class="panel-tag">${categoryNames[nutrient.category]}</span>` : '';
        return `
          <tr class="${hidden ? 'is-hidden' : ''}" ${hidden ? 'aria-hidden="true"' : ''}>
            <td>${escapeHtml(nutrient.name)}${tag}</td>
            <td class="panel-number">${hidden ? '00.0' : measuredText}</td>
            <td class="panel-unit">${escapeHtml(nutrient.unit)}</td>
          </tr>`;
      }).join('');

      const lockedOverlay = locked && matches.length > visibleRowsWhenLocked
        ? `<div class="panel-locked">
             <strong>Preview only</strong>
             <span>Full results appear once CHNS enables this product.</span>
           </div>`
        : '';

      elements.results.innerHTML = `
        <div class="panel-table-wrap">
          <table class="panel-table">
            <caption class="visually-hidden">Nutrients per ${escapeHtml(portionText(portion))}</caption>
            <thead>
              <tr>
                <th scope="col">Nutrient</th>
                <th scope="col" class="panel-number">Amount</th>
                <th scope="col" class="panel-unit">Unit</th>
              </tr>
            </thead>
            <tbody>${rows}</tbody>
          </table>
          ${lockedOverlay}
        </div>`;
    }

    renderResults();
  }

  function countRows(project, food) {
    return buildRows(project, food).length;
  }

  window.NutrientPanel = { render, countRows, measuredCount };
})();
