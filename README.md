# BudgetPro 💰

A personal budgeting website that helps you track income and expenses, visualise your spending with charts, and stay on top of your finances.

## Features

- **Dashboard** – Monthly summary cards (balance, income, expenses, savings rate) with a live bar chart and doughnut chart
- **Transactions** – Add, edit and delete income/expenses by category; filter and search your history
- **Budgets** – Set monthly spending limits per category and track progress with visual progress bars
- **Charts** – Monthly income vs expenses (bar chart), spending by category (doughnut chart) powered by Chart.js
- **Responsive** – Works on desktop and mobile
- **Persistent** – All data stored in `localStorage`; no backend required

## Usage

Open `index.html` in any modern browser – no build step needed.

Demo data is seeded automatically on the first visit so you can explore the app straight away.

## Project Structure

```
BudgetPro/
├── index.html        # Main HTML shell (single-page app)
├── css/
│   └── style.css     # All styles (CSS custom properties, responsive)
└── js/
    └── app.js        # Application logic (data, charts, events)
```
