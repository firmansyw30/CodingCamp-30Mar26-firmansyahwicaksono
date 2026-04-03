# Implementation Plan: Expense & Budget Visualizer

## Overview

Implement a single-page, client-side expense tracker using plain HTML, CSS, and vanilla JavaScript. The app is structured as `index.html` + `css/styles.css` + `js/app.js`, with all state persisted in `localStorage`. Tasks are ordered to build the foundation first (file structure, data layer, validation), then layer in UI rendering, interactivity, and finally optional property-based tests.

## Tasks

- [ ] 1. Scaffold project files and define constants
  - Create `index.html` with semantic markup: balance section, transaction form, filter/sort controls, transaction list, chart canvas, monthly summary section, and theme toggle
  - Create `css/styles.css` as an empty linked stylesheet
  - Create `js/app.js` with the top-level module skeleton: `CONSTANTS`, `Store`, `Validator`, `ChartRenderer`, `DOMRenderer`, `Controller`
  - Define `CONSTANTS`: default category names and colors palette, `localStorage` key, sort option values
  - _Requirements: 10.4_

- [ ] 2. Implement the Store (data layer and persistence)
  - [ ] 2.1 Implement `Store.load()` and `Store.save()`
    - `load()` reads and JSON-parses the `localStorage` key; on missing key seeds default categories (Food, Transport, Entertainment, Health, Other); on parse error sets empty-but-valid state and sets an `storageError` flag
    - `save()` serializes `state.transactions`, `state.categories`, `state.budgets`, and `state.theme` to `localStorage`
    - _Requirements: 5.3, 9.1, 9.2, 9.3_

  - [ ]* 2.2 Write property test for transaction persistence round-trip (Property 1)
    - **Property 1: Transaction persistence round-trip**
    - **Validates: Requirements 1.1, 9.1, 9.2**

  - [ ]* 2.3 Write property test for storage parse error yields empty state (Property 12)
    - **Property 12: Storage parse error yields empty state**
    - **Validates: Requirements 9.3**

  - [ ] 2.4 Implement `Store.addTransaction()` and `Store.deleteTransaction()`
    - `addTransaction` appends a transaction object (with generated `id`) and calls `save()`
    - `deleteTransaction` removes by `id` and calls `save()`
    - _Requirements: 1.1, 1.4, 9.1_

  - [ ] 2.5 Implement `Store.addCategory()` and `Store.deleteCategory()`
    - `addCategory` checks uniqueness (case-insensitive), assigns next palette color, appends, saves
    - `deleteCategory` checks for linked transactions before removing, saves
    - _Requirements: 5.1, 5.2, 5.4, 5.5, 9.1_

  - [ ] 2.6 Implement `Store.setBudget()`, `Store.setTheme()`, `Store.setFilter()`, `Store.setSort()`, `Store.setCurrentMonth()`
    - `setBudget` upserts a budget entry and saves
    - `setTheme` updates `state.theme` and saves
    - `setFilter`, `setSort`, `setCurrentMonth` update in-memory state only (not persisted)
    - _Requirements: 7.1, 8.1, 8.2, 9.1_

  - [ ]* 2.7 Write property test for theme persistence round-trip (Property 11)
    - **Property 11: Theme persistence round-trip**
    - **Validates: Requirements 8.1, 8.2**

- [ ] 3. Implement Validator
  - [ ] 3.1 Implement `Validator.validateTransaction(fields)`
    - Returns `{ valid, errors }` where `errors` is a map of field name → message
    - Rejects missing description, missing/non-numeric/zero amount, missing category, missing date
    - _Requirements: 1.2, 1.3_

  - [ ]* 3.2 Write property test for invalid transactions are rejected (Property 2)
    - **Property 2: Invalid transactions are rejected**
    - **Validates: Requirements 1.2, 1.3**

  - [ ] 3.3 Implement `Validator.validateCategory(name, existing)` and `Validator.validateBudget(amount)`
    - `validateCategory` rejects empty names and case-insensitive duplicates
    - `validateBudget` rejects non-numeric and non-positive values
    - _Requirements: 5.2, 7.1_

  - [ ]* 3.4 Write property test for category uniqueness (Property 7)
    - **Property 7: Category uniqueness**
    - **Validates: Requirements 5.2**

