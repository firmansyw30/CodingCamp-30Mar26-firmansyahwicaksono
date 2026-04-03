# Design Document

## Overview

The Expense & Budget Visualizer is a single-page, client-side web application built with plain HTML, CSS, and vanilla JavaScript. It requires no build tooling, no backend, and no external dependencies. All state is persisted in the browser's `localStorage`. The app renders a spending chart using the Canvas API and supports a mobile-first responsive layout from 320px to 1440px.

The architecture follows a simple MVC-like pattern entirely within one JavaScript file: a **Store** layer manages data and persistence, a **Controller** layer handles user events, and a **Renderer** layer updates the DOM and canvas.

---

## Architecture

```
index.html
├── css/styles.css          (all styles, CSS custom properties for theming)
└── js/app.js               (Store + Controller + Renderer in one file)
```

### Data Flow

```
User Action
    │
    ▼
Controller (event handler)
    │
    ├──► Store.mutate()  ──► localStorage.setItem()
    │
    └──► Renderer.render()  ──► DOM / Canvas update
```

All mutations go through the Store, which writes to `localStorage` synchronously before returning. The Renderer reads from the Store's in-memory state and is always called after a mutation — never directly from a storage read.

### Module Structure (within app.js)

```
app.js
├── CONSTANTS          (default categories, storage keys, sort options)
├── Store              (in-memory state + localStorage read/write)
├── Validator          (pure validation functions)
├── ChartRenderer      (Canvas API drawing)
├── DOMRenderer        (DOM update functions)
└── Controller         (event listeners, wires Store ↔ Renderers)
```

---

## Components and Interfaces

### Store

Holds the canonical in-memory state and exposes synchronous CRUD methods. Every mutating method writes to `localStorage` before returning.

```js
Store = {
  state: {
    transactions: Transaction[],
    categories:   Category[],
    budgets:      Budget[],        // { categoryName, limitAmount }
    theme:        'light' | 'dark',
    filter:       { category: string | null },
    sort:         SortOption,
    currentMonth: { year: number, month: number }  // for Monthly Summary
  },

  load()                          // reads localStorage, populates state
  save()                          // serializes full state to localStorage

  addTransaction(tx)              // validates, appends, saves
  deleteTransaction(id)           // removes by id, saves
  addCategory(name)               // validates uniqueness, appends, saves
  deleteCategory(name)            // validates no linked transactions, removes, saves
  setBudget(categoryName, limit)  // upserts budget entry, saves
  setTheme(theme)                 // updates theme, saves
  setFilter(category)             // updates filter (in-memory only)
  setSort(option)                 // updates sort (in-memory only)
  setCurrentMonth(year, month)    // updates monthly summary cursor
}
```

### Validator

Pure functions with no side effects.

```js
Validator = {
  validateTransaction(fields) → { valid: boolean, errors: Record<string, string> }
  validateCategory(name, existing[]) → { valid: boolean, error: string | null }
  validateBudget(amount) → { valid: boolean, error: string | null }
}
```

### ChartRenderer

Draws a donut/pie chart on a `<canvas>` element.

```js
ChartRenderer = {
  draw(canvas, segments)   // segments: [{ label, amount, color, overBudget }]
  drawEmpty(canvas)        // draws placeholder text
}
```

### DOMRenderer

Updates specific DOM regions. Each function reads from `Store.state`.

```js
DOMRenderer = {
  renderBalance()
  renderTransactionList()
  renderCategoryOptions()
  renderChart()
  renderMonthlySummary()
  renderBudgetIndicators()
  renderTheme()
  renderValidationErrors(errors)
  clearValidationErrors()
}
```

### Controller

Attaches all event listeners on `DOMContentLoaded`. Delegates to Store and Renderer.

---

## Data Models

### Transaction

```js
{
  id:          string,   // crypto.randomUUID() or Date.now().toString()
  description: string,   // non-empty, trimmed
  amount:      number,   // positive = income, negative = expense (non-zero)
  category:    string,   // must match an existing Category name
  date:        string,   // ISO 8601 date string "YYYY-MM-DD"
  type:        'income' | 'expense'
}
```

### Category

```js
{
  name:  string,   // unique, case-insensitive comparison on creation
  color: string    // hex color assigned on creation (from a palette)
}
```

### Budget

```js
{
  categoryName: string,
  limitAmount:  number   // positive number
}
```

### AppState (localStorage schema)

```js
{
  transactions: Transaction[],
  categories:   Category[],
  budgets:      Budget[],
  theme:        'light' | 'dark'
}
```

Filter, sort, and monthly summary cursor are session-only (not persisted).

---

## Correctness Properties

*A property is a characteristic or behavior that should hold true across all valid executions of a system — essentially, a formal statement about what the system should do. Properties serve as the bridge between human-readable specifications and machine-verifiable correctness guarantees.*

### Property 1: Transaction persistence round-trip

*For any* valid transaction object, after it is added via `Store.addTransaction()`, serializing and deserializing the full state from `localStorage` should produce a state that contains a transaction equal to the original.

**Validates: Requirements 1.1, 9.1, 9.2**

---

### Property 2: Invalid transactions are rejected

