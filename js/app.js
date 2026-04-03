/* ============================================================
   Expense & Budget Visualizer — app.js
   Single-file MVC: CONSTANTS → Store → Validator →
                    ChartRenderer → DOMRenderer → Controller
   ============================================================ */

'use strict';

/* ── CONSTANTS ─────────────────────────────────────────────── */
const CONSTANTS = {
  STORAGE_KEY: 'expense_budget_visualizer_v1',

  DEFAULT_CATEGORIES: ['Food', 'Transport', 'Entertainment', 'Health', 'Other'],

  // Color palette assigned to categories in order
  COLOR_PALETTE: [
    '#4f46e5', // indigo
    '#0ea5e9', // sky
    '#10b981', // emerald
    '#f59e0b', // amber
    '#ef4444', // red
    '#8b5cf6', // violet
    '#ec4899', // pink
    '#14b8a6', // teal
    '#f97316', // orange
    '#6366f1', // indigo-light
  ],

  SORT_OPTIONS: {
    DATE_DESC:    'date-desc',
    DATE_ASC:     'date-asc',
    AMOUNT_ASC:   'amount-asc',
    AMOUNT_DESC:  'amount-desc',
    CATEGORY_AZ:  'category-az',
  },

  DEFAULT_SORT: 'date-desc',

  // Supported currencies: { code, symbol, locale, decimals }
  CURRENCIES: [
    { code: 'IDR', symbol: 'Rp',  locale: 'id-ID', decimals: 0 },
    { code: 'USD', symbol: '$',   locale: 'en-US', decimals: 2 },
    { code: 'EUR', symbol: '€',   locale: 'de-DE', decimals: 2 },
    { code: 'GBP', symbol: '£',   locale: 'en-GB', decimals: 2 },
    { code: 'JPY', symbol: '¥',   locale: 'ja-JP', decimals: 0 },
    { code: 'SGD', symbol: 'S$',  locale: 'en-SG', decimals: 2 },
    { code: 'MYR', symbol: 'RM',  locale: 'ms-MY', decimals: 2 },
    { code: 'AUD', symbol: 'A$',  locale: 'en-AU', decimals: 2 },
  ],

  DEFAULT_CURRENCY: 'IDR',
};

