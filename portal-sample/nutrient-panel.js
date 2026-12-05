(() => {
  const categories = [
    { id: 'all', label: 'All Nutrients' },
    { id: 'vitamin', label: 'Vitamins' },
    { id: 'mineral', label: 'Minerals' },
    { id: 'macro', label: 'Macronutrients' },
  ];

  const categoryNames = { vitamin: 'Vitamin', mineral: 'Mineral', macro: 'Macronutrient' };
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

  function render(container, { client, project, food, locked, wordmarkSrc }) {
    const state = { category: 'all', query: '', portionIndex: defaultPortionIndex(food) };

    const portionOptions = food.portions
      .map((portion, index) => `<option value="${index}">${escapeHtml(portionText(portion))}</option>`)
      .join('');

    const categoryButtons = categories
      .map((category) => `<button type="button" class="panel-tab" data-category="${category.id}" aria-pressed="false">${category.label}</button>`)
      .join('');

    container.innerHTML = `
      <div class="panel">
        <div class="panel-header">
          <img class="panel-wordmark" src="${escapeHtml(wordmarkSrc)}" alt="Utah State University">
          <span class="panel-header-sub">Center for Human Nutrition Studies</span>
        </div>
        <div class="panel-demo-banner">DEMO: Not real CHNS laboratory results</div>
        <div class="panel-body">
          <h3 class="panel-title">${escapeHtml(project.productName)}</h3>
          <p class="panel-subtitle">${escapeHtml(client.name)} · Sample ${escapeHtml(project.sampleId)} · ${escapeHtml(project.testDate)}</p>

          <div class="panel-serving">
            <label for="serving-${project.id}">Serving size</label>
            <select id="serving-${project.id}" class="panel-select">${portionOptions}</select>
            <span class="panel-serving-note">Sizes from USDA FoodData Central</span>
          </div>

          <div class="panel-tabs" role="group" aria-label="Nutrient category">${categoryButtons}</div>

          <div class="panel-search-row">
            <label for="search-${project.id}" class="visually-hidden">Search nutrients</label>
            <input id="search-${project.id}" class="panel-search" type="search" placeholder="Search nutrients, e.g. iron" autocomplete="off">
            <button type="button" class="panel-reset">Reset</button>
          </div>

          <p class="panel-count" aria-live="polite"></p>
          <div class="panel-results"></div>

          <p class="panel-source">
            USDA reference: <a href="${escapeHtml(food.sourceUrl)}" target="_blank" rel="noopener">${escapeHtml(food.description)}</a>
            (FoodData Central, FDC ID ${escapeHtml(food.fdcId)}).
            Comparison only. A difference is not a quality rating.
          </p>

          <div class="panel-approval">
            <div><span class="panel-approval-label">Approval status</span> <span class="panel-status">Demo / Not verified</span></div>
            <div class="panel-signature">Signature placeholder</div>
          </div>
        </div>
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
      const categoryLabel = categories.find((category) => category.id === state.category).label;

      elements.tabs.forEach((tab) => {
        tab.setAttribute('aria-pressed', String(tab.dataset.category === state.category));
      });

      const inCategory = food.nutrients.filter((nutrient) => state.category === 'all' || nutrient.category === state.category);
      const matches = inCategory.filter((nutrient) => nutrient.name.toLowerCase().includes(query));

      elements.count.textContent = `Showing ${matches.length} of ${inCategory.length} in ${categoryLabel}, per ${portionText(portion)}`;

      if (matches.length === 0) {
        elements.results.innerHTML = '<div class="panel-empty"><strong>No nutrients match your search.</strong> Try another name or category.</div>';
        return;
      }

      const rows = matches.map((nutrient, index) => {
        const hidden = locked && index >= visibleRowsWhenLocked;
        const measured = project.results[nutrient.key];
        const measuredText = measured === undefined ? 'N/A' : formatAmount(measured * scale);
        const referenceText = formatAmount(nutrient.per100g * scale);
        const tag = state.category === 'all' ? `<span class="panel-tag">${categoryNames[nutrient.category]}</span>` : '';
        return `
          <tr class="${hidden ? 'is-hidden' : ''}" ${hidden ? 'aria-hidden="true"' : ''}>
            <td>${escapeHtml(nutrient.name)}${tag}</td>
            <td class="panel-number">${hidden ? '00.0' : measuredText}</td>
            <td class="panel-number panel-reference">${hidden ? '00.0' : referenceText}</td>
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
                <th scope="col" class="panel-number">CHNS result</th>
                <th scope="col" class="panel-number">USDA reference</th>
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

  window.NutrientPanel = { render };
})();