- [ ] 4. Checkpoint — core data layer complete
  - Ensure `Store.load()`, `Store.save()`, all CRUD methods, and all `Validator` functions are wired and passing any written tests. Ask the user if questions arise.

- [ ] 5. Implement CSS theming and base layout
  - Define CSS custom properties for light and dark themes on `:root` and `[data-theme="dark"]`
  - Implement mobile-first responsive layout (single-column at 320px, wider at 768px+, max 1440px)
  - Style all interactive controls to meet 44×44 CSS px minimum touch target size
  - _Requirements: 8.1, 10.1, 10.2_

- [ ] 6. Implement DOMRenderer — balance and transaction list
  - [ ] 6.1 Implement `DOMRenderer.renderBalance()`
    - Reads `Store.state.transactions`, computes sum, updates balance element
    - Applies a negative-balance CSS class when sum < 0
    - _Requirements: 2.1, 2.2, 2.3_

  - [ ]* 6.2 Write property test for balance equals sum of amounts (Property 3)
    - **Property 3: Balance is the sum of all transaction amounts**
    - **Validates: Requirements 2.1, 2.2**

  - [ ] 6.3 Implement `DOMRenderer.renderTransactionList()`
    - Applies active filter and sort from `Store.state` before rendering
    - Renders each transaction as a list item with description, amount, category badge, date, and delete button
    - Highlights transactions whose category is over-budget with a warning indicator
    - _Requirements: 1.1, 1.4, 4.1, 4.2, 4.3, 7.2_

  - [ ]* 6.4 Write property test for filtering is a subset (Property 5)
    - **Property 5: Filtering is a subset**
    - **Validates: Requirements 4.2, 4.3**

  - [ ]* 6.5 Write property test for sorting is a permutation (Property 6)
    - **Property 6: Sorting is a permutation**
    - **Validates: Requirements 4.1**

  - [ ] 6.6 Implement `DOMRenderer.renderCategoryOptions()`
    - Populates all `<select>` elements that list categories (transaction form, filter dropdown, budget form)
    - _Requirements: 5.1, 5.4_

  - [ ] 6.7 Implement `DOMRenderer.renderValidationErrors(errors)` and `DOMRenderer.clearValidationErrors()`
    - Inserts inline error messages beneath each invalid field; clears them on next submission attempt
    - _Requirements: 1.2, 1.3, 5.2_

- [ ] 7. Implement ChartRenderer (Canvas API)
  - [ ] 7.1 Implement `ChartRenderer.draw(canvas, segments)`
    - Draws a donut/pie chart; each segment sized by proportion of total expenses
    - Renders a legend below the canvas mapping category → color → total amount
    - Applies a visual warning style (e.g., hatching or warning color) to over-budget segments
    - _Requirements: 3.1, 3.4, 7.2_

  - [ ]* 7.2 Write property test for chart segments cover all expense categories (Property 4)
    - **Property 4: Chart segments cover all expense categories**
    - **Validates: Requirements 3.1, 3.2**

  - [ ] 7.3 Implement `ChartRenderer.drawEmpty(canvas)`
    - Clears the canvas and renders a centered placeholder message
    - _Requirements: 3.3_

  - [ ] 7.4 Implement `DOMRenderer.renderChart()`
    - Aggregates expense transactions by category, builds segments array, calls `ChartRenderer.draw()` or `ChartRenderer.drawEmpty()`
    - _Requirements: 3.1, 3.2, 3.3_