/* ── STORE ──────────────────────────────────────────────────── */
const Store = (() => {
  // In-memory application state
  const state = {
    transactions:  [],
    categories:    [],
    budgets:       [],
    theme:         'light',
    currency:      CONSTANTS.DEFAULT_CURRENCY,
    filter:        { category: null },
    sort:          CONSTANTS.DEFAULT_SORT,
    currentMonth:  { year: new Date().getFullYear(), month: new Date().getMonth() + 1 },
  };

  // Set when localStorage parse fails
  let storageError = false;

  /** Seed default categories from CONSTANTS */
  function _seedDefaultCategories() {
    state.categories = CONSTANTS.DEFAULT_CATEGORIES.map((name, i) => ({
      name,
      color: CONSTANTS.COLOR_PALETTE[i % CONSTANTS.COLOR_PALETTE.length],
    }));
  }

  /** Read state from localStorage */
  function load() {
    storageError = false;
    try {
      const raw = localStorage.getItem(CONSTANTS.STORAGE_KEY);
      if (raw === null) {
        // First launch — seed defaults
        _seedDefaultCategories();
        return;
      }
      const parsed = JSON.parse(raw);
      state.transactions = Array.isArray(parsed.transactions) ? parsed.transactions : [];
      state.categories   = Array.isArray(parsed.categories)   ? parsed.categories   : [];
      state.budgets      = Array.isArray(parsed.budgets)      ? parsed.budgets      : [];
      state.theme        = (parsed.theme === 'dark' || parsed.theme === 'light') ? parsed.theme : 'light';
      state.currency     = CONSTANTS.CURRENCIES.some(c => c.code === parsed.currency)
        ? parsed.currency : CONSTANTS.DEFAULT_CURRENCY;

      // If categories are empty after loading, seed defaults
      if (state.categories.length === 0) {
        _seedDefaultCategories();
      }
    } catch (_e) {
      // Parse error — empty-but-valid state, do NOT overwrite storage yet
      storageError = true;
      state.transactions = [];
      state.categories   = [];
      state.budgets      = [];
      state.theme        = 'light';
      _seedDefaultCategories();
    }
  }

  /** Persist transactions, categories, budgets, theme to localStorage */
  function save() {
    try {
      const payload = {
        transactions: state.transactions,
        categories:   state.categories,
        budgets:      state.budgets,
        theme:        state.theme,
        currency:     state.currency,
      };
      localStorage.setItem(CONSTANTS.STORAGE_KEY, JSON.stringify(payload));
    } catch (_e) {
      // localStorage unavailable — silently continue with in-memory state
      storageError = true;
    }
  }

  /** Generate a unique id */
  function _genId() {
    if (typeof crypto !== 'undefined' && crypto.randomUUID) {
      return crypto.randomUUID();
    }
    return Date.now().toString(36) + Math.random().toString(36).slice(2);
  }

  /** Add a transaction (fields already validated) */
  function addTransaction(fields) {
    const amount = parseFloat(fields.amount);
    const tx = {
      id:          _genId(),
      description: String(fields.description).trim(),
      amount:      fields.type === 'expense' ? -Math.abs(amount) : Math.abs(amount),
      category:    fields.category,
      date:        fields.date,
      type:        fields.type || (amount < 0 ? 'expense' : 'income'),
    };
    state.transactions.push(tx);
    save();
    return tx;
  }

  /** Remove a transaction by id */
  function deleteTransaction(id) {
    state.transactions = state.transactions.filter(tx => tx.id !== id);
    save();
  }

  /** Add a new category (name already validated) */
  function addCategory(name) {
    const trimmed = name.trim();
    const usedColors = state.categories.map(c => c.color);
    const nextColor = CONSTANTS.COLOR_PALETTE.find(c => !usedColors.includes(c))
      || CONSTANTS.COLOR_PALETTE[state.categories.length % CONSTANTS.COLOR_PALETTE.length];
    state.categories.push({ name: trimmed, color: nextColor });
    save();
  }

  /**
   * Delete a category by name.
   * Returns { ok: true } or { ok: false, reason: string }
   */
  function deleteCategory(name) {
    const linked = state.transactions.some(
      tx => tx.category.toLowerCase() === name.toLowerCase()
    );
    if (linked) {
      return { ok: false, reason: `Cannot delete "${name}" — it has linked transactions.` };
    }
    state.categories = state.categories.filter(
      c => c.name.toLowerCase() !== name.toLowerCase()
    );
    // Also remove any budget for this category
    state.budgets = state.budgets.filter(
      b => b.categoryName.toLowerCase() !== name.toLowerCase()
    );
    save();
    return { ok: true };
  }

  /** Upsert a budget entry */
  function setBudget(categoryName, limitAmount) {
    const limit = parseFloat(limitAmount);
    const idx = state.budgets.findIndex(
      b => b.categoryName.toLowerCase() === categoryName.toLowerCase()
    );
    if (idx >= 0) {
      state.budgets[idx].limitAmount = limit;
    } else {
      state.budgets.push({ categoryName, limitAmount: limit });
    }
    save();
  }

  /** Update theme and persist */
  function setTheme(theme) {
    state.theme = theme;
    save();
  }

  /** Update currency and persist */
  function setCurrency(code) {
    if (CONSTANTS.CURRENCIES.some(c => c.code === code)) {
      state.currency = code;
      save();
    }
  }

  /** Update category filter (in-memory only) */
  function setFilter(category) {
    state.filter.category = category || null;
  }

  /** Update sort option (in-memory only) */
  function setSort(option) {
    state.sort = option;
  }

  /** Update monthly summary cursor (in-memory only) */
  function setCurrentMonth(year, month) {
    state.currentMonth = { year, month };
  }

  return {
    state,
    get storageError() { return storageError; },
    load,
    save,
    addTransaction,
    deleteTransaction,
    addCategory,
    deleteCategory,
    setBudget,
    setTheme,
    setCurrency,
    setFilter,
    setSort,
    setCurrentMonth,
  };
})();


/* ── VALIDATOR ──────────────────────────────────────────────── */
const Validator = (() => {

  /**
   * Validate transaction form fields.
   * @param {object} fields - { description, amount, category, date, type }
   * @returns {{ valid: boolean, errors: Record<string, string> }}
   */
  function validateTransaction(fields) {
    const errors = {};

    // Description
    if (!fields.description || String(fields.description).trim() === '') {
      errors.description = 'Description is required.';
    }

    // Amount
    if (fields.amount === '' || fields.amount === null || fields.amount === undefined) {
      errors.amount = 'Amount is required.';
    } else {
      const num = parseFloat(fields.amount);
      if (isNaN(num)) {
        errors.amount = 'Amount must be a number.';
      } else if (num === 0) {
        errors.amount = 'Amount cannot be zero.';
      }
    }

    // Category
    if (!fields.category || String(fields.category).trim() === '') {
      errors.category = 'Please select a category.';
    }

    // Date
    if (!fields.date || String(fields.date).trim() === '') {
      errors.date = 'Date is required.';
    }

    return { valid: Object.keys(errors).length === 0, errors };
  }

  /**
   * Validate a new category name.
   * @param {string} name
   * @param {Array<{name: string}>} existing
   * @returns {{ valid: boolean, error: string|null }}
   */
  function validateCategory(name, existing) {
    if (!name || String(name).trim() === '') {
      return { valid: false, error: 'Category name cannot be empty.' };
    }
    const lower = String(name).trim().toLowerCase();
    const duplicate = existing.some(c => c.name.toLowerCase() === lower);
    if (duplicate) {
      return { valid: false, error: `Category "${name.trim()}" already exists.` };
    }
    return { valid: true, error: null };
  }

  /**
   * Validate a budget amount.
   * @param {string|number} amount
   * @returns {{ valid: boolean, error: string|null }}
   */
  function validateBudget(amount) {
    if (amount === '' || amount === null || amount === undefined) {
      return { valid: false, error: 'Budget amount is required.' };
    }
    const num = parseFloat(amount);
    if (isNaN(num)) {
      return { valid: false, error: 'Budget amount must be a number.' };
    }
    if (num <= 0) {
      return { valid: false, error: 'Budget amount must be greater than zero.' };
    }
    return { valid: true, error: null };
  }

  return { validateTransaction, validateCategory, validateBudget };
})();