*For any* transaction form submission where at least one required field (description, amount, category, date) is missing or the amount is non-numeric or zero, `Validator.validateTransaction()` should return `valid: false` and the transaction list should remain unchanged.

**Validates: Requirements 1.2, 1.3**

---

### Property 3: Balance is the sum of all transaction amounts

*For any* list of transactions, the displayed balance should equal the arithmetic sum of all `amount` values in that list.

**Validates: Requirements 2.1, 2.2**

---

### Property 4: Chart segments cover all expense categories

*For any* non-empty list of expense transactions, the set of category labels in the rendered chart segments should equal the set of distinct categories present in those transactions, with no category omitted or duplicated.

**Validates: Requirements 3.1, 3.2**

---

### Property 5: Filtering is a subset

*For any* transaction list and any category filter value, the filtered result should be a subset of the original list where every element belongs to the selected category.

**Validates: Requirements 4.2, 4.3**

---

### Property 6: Sorting is a permutation

*For any* transaction list and any sort option, the sorted result should contain exactly the same elements as the original list (same length, same ids), just in a different order.

**Validates: Requirements 4.1**

---

### Property 7: Category uniqueness

*For any* existing category list, attempting to add a category whose name matches an existing name (case-insensitively) should be rejected, and the category list should remain unchanged.

**Validates: Requirements 5.2**

---

### Property 8: Category deletion safety

*For any* category that has at least one associated transaction, attempting to delete that category should be rejected, and both the category list and transaction list should remain unchanged.

**Validates: Requirements 5.5**

---

### Property 9: Monthly summary totals are consistent

*For any* list of transactions and any selected month, the monthly summary's total income plus total expenses (as a negative number) should equal the net balance shown for that month, and the per-category breakdown amounts should sum to the total expenses for that month.

**Validates: Requirements 6.1**

---

### Property 10: Budget overspend detection

*For any* category with a `Budget_Limit` set, if the sum of expense transactions for that category in the current month meets or exceeds the limit, the category should be flagged as over-budget; otherwise it should not be flagged.

**Validates: Requirements 7.2**

---

### Property 11: Theme persistence round-trip

*For any* theme value ('light' or 'dark'), after `Store.setTheme()` is called, reading the theme back from `localStorage` and re-loading the Store should produce the same theme value.

**Validates: Requirements 8.1, 8.2**

---

### Property 12: Storage parse error yields empty state

*For any* corrupted or unparseable value in `localStorage`, `Store.load()` should return an empty-but-valid state (empty arrays, default theme) without throwing, and should not overwrite the corrupted data until the next mutation.

**Validates: Requirements 9.3**

---

## Error Handling

| Scenario | Handling |
|---|---|
| Missing required form field | Inline error label beneath the field; form not submitted |
| Non-numeric or zero amount | Inline error on the amount field |
| Duplicate category name | Inline error on the category name field |
| Delete category with transactions | Modal/inline warning; deletion blocked |
| `localStorage` unavailable | Non-blocking banner; app runs with in-memory state |
| `localStorage` parse error | Non-blocking banner; app runs with empty in-memory state |
| Canvas not supported | Fallback text message in place of chart |

All errors are surfaced in the UI without `alert()` or `console.error()` as the primary mechanism. Errors are cleared when the user corrects the input or dismisses them.

---

## Testing Strategy

### Unit Tests (example-based)

Test the pure logic modules in isolation using a minimal test harness (e.g., a plain JS test file runnable with Node.js or a browser):

- `Validator.validateTransaction` — specific valid and invalid inputs
- `Validator.validateCategory` — duplicate detection, empty name
- `Store` balance calculation — known transaction sets
- `Store.load()` with corrupted localStorage value
- Default category seeding on first launch
- Monthly summary aggregation for a known month

### Property-Based Tests

Use a property-based testing library (e.g., [fast-check](https://github.com/dubzzz/fast-check) for JavaScript) with a minimum of **100 iterations per property**.

Each test is tagged with the format:
`// Feature: expense-budget-visualizer, Property N: <property text>`

| Property | Test description |
|---|---|
| P1 | Generate random valid transactions, add them, serialize/deserialize, verify presence |
| P2 | Generate invalid field combinations, verify rejection and list unchanged |
| P3 | Generate arbitrary transaction lists, verify balance = sum of amounts |
| P4 | Generate expense transactions across random categories, verify chart segment labels match |
| P5 | Generate transaction lists + random category filter, verify result is a subset |
| P6 | Generate transaction lists + random sort option, verify result is a permutation |
| P7 | Generate category lists + duplicate name attempts (case variations), verify rejection |
| P8 | Generate categories with linked transactions, verify deletion is blocked |
| P9 | Generate transactions for a month, verify summary totals are internally consistent |
| P10 | Generate budget limits and expense totals, verify over-budget flag matches threshold |
| P11 | Generate theme values, verify round-trip through localStorage |
| P12 | Generate corrupted localStorage strings, verify graceful empty-state recovery |

### Integration / Smoke Tests

- App loads from `index.html` in Chrome, Firefox, Edge, Safari without JS errors
- All interactive controls meet 44×44px touch target size (manual or automated with axe-core)
- Initial render completes in under 2 seconds (Lighthouse or manual timing)
- Responsive layout renders without horizontal scroll at 320px, 768px, 1440px viewports