- [ ] 8. Implement Monthly Summary view
  - [ ] 8.1 Implement `DOMRenderer.renderMonthlySummary()`
    - Filters transactions to `Store.state.currentMonth`, computes total income, total expenses, net balance, and per-category expense breakdown
    - Renders results in the summary section; shows "no data" message when no transactions exist for the month
    - _Requirements: 6.1, 6.2_

  - [ ]* 8.2 Write property test for monthly summary totals are consistent (Property 9)
    - **Property 9: Monthly summary totals are consistent**
    - **Validates: Requirements 6.1**

- [ ] 9. Implement DOMRenderer.renderBudgetIndicators() and budget form rendering
  - Computes per-category expense totals for the current month and compares against `Store.state.budgets`
  - Exposes the over-budget set so `renderTransactionList()` and `renderChart()` can consume it
  - Renders the budget management UI (list of categories with current limit and an edit input)
  - _Requirements: 7.2, 7.3_

  - [ ]* 9.1 Write property test for budget overspend detection (Property 10)
    - **Property 10: Budget overspend detection**
    - **Validates: Requirements 7.2**

- [ ] 10. Implement Controller (event wiring)
  - [ ] 10.1 Wire transaction form submit
    - Calls `Validator.validateTransaction()`, shows errors or calls `Store.addTransaction()` then re-renders balance, list, chart, and budget indicators within 100ms
    - _Requirements: 1.1, 1.2, 1.3, 2.2, 3.2_

  - [ ] 10.2 Wire transaction delete buttons (event delegation on list container)
    - Calls `Store.deleteTransaction()` then re-renders balance, list, chart, and budget indicators within 100ms
    - _Requirements: 1.4, 2.2, 3.2_

  - [ ] 10.3 Wire filter and sort controls
    - On change calls `Store.setFilter()` / `Store.setSort()` then re-renders transaction list
    - _Requirements: 4.1, 4.2, 4.3_

  - [ ] 10.4 Wire category management form
    - Calls `Validator.validateCategory()`, shows errors or calls `Store.addCategory()` / `Store.deleteCategory()` then re-renders category options and transaction list
    - _Requirements: 5.1, 5.2, 5.4, 5.5_

  - [ ] 10.5 Wire budget form
    - Calls `Validator.validateBudget()`, shows errors or calls `Store.setBudget()` then re-renders budget indicators, transaction list, and chart
    - _Requirements: 7.1, 7.2_

  - [ ] 10.6 Wire monthly summary navigation (previous/next month buttons)
    - Calls `Store.setCurrentMonth()` then re-renders monthly summary
    - _Requirements: 6.3_

  - [ ] 10.7 Wire theme toggle
    - Calls `Store.setTheme()`, updates `data-theme` attribute on `<html>`, re-renders theme
    - On `DOMContentLoaded` applies saved theme or falls back to `prefers-color-scheme`
    - _Requirements: 8.1, 8.2, 8.3_

  - [ ] 10.8 Wire storage error banner
    - On `DOMContentLoaded`, if `Store.storageError` is set, render a non-blocking error banner
    - _Requirements: 9.3_

  - [ ]* 10.9 Write property test for category deletion safety (Property 8)
    - **Property 8: Category deletion safety**
    - **Validates: Requirements 5.5**

- [ ] 11. Final checkpoint — full integration
  - Ensure all tests pass and the app loads correctly from `index.html` in Chrome, Firefox, Edge, and Safari. Verify balance updates, chart redraws, and localStorage persistence end-to-end. Ask the user if questions arise.

## Notes

- Tasks marked with `*` are optional and can be skipped for a faster MVP
- Each task references specific requirements for traceability
- Property tests use [fast-check](https://github.com/dubzzz/fast-check) with a minimum of 100 iterations per property, tagged with `// Feature: expense-budget-visualizer, Property N: <text>`
- Unit tests for pure functions (`Validator`, balance calculation, monthly aggregation) can be run with Node.js or directly in the browser without a build step
- Filter and sort state is session-only and intentionally not persisted to `localStorage`