/* ── CHART RENDERER ─────────────────────────────────────────── */
const ChartRenderer = (() => {

  /**
   * Draw a donut chart on the given canvas.
   * @param {HTMLCanvasElement} canvas
   * @param {Array<{label: string, amount: number, color: string, overBudget: boolean}>} segments
   */
  function draw(canvas, segments) {
    const ctx = canvas.getContext('2d');
    const dpr = window.devicePixelRatio || 1;
    const size = Math.min(canvas.offsetWidth || 300, 300);

    // Scale canvas for retina
    canvas.width  = size * dpr;
    canvas.height = size * dpr;
    canvas.style.width  = size + 'px';
    canvas.style.height = size + 'px';
    ctx.scale(dpr, dpr);

    ctx.clearRect(0, 0, size, size);

    const cx = size / 2;
    const cy = size / 2;
    const outerR = size * 0.42;
    const innerR = size * 0.24; // donut hole

    const total = segments.reduce((s, seg) => s + Math.abs(seg.amount), 0);
    if (total === 0) {
      drawEmpty(canvas);
      return;
    }

    let startAngle = -Math.PI / 2; // start at top

    segments.forEach(seg => {
      const slice = (Math.abs(seg.amount) / total) * 2 * Math.PI;
      const endAngle = startAngle + slice;

      // Draw segment
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.arc(cx, cy, outerR, startAngle, endAngle);
      ctx.closePath();
      ctx.fillStyle = seg.color;
      ctx.fill();

      // Over-budget: draw warning hatch overlay
      if (seg.overBudget) {
        ctx.save();
        ctx.beginPath();
        ctx.moveTo(cx, cy);
        ctx.arc(cx, cy, outerR, startAngle, endAngle);
        ctx.closePath();
        ctx.clip();

        // Diagonal hatch lines
        ctx.strokeStyle = 'rgba(255,255,255,0.45)';
        ctx.lineWidth = 2;
        for (let i = -size; i < size * 2; i += 10) {
          ctx.beginPath();
          ctx.moveTo(i, 0);
          ctx.lineTo(i + size, size);
          ctx.stroke();
        }
        ctx.restore();
      }

      // Segment border
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.arc(cx, cy, outerR, startAngle, endAngle);
      ctx.closePath();
      ctx.strokeStyle = 'rgba(255,255,255,0.6)';
      ctx.lineWidth = 2;
      ctx.stroke();

      startAngle = endAngle;
    });

    // Donut hole
    ctx.beginPath();
    ctx.arc(cx, cy, innerR, 0, 2 * Math.PI);
    ctx.fillStyle = getComputedStyle(document.documentElement)
      .getPropertyValue('--color-surface').trim() || '#ffffff';
    ctx.fill();

    // Center label
    ctx.fillStyle = getComputedStyle(document.documentElement)
      .getPropertyValue('--color-text').trim() || '#1a1d23';
    ctx.font = `bold ${Math.round(size * 0.07)}px system-ui, sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('Expenses', cx, cy - size * 0.04);
    ctx.font = `${Math.round(size * 0.06)}px system-ui, sans-serif`;
    ctx.fillStyle = getComputedStyle(document.documentElement)
      .getPropertyValue('--color-text-muted').trim() || '#6b7280';
    ctx.fillText(_formatCurrency(total), cx, cy + size * 0.06);
  }

  /**
   * Clear canvas and show a placeholder message.
   * @param {HTMLCanvasElement} canvas
   */
  function drawEmpty(canvas) {
    const ctx = canvas.getContext('2d');
    const dpr = window.devicePixelRatio || 1;
    const size = Math.min(canvas.offsetWidth || 300, 300);

    canvas.width  = size * dpr;
    canvas.height = size * dpr;
    canvas.style.width  = size + 'px';
    canvas.style.height = size + 'px';
    ctx.scale(dpr, dpr);

    ctx.clearRect(0, 0, size, size);

    // Placeholder circle
    ctx.beginPath();
    ctx.arc(size / 2, size / 2, size * 0.38, 0, 2 * Math.PI);
    ctx.strokeStyle = getComputedStyle(document.documentElement)
      .getPropertyValue('--color-border').trim() || '#dde1e7';
    ctx.lineWidth = 2;
    ctx.setLineDash([6, 4]);
    ctx.stroke();
    ctx.setLineDash([]);

    ctx.fillStyle = getComputedStyle(document.documentElement)
      .getPropertyValue('--color-text-muted').trim() || '#6b7280';
    ctx.font = `${Math.round(size * 0.065)}px system-ui, sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('No expense data', size / 2, size / 2 - size * 0.04);
    ctx.font = `${Math.round(size * 0.055)}px system-ui, sans-serif`;
    ctx.fillText('to display', size / 2, size / 2 + size * 0.06);
  }

  function _formatCurrency(n) {
    const cur = CONSTANTS.CURRENCIES.find(c => c.code === Store.state.currency)
      || CONSTANTS.CURRENCIES[0];
    return cur.symbol + Math.abs(n).toLocaleString(cur.locale, { minimumFractionDigits: cur.decimals, maximumFractionDigits: cur.decimals });
  }

  return { draw, drawEmpty };
})();


