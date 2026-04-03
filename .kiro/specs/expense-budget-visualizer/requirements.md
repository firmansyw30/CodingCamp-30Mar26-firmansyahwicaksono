# Requirements Document

## Introduction

The Expense & Budget Visualizer is a mobile-friendly, client-side web application that helps users track daily spending. It displays a total balance, a transaction history, and a visual chart of spending by category. The app is built with plain HTML, CSS, and vanilla JavaScript, stores all data in the browser's Local Storage, and requires no backend server or build tooling.

## Glossary

- **App**: The Expense & Budget Visualizer single-page web application.
- **Transaction**: A single financial record consisting of a description, amount, category, and date.
- **Category**: A user-defined or default label used to group transactions (e.g., Food, Transport, Entertainment).
- **Balance**: The running total derived from all recorded transactions (income minus expenses).
- **Budget_Limit**: A user-defined maximum spending threshold applied per category per month.
- **Chart**: The visual representation of spending broken down by category, rendered in the browser using the Canvas API or SVG.
- **Storage**: The browser's Local Storage API used to persist all application data client-side.
- **Monthly_Summary**: An aggregated view of income, expenses, and per-category totals for a selected calendar month.
- **Theme**: The active color scheme of the App, either light or dark.

---

## Requirements

### Requirement 1: Transaction Management

**User Story:** As a user, I want to add, view, and delete transactions, so that I can maintain an accurate record of my spending and income.

#### Acceptance Criteria

1. WHEN a user submits a transaction form with a description, amount, category, and date, THE App SHALL save the transaction to Storage and display it in the transaction history list.
2. WHEN a user submits a transaction form with one or more empty required fields, THE App SHALL display an inline validation error identifying each missing field and SHALL NOT save the transaction.
3. WHEN a user submits a transaction form with a non-numeric or zero amount, THE App SHALL display a validation error and SHALL NOT save the transaction.
4. WHEN a user deletes a transaction, THE App SHALL remove the transaction from Storage and update the transaction history list and Balance immediately.
5. THE App SHALL support both expense (negative) and income (positive) transaction types.

---

### Requirement 2: Balance Display

**User Story:** As a user, I want to see my current total balance at a glance, so that I know how much money I have available.

#### Acceptance Criteria

1. THE App SHALL display the current Balance prominently at the top of the main view.
2. WHEN a transaction is added or deleted, THE App SHALL recalculate and re-render the Balance within 100ms.
3. WHEN the Balance is negative, THE App SHALL render the Balance value in a visually distinct color (e.g., red) to indicate an overdraft state.

---

### Requirement 3: Spending Chart by Category

**User Story:** As a user, I want to see a visual breakdown of my spending by category, so that I can understand where my money is going.

#### Acceptance Criteria

1. THE App SHALL render a Chart showing the proportion of total expenses attributed to each Category.
2. WHEN the transaction list changes, THE App SHALL update the Chart within 100ms to reflect the new data.
3. WHEN no expense transactions exist, THE App SHALL display a placeholder message in place of the Chart.
4. THE Chart SHALL display a legend mapping each Category to its corresponding color and total amount.

---

### Requirement 4: Transaction Filtering and Sorting

**User Story:** As a user, I want to filter and sort my transaction history, so that I can quickly find and analyze specific spending patterns.

#### Acceptance Criteria

1. WHEN a user selects a sort option, THE App SHALL re-render the transaction list sorted by the chosen field (amount ascending, amount descending, category A–Z, or date newest-first) within 100ms.
2. WHEN a user selects a Category filter, THE App SHALL display only transactions belonging to that Category.
3. WHEN a user clears all filters and sort options, THE App SHALL restore the full unfiltered transaction list in default order (date newest-first).

---

### Requirement 5: Custom Categories

**User Story:** As a user, I want to create and manage my own spending categories, so that the app reflects my personal financial habits.

#### Acceptance Criteria

1. WHEN a user creates a new Category with a unique name, THE App SHALL save the Category to Storage and make it available in all category selection controls.
2. WHEN a user attempts to create a Category with a name that already exists (case-insensitive), THE App SHALL display an error and SHALL NOT create a duplicate.
3. THE App SHALL provide a set of default Categories (e.g., Food, Transport, Entertainment, Health, Other) on first launch when Storage contains no category data.
4. WHEN a user deletes a Category that has no associated transactions, THE App SHALL remove it from Storage and all category selection controls.
5. WHEN a user attempts to delete a Category that has associated transactions, THE App SHALL display a warning and SHALL NOT delete the Category.

---

### Requirement 6: Monthly Summary View

**User Story:** As a user, I want to view a summary of my income and expenses for a specific month, so that I can review my financial performance over time.

#### Acceptance Criteria

1. WHEN a user navigates to the Monthly_Summary view and selects a month and year, THE App SHALL display total income, total expenses, net balance, and a per-Category expense breakdown for that period.
2. WHEN no transactions exist for the selected month, THE App SHALL display a message indicating no data is available for that period.
3. THE App SHALL allow the user to navigate between months using previous and next controls.

---

### Requirement 7: Budget Limits and Overspending Alerts

**User Story:** As a user, I want to set a spending limit per category, so that I am alerted when I exceed my budget.

#### Acceptance Criteria

1. WHEN a user sets a Budget_Limit for a Category, THE App SHALL save the limit to Storage.
2. WHEN the total expenses for a Category in the current month meet or exceed the Budget_Limit for that Category, THE App SHALL visually highlight the Category in the transaction list and Chart (e.g., with a warning color or icon).
3. WHEN a Budget_Limit is not set for a Category, THE App SHALL display no budget-related indicator for that Category.

---

### Requirement 8: Dark/Light Mode

**User Story:** As a user, I want to toggle between dark and light color themes, so that I can use the app comfortably in different lighting conditions.

#### Acceptance Criteria

1. WHEN a user activates the theme toggle, THE App SHALL switch the active Theme between light and dark and apply the corresponding styles to all UI elements immediately.
2. THE App SHALL persist the user's Theme preference to Storage so that the selected Theme is restored on subsequent visits.
3. WHEN no Theme preference exists in Storage, THE App SHALL apply the Theme that matches the user's operating system preference using the `prefers-color-scheme` media query.

---

### Requirement 9: Data Persistence

**User Story:** As a user, I want my data to be saved automatically, so that I do not lose my transactions when I close or refresh the browser.

#### Acceptance Criteria

1. WHEN a transaction, Category, Budget_Limit, or Theme preference is created, updated, or deleted, THE App SHALL write the updated state to Storage before the operation is considered complete.
2. WHEN the App is loaded, THE App SHALL read all transactions, Categories, Budget_Limits, and Theme preference from Storage and restore the UI to the last saved state.
3. IF Storage is unavailable or returns a parse error, THEN THE App SHALL display a non-blocking error message and operate with an empty in-memory state for the session.

---

### Requirement 10: Mobile-Friendly Layout

**User Story:** As a user, I want the app to work well on my phone, so that I can track expenses on the go.

#### Acceptance Criteria

1. THE App SHALL use a responsive layout that adapts to viewport widths from 320px to 1440px without horizontal scrolling.
2. THE App SHALL render all interactive controls (buttons, inputs, selects) with a minimum touch target size of 44×44 CSS pixels.
3. THE App SHALL load and render the initial view in under 2 seconds on a mid-range mobile device on a 4G connection.
4. THE App SHALL be contained within a single HTML file entry point with one linked CSS file and one linked JavaScript file.