/* ── DOM RENDERER ───────────────────────────────────────────── */
const DOMRenderer = (() => {

  // Shared over-budget set, populated by renderBudgetIndicators()
  let _overBudgetCategories = new Set();

  /* ── Helpers ── */
  function _formatCurrency(n) {
    const cur = CONSTANTS.CURRENCIES.find(c => c.code === Store.state.currency)
      || CONSTANTS.CURRENCIES[0];
    const abs = Math.abs(n).toLocaleString(cur.locale, { minimumFractionDigits: cur.decimals, maximumFractionDigits: cur.decimals });
    return (n < 0 ? '-' : '') + cur.symbol + abs;
  }

  function _formatDate(iso) {
    if (!iso) return '';
    const [y, m, d] = iso.split('-');
    return `${d}/${m}/${y}`;
  }

  function _getCategoryColor(name) {
    const cat = Store.state.categories.find(
      c => c.name.toLowerCase() === name.toLowerCase()
    );
    return cat ? cat.color : '#6b7280';
  }

  function _applyFilterAndSort(transactions) {
    let list = [...transactions];

    // Filter
    const filterCat = Store.state.filter.category;
    if (filterCat) {
      list = list.filter(tx => tx.category.toLowerCase() === filterCat.toLowerCase());
    }

    // Sort
    const sort = Store.state.sort;
    list.sort((a, b) => {
      switch (sort) {
        case CONSTANTS.SORT_OPTIONS.DATE_ASC:
          return a.date.localeCompare(b.date);
        case CONSTANTS.SORT_OPTIONS.DATE_DESC:
          return b.date.localeCompare(a.date);
        case CONSTANTS.SORT_OPTIONS.AMOUNT_ASC:
          return a.amount - b.amount;
        case CONSTANTS.SORT_OPTIONS.AMOUNT_DESC:
          return b.amount - a.amount;
        case CONSTANTS.SORT_OPTIONS.CATEGORY_AZ:
          return a.category.localeCompare(b.category);
        default:
          return b.date.localeCompare(a.date);
      }
    });

    return list;
  }

  /* ── renderBalance ── */
  function renderBalance() {
    const el = document.getElementById('balance-display');
    if (!el) return;
    const total = Store.state.transactions.reduce((sum, tx) => sum + tx.amount, 0);
    el.textContent = _formatCurrency(total);
    el.classList.toggle('negative', total < 0);
  }

  /* ── renderTransactionList ── */
  function renderTransactionList() {
    const list = document.getElementById('transaction-list');
    if (!list) return;

    const filtered = _applyFilterAndSort(Store.state.transactions);

    if (filtered.length === 0) {
      list.innerHTML = '<li class="empty-state" id="tx-empty-msg">No transactions yet. Add one above!</li>';
      return;
    }

    list.innerHTML = filtered.map(tx => {
      const isExpense = tx.amount < 0;
      const overBudget = isExpense && _overBudgetCategories.has(tx.category.toLowerCase());
      const color = _getCategoryColor(tx.category);
      const amountClass = isExpense ? 'expense' : 'income';
      const sign = isExpense ? '' : '+';

      return `
        <li class="transaction-item${overBudget ? ' over-budget' : ''}" data-id="${tx.id}">
          <span class="tx-warning-icon" title="Over budget">⚠️</span>
          <div class="tx-info">
            <div class="tx-description">${_escHtml(tx.description)}</div>
            <div class="tx-meta">
              <span class="category-badge" style="background-color:${color}">${_escHtml(tx.category)}</span>
              <span class="tx-date">${_formatDate(tx.date)}</span>
            </div>
          </div>
          <span class="tx-amount ${amountClass}">${sign}${_formatCurrency(tx.amount)}</span>
          <button class="tx-delete-btn" data-delete-id="${tx.id}" aria-label="Delete transaction: ${_escHtml(tx.description)}" title="Delete">🗑</button>
        </li>
      `.trim();
    }).join('');
  }

  /* ── renderCategoryOptions ── */
  function renderCategoryOptions() {
    const selects = [
      document.getElementById('tx-category'),
      document.getElementById('filter-category'),
      document.getElementById('budget-category'),
    ];

    selects.forEach(sel => {
      if (!sel) return;
      const isFilter = sel.id === 'filter-category';
      const currentVal = sel.value;

      // Build options
      const placeholder = isFilter ? '<option value="">All Categories</option>' : '<option value="">— Select —</option>';
      const opts = Store.state.categories.map(cat =>
        `<option value="${_escHtml(cat.name)}">${_escHtml(cat.name)}</option>`
      ).join('');

      sel.innerHTML = placeholder + opts;

      // Restore selection if still valid
      if (currentVal && [...sel.options].some(o => o.value === currentVal)) {
        sel.value = currentVal;
      }
    });

    // Also re-render the category management list
    renderCategoryList();
  }

  /* ── renderCategoryList ── */
  function renderCategoryList() {
    const list = document.getElementById('category-list');
    if (!list) return;

    if (Store.state.categories.length === 0) {
      list.innerHTML = '<li class="empty-state">No categories defined.</li>';
      return;
    }

    list.innerHTML = Store.state.categories.map(cat => {
      const hasTransactions = Store.state.transactions.some(
        tx => tx.category.toLowerCase() === cat.name.toLowerCase()
      );
      return `
        <li class="category-item">
          <span class="category-color-dot" style="background-color:${cat.color}"></span>
          <span class="category-item-name">${_escHtml(cat.name)}</span>
          <button
            class="btn btn-danger"
            data-delete-category="${_escHtml(cat.name)}"
            aria-label="Delete category ${_escHtml(cat.name)}"
            ${hasTransactions ? 'title="Has linked transactions"' : ''}
          >Delete</button>
        </li>
      `.trim();
    }).join('');
  }

  /* ── renderValidationErrors ── */
  function renderValidationErrors(errors) {
    // Clear first
    clearValidationErrors();

    Object.entries(errors).forEach(([field, message]) => {
      const errorEl = document.getElementById(`error-${field}`);
      const inputEl = document.getElementById(`tx-${field}`) ||
                      document.getElementById(`budget-${field}`) ||
                      document.getElementById(`new-category-${field}`);

      if (errorEl) {
        errorEl.textContent = message;
      }
      if (inputEl) {
        inputEl.classList.add('invalid');
      }
    });
  }

  /* ── clearValidationErrors ── */
  function clearValidationErrors() {
    document.querySelectorAll('.field-error').forEach(el => {
      el.textContent = '';
    });
    document.querySelectorAll('.invalid').forEach(el => {
      el.classList.remove('invalid');
    });
  }

  /* ── renderChart ── */
  function renderChart() {
    const canvas = document.getElementById('spending-chart');
    const emptyMsg = document.getElementById('chart-empty-msg');
    const legendEl = document.getElementById('chart-legend');
    if (!canvas) return;

    // Aggregate expenses by category
    const expenseMap = {};
    Store.state.transactions.forEach(tx => {
      if (tx.amount < 0) {
        const key = tx.category.toLowerCase();
        expenseMap[key] = (expenseMap[key] || 0) + Math.abs(tx.amount);
      }
    });

    const segments = Object.entries(expenseMap).map(([key, amount]) => {
      const cat = Store.state.categories.find(c => c.name.toLowerCase() === key);
      return {
        label:     cat ? cat.name : key,
        amount,
        color:     cat ? cat.color : '#6b7280',
        overBudget: _overBudgetCategories.has(key),
      };
    });

    if (segments.length === 0) {
      canvas.classList.add('hidden');
      if (emptyMsg) emptyMsg.classList.remove('hidden');
      if (legendEl) legendEl.innerHTML = '';
      return;
    }

    canvas.classList.remove('hidden');
    if (emptyMsg) emptyMsg.classList.add('hidden');

    ChartRenderer.draw(canvas, segments);

    // Render legend
    if (legendEl) {
      legendEl.innerHTML = segments.map(seg => `
        <div class="legend-item${seg.overBudget ? ' over-budget' : ''}">
          <span class="legend-swatch" style="background-color:${seg.color}"></span>
          <span class="legend-label">${_escHtml(seg.label)}: ${_formatCurrency(seg.amount)}${seg.overBudget ? ' ⚠️' : ''}</span>
        </div>
      `.trim()).join('');
    }
  }

  /* ── renderMonthlySummary ── */
  function renderMonthlySummary() {
    const { year, month } = Store.state.currentMonth;
    const labelEl = document.getElementById('current-month-label');
    const contentEl = document.getElementById('monthly-summary-content');
    if (!contentEl) return;

    // Update month label
    if (labelEl) {
      const d = new Date(year, month - 1, 1);
      labelEl.textContent = d.toLocaleDateString(undefined, { month: 'long', year: 'numeric' });
    }

    // Filter to current month
    const pad = n => String(n).padStart(2, '0');
    const prefix = `${year}-${pad(month)}`;
    const monthTxs = Store.state.transactions.filter(tx => tx.date && tx.date.startsWith(prefix));

    if (monthTxs.length === 0) {
      contentEl.innerHTML = '<p class="empty-state">No data for this month.</p>';
      return;
    }

    let totalIncome   = 0;
    let totalExpenses = 0;
    const categoryBreakdown = {};

    monthTxs.forEach(tx => {
      if (tx.amount > 0) {
        totalIncome += tx.amount;
      } else {
        totalExpenses += Math.abs(tx.amount);
        const key = tx.category.toLowerCase();
        categoryBreakdown[key] = (categoryBreakdown[key] || { name: tx.category, total: 0 });
        categoryBreakdown[key].total += Math.abs(tx.amount);
      }
    });

    const netBalance = totalIncome - totalExpenses;
    const netClass   = netBalance < 0 ? 'expense negative' : 'income';

    const breakdownRows = Object.values(categoryBreakdown).map(item => `
      <div class="summary-row">
        <span class="summary-label">
          <span class="category-badge" style="background-color:${_getCategoryColor(item.name)}">${_escHtml(item.name)}</span>
        </span>
        <span class="summary-value expense">${_formatCurrency(-item.total)}</span>
      </div>
    `.trim()).join('');

    contentEl.innerHTML = `
      <div class="summary-row">
        <span class="summary-label">Total Income</span>
        <span class="summary-value income">${_formatCurrency(totalIncome)}</span>
      </div>
      <div class="summary-row">
        <span class="summary-label">Total Expenses</span>
        <span class="summary-value expense">${_formatCurrency(-totalExpenses)}</span>
      </div>
      <div class="summary-row">
        <span class="summary-label">Net Balance</span>
        <span class="summary-value ${netClass}">${_formatCurrency(netBalance)}</span>
      </div>
      ${breakdownRows.length ? `
        <div class="summary-breakdown">
          <div class="summary-breakdown-title">By Category</div>
          ${breakdownRows}
        </div>
      ` : ''}
    `.trim();
  }

  /* ── renderBudgetIndicators ── */
  function renderBudgetIndicators() {
    const { year, month } = Store.state.currentMonth;
    const pad = n => String(n).padStart(2, '0');
    const prefix = `${year}-${pad(month)}`;

    // Compute per-category expense totals for current month
    const expenseTotals = {};
    Store.state.transactions.forEach(tx => {
      if (tx.amount < 0 && tx.date && tx.date.startsWith(prefix)) {
        const key = tx.category.toLowerCase();
        expenseTotals[key] = (expenseTotals[key] || 0) + Math.abs(tx.amount);
      }
    });

    // Rebuild over-budget set
    _overBudgetCategories = new Set();
    Store.state.budgets.forEach(b => {
      const key = b.categoryName.toLowerCase();
      const spent = expenseTotals[key] || 0;
      if (spent >= b.limitAmount) {
        _overBudgetCategories.add(key);
      }
    });

    // Render budget UI
    const container = document.getElementById('budget-indicators');
    if (!container) return;

    if (Store.state.categories.length === 0) {
      container.innerHTML = '<p class="empty-state">No categories defined.</p>';
      return;
    }

    container.innerHTML = Store.state.categories.map(cat => {
      const key    = cat.name.toLowerCase();
      const budget = Store.state.budgets.find(b => b.categoryName.toLowerCase() === key);
      const spent  = expenseTotals[key] || 0;
      const isOver = _overBudgetCategories.has(key);

      if (!budget) {
        return `
          <div class="budget-item">
            <span class="category-color-dot" style="background-color:${cat.color}"></span>
            <span class="budget-item-name">${_escHtml(cat.name)}</span>
            <span class="budget-no-limit">No limit set</span>
          </div>
        `.trim();
      }

      const pct = Math.min((spent / budget.limitAmount) * 100, 100);
      return `
        <div class="budget-item${isOver ? ' over-budget' : ''}">
          <span class="category-color-dot" style="background-color:${cat.color}"></span>
          <span class="budget-item-name">${_escHtml(cat.name)}${isOver ? ' ⚠️' : ''}</span>
          <div class="budget-progress" title="${pct.toFixed(0)}% used">
            <div class="budget-progress-bar" style="width:${pct}%"></div>
          </div>
          <span class="budget-item-amounts">${_formatCurrency(spent)} / ${_formatCurrency(budget.limitAmount)}</span>
        </div>
      `.trim();
    }).join('');
  }

  /* ── renderTheme ── */
  function renderTheme() {
    const theme = Store.state.theme;
    document.documentElement.setAttribute('data-theme', theme);
    const icon = document.getElementById('theme-icon');
    if (icon) icon.textContent = theme === 'dark' ? '☀️' : '🌙';
  }

  /* ── renderCurrency ── */
  function renderCurrency() {
    const sel = document.getElementById('currency-select');
    if (sel && sel.value !== Store.state.currency) {
      sel.value = Store.state.currency;
    }
  }

  /* ── HTML escape helper ── */
  function _escHtml(str) {
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  /* ── Full re-render ── */
  function renderAll() {
    renderBudgetIndicators(); // must run first to populate _overBudgetCategories
    renderBalance();
    renderTransactionList();
    renderCategoryOptions();
    renderChart();
    renderMonthlySummary();
    renderTheme();
    renderCurrency();
  }

  return {
    renderBalance,
    renderTransactionList,
    renderCategoryOptions,
    renderCategoryList,
    renderValidationErrors,
    clearValidationErrors,
    renderChart,
    renderMonthlySummary,
    renderBudgetIndicators,
    renderTheme,
    renderCurrency,
    renderAll,
  };
})();


/* ── CONTROLLER ─────────────────────────────────────────────── */
const Controller = (() => {

  /* ── 10.1 Transaction form submit ── */
  function _wireTransactionForm() {
    const form = document.getElementById('transaction-form');
    if (!form) return;

    form.addEventListener('submit', e => {
      e.preventDefault();
      DOMRenderer.clearValidationErrors();

      const fields = {
        description: form.elements['description'].value,
        amount:      form.elements['amount'].value,
        category:    form.elements['category'].value,
        date:        form.elements['date'].value,
        type:        form.elements['type'].value,
      };

      const { valid, errors } = Validator.validateTransaction(fields);

      if (!valid) {
        DOMRenderer.renderValidationErrors(errors);
        return;
      }

      Store.addTransaction(fields);
      form.reset();
      // Reset date to today for convenience
      const dateInput = document.getElementById('tx-date');
      if (dateInput) dateInput.value = _todayISO();

      DOMRenderer.renderBudgetIndicators();
      DOMRenderer.renderBalance();
      DOMRenderer.renderTransactionList();
      DOMRenderer.renderChart();
      DOMRenderer.renderMonthlySummary();
    });
  }

  /* ── 10.2 Transaction delete (event delegation) ── */
  function _wireTransactionDelete() {
    const list = document.getElementById('transaction-list');
    if (!list) return;

    list.addEventListener('click', e => {
      const btn = e.target.closest('[data-delete-id]');
      if (!btn) return;
      const id = btn.getAttribute('data-delete-id');
      Store.deleteTransaction(id);
      DOMRenderer.renderBudgetIndicators();
      DOMRenderer.renderBalance();
      DOMRenderer.renderTransactionList();
      DOMRenderer.renderChart();
      DOMRenderer.renderMonthlySummary();
    });
  }

  /* ── 10.3 Filter and sort controls ── */
  function _wireFilterSort() {
    const filterSel = document.getElementById('filter-category');
    const sortSel   = document.getElementById('sort-option');
    const clearBtn  = document.getElementById('clear-filters');

    if (filterSel) {
      filterSel.addEventListener('change', () => {
        Store.setFilter(filterSel.value);
        DOMRenderer.renderTransactionList();
      });
    }

    if (sortSel) {
      sortSel.addEventListener('change', () => {
        Store.setSort(sortSel.value);
        DOMRenderer.renderTransactionList();
      });
    }

    if (clearBtn) {
      clearBtn.addEventListener('click', () => {
        Store.setFilter(null);
        Store.setSort(CONSTANTS.DEFAULT_SORT);
        if (filterSel) filterSel.value = '';
        if (sortSel)   sortSel.value   = CONSTANTS.DEFAULT_SORT;
        DOMRenderer.renderTransactionList();
      });
    }
  }

  /* ── 10.4 Category management form ── */
  function _wireCategoryForm() {
    const form = document.getElementById('category-form');
    if (!form) return;

    form.addEventListener('submit', e => {
      e.preventDefault();
      const nameInput = document.getElementById('new-category-name');
      const errorEl   = document.getElementById('error-category-name');
      const name = nameInput ? nameInput.value : '';

      // Clear previous error
      if (errorEl) errorEl.textContent = '';
      if (nameInput) nameInput.classList.remove('invalid');

      const { valid, error } = Validator.validateCategory(name, Store.state.categories);
      if (!valid) {
        if (errorEl) errorEl.textContent = error;
        if (nameInput) nameInput.classList.add('invalid');
        return;
      }

      Store.addCategory(name);
      if (nameInput) nameInput.value = '';
      DOMRenderer.renderCategoryOptions();
      DOMRenderer.renderTransactionList();
    });

    // Category delete (event delegation on category list)
    const catList = document.getElementById('category-list');
    if (catList) {
      catList.addEventListener('click', e => {
        const btn = e.target.closest('[data-delete-category]');
        if (!btn) return;
        const catName = btn.getAttribute('data-delete-category');
        const result = Store.deleteCategory(catName);
        if (!result.ok) {
          // Show inline warning
          const errorEl = document.getElementById('error-category-name');
          if (errorEl) {
            errorEl.textContent = result.reason;
            setTimeout(() => { errorEl.textContent = ''; }, 4000);
          }
          return;
        }
        DOMRenderer.renderCategoryOptions();
        DOMRenderer.renderBudgetIndicators();
        DOMRenderer.renderTransactionList();
        DOMRenderer.renderChart();
      });
    }
  }

  /* ── 10.5 Budget form ── */
  function _wireBudgetForm() {
    const form = document.getElementById('budget-form');
    if (!form) return;

    form.addEventListener('submit', e => {
      e.preventDefault();
      const catSel    = document.getElementById('budget-category');
      const amtInput  = document.getElementById('budget-amount');
      const errorEl   = document.getElementById('error-budget-amount');

      if (errorEl) errorEl.textContent = '';
      if (amtInput) amtInput.classList.remove('invalid');

      const categoryName = catSel ? catSel.value : '';
      const amount       = amtInput ? amtInput.value : '';

      if (!categoryName) {
        if (errorEl) errorEl.textContent = 'Please select a category.';
        return;
      }

      const { valid, error } = Validator.validateBudget(amount);
      if (!valid) {
        if (errorEl) errorEl.textContent = error;
        if (amtInput) amtInput.classList.add('invalid');
        return;
      }

      Store.setBudget(categoryName, amount);
      if (amtInput) amtInput.value = '';

      DOMRenderer.renderBudgetIndicators();
      DOMRenderer.renderTransactionList();
      DOMRenderer.renderChart();
    });
  }

  /* ── 10.6 Monthly summary navigation ── */
  function _wireMonthNav() {
    const prevBtn = document.getElementById('prev-month');
    const nextBtn = document.getElementById('next-month');

    if (prevBtn) {
      prevBtn.addEventListener('click', () => {
        let { year, month } = Store.state.currentMonth;
        month -= 1;
        if (month < 1) { month = 12; year -= 1; }
        Store.setCurrentMonth(year, month);
        DOMRenderer.renderMonthlySummary();
        DOMRenderer.renderBudgetIndicators();
        DOMRenderer.renderTransactionList();
        DOMRenderer.renderChart();
      });
    }

    if (nextBtn) {
      nextBtn.addEventListener('click', () => {
        let { year, month } = Store.state.currentMonth;
        month += 1;
        if (month > 12) { month = 1; year += 1; }
        Store.setCurrentMonth(year, month);
        DOMRenderer.renderMonthlySummary();
        DOMRenderer.renderBudgetIndicators();
        DOMRenderer.renderTransactionList();
        DOMRenderer.renderChart();
      });
    }
  }

  /* ── 10.7 Theme toggle ── */
  function _wireThemeToggle() {
    const btn = document.getElementById('theme-toggle');
    if (btn) {
      btn.addEventListener('click', () => {
        const next = Store.state.theme === 'dark' ? 'light' : 'dark';
        Store.setTheme(next);
        DOMRenderer.renderTheme();
        // Redraw chart with new theme colors
        DOMRenderer.renderChart();
      });
    }
  }

  /* ── Currency select ── */
  function _wireCurrencySelect() {
    const sel = document.getElementById('currency-select');
    if (!sel) return;
    sel.addEventListener('change', () => {
      Store.setCurrency(sel.value);
      DOMRenderer.renderAll();
    });
  }

  /* ── 10.8 Storage error banner ── */
  function _wireStorageErrorBanner() {
    if (!Store.storageError) return;
    const banner = document.getElementById('storage-error-banner');
    if (banner) banner.classList.remove('hidden');

    const closeBtn = banner ? banner.querySelector('.banner-close') : null;
    if (closeBtn) {
      closeBtn.addEventListener('click', () => {
        banner.classList.add('hidden');
      });
    }
  }

  /* ── Apply initial theme ── */
  function _applyInitialTheme() {
    let theme = Store.state.theme;
    // Fall back to OS preference if no saved theme
    if (!theme || theme === 'light') {
      const prefersDark = window.matchMedia &&
        window.matchMedia('(prefers-color-scheme: dark)').matches;
      // Only use OS preference if no explicit saved theme
      const raw = localStorage.getItem(CONSTANTS.STORAGE_KEY);
      let hasSavedTheme = false;
      try {
        if (raw) {
          const parsed = JSON.parse(raw);
          hasSavedTheme = parsed.theme === 'dark' || parsed.theme === 'light';
        }
      } catch (_) { /* ignore */ }

      if (!hasSavedTheme && prefersDark) {
        theme = 'dark';
        Store.state.theme = 'dark';
      }
    }
    document.documentElement.setAttribute('data-theme', theme);
    const icon = document.getElementById('theme-icon');
    if (icon) icon.textContent = theme === 'dark' ? '☀️' : '🌙';
  }

  /* ── Set today's date as default in transaction form ── */
  function _setDefaultDate() {
    const dateInput = document.getElementById('tx-date');
    if (dateInput && !dateInput.value) {
      dateInput.value = _todayISO();
    }
  }

  /* ── Init ── */
  function init() {
    Store.load();
    _applyInitialTheme();
    _wireStorageErrorBanner();
    _setDefaultDate();

    // Wire all event handlers
    _wireTransactionForm();
    _wireTransactionDelete();
    _wireFilterSort();
    _wireCategoryForm();
    _wireBudgetForm();
    _wireMonthNav();
    _wireThemeToggle();
    _wireCurrencySelect();

    // Initial render
    DOMRenderer.renderAll();
  }

  return { init };
})();

/* ── Utility ── */
function _todayISO() {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

/* ── Bootstrap ── */
document.addEventListener('DOMContentLoaded', () => {
  Controller.init();
});
