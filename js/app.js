/**
 * BudgetPro – Main Application
 * Tracks income/expenses, renders charts, manages budgets.
 * Data persisted in localStorage.
 */

'use strict';

/* ============================================================
   DATA LAYER
   ============================================================ */

const STORAGE_KEYS = {
  transactions: 'budgetpro_transactions',
  budgets:      'budgetpro_budgets',
};

/** @returns {Array} */
function loadTransactions() {
  try {
    return JSON.parse(localStorage.getItem(STORAGE_KEYS.transactions)) || [];
  } catch {
    return [];
  }
}

/** @returns {Object} */
function loadBudgets() {
  try {
    return JSON.parse(localStorage.getItem(STORAGE_KEYS.budgets)) || {};
  } catch {
    return {};
  }
}

function saveTransactions(list) {
  localStorage.setItem(STORAGE_KEYS.transactions, JSON.stringify(list));
}

function saveBudgets(obj) {
  localStorage.setItem(STORAGE_KEYS.budgets, JSON.stringify(obj));
}

/* ============================================================
   STATE
   ============================================================ */

let transactions = loadTransactions();
let budgets      = loadBudgets();
let editingId    = null;     // id of transaction being edited
let pendingDelete = null;    // id queued for deletion

/* ============================================================
   HELPERS
   ============================================================ */

function genId() {
  return Date.now().toString(36) + Math.random().toString(36).slice(2);
}

function fmt(amount) {
  return new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' }).format(amount);
}

function roundCurrency(value) {
  return parseFloat(value.toFixed(2));
}

function fmtDate(dateStr) {
  if (!dateStr) return '';
  const [y, m, d] = dateStr.split('-');
  return new Date(Number(y), Number(m) - 1, Number(d))
    .toLocaleDateString('en-US', { year: 'numeric', month: 'short', day: 'numeric' });
}

function todayISO() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

function currentYearMonth() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
}

/** Return YYYY-MM from a date string */
function yearMonth(dateStr) {
  return dateStr ? dateStr.slice(0, 7) : '';
}

const CATEGORY_ICONS = {
  'Salary':           '💼',
  'Freelance':        '💻',
  'Investment':       '📈',
  'Gift':             '🎁',
  'Other Income':     '💵',
  'Housing':          '🏠',
  'Food & Groceries': '🛒',
  'Transport':        '🚗',
  'Utilities':        '💡',
  'Healthcare':       '🏥',
  'Entertainment':    '🎬',
  'Shopping':         '🛍️',
  'Education':        '📚',
  'Savings':          '🏦',
  'Other Expenses':   '💸',
};

function categoryIcon(cat) {
  return CATEGORY_ICONS[cat] || '📌';
}

/* ============================================================
   TRANSACTIONS
   ============================================================ */

function addTransaction(tx) {
  transactions.push(tx);
  saveTransactions(transactions);
}

function updateTransaction(id, updates) {
  transactions = transactions.map(t => t.id === id ? { ...t, ...updates } : t);
  saveTransactions(transactions);
}

function deleteTransaction(id) {
  transactions = transactions.filter(t => t.id !== id);
  saveTransactions(transactions);
}

/* ============================================================
   FILTER / COMPUTE
   ============================================================ */

function getFilters() {
  return {
    type:     document.getElementById('filterType').value,
    month:    document.getElementById('filterMonth').value,
    category: document.getElementById('filterCategory').value,
    search:   document.getElementById('searchInput').value.trim().toLowerCase(),
  };
}

function applyFilters(list, filters) {
  return list.filter(t => {
    if (filters.type !== 'all' && t.type !== filters.type) return false;
    if (filters.month !== 'all' && yearMonth(t.date) !== filters.month) return false;
    if (filters.category !== 'all' && t.category !== filters.category) return false;
    if (filters.search && !t.description.toLowerCase().includes(filters.search)) return false;
    return true;
  });
}

/** Get transactions for a given YYYY-MM */
function txForMonth(ym) {
  return transactions.filter(t => yearMonth(t.date) === ym);
}

/** Total income or expense for a list */
function sumType(list, type) {
  return list.filter(t => t.type === type).reduce((s, t) => s + t.amount, 0);
}

/* ============================================================
   CHARTS
   ============================================================ */

let monthlyChartInst = null;
let categoryChartInst = null;

const CHART_COLORS = [
  '#4f46e5','#10b981','#f59e0b','#ef4444','#3b82f6',
  '#8b5cf6','#ec4899','#14b8a6','#f97316','#84cc16',
];

function renderMonthlyChart() {
  // Build last 6 months data
  const months = [];
  const incomes = [];
  const expenses = [];
  for (let i = 5; i >= 0; i--) {
    const d = new Date();
    d.setDate(1);
    d.setMonth(d.getMonth() - i);
    const ym = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
    const label = d.toLocaleDateString('en-US', { month: 'short', year: '2-digit' });
    const list = txForMonth(ym);
    months.push(label);
    incomes.push(roundCurrency(sumType(list, 'income')));
    expenses.push(roundCurrency(sumType(list, 'expense')));
  }

  const ctx = document.getElementById('monthlyChart').getContext('2d');
  if (monthlyChartInst) monthlyChartInst.destroy();

  monthlyChartInst = new Chart(ctx, {
    type: 'bar',
    data: {
      labels: months,
      datasets: [
        {
          label: 'Income',
          data: incomes,
          backgroundColor: 'rgba(16,185,129,.75)',
          borderColor: '#10b981',
          borderWidth: 1,
          borderRadius: 4,
        },
        {
          label: 'Expenses',
          data: expenses,
          backgroundColor: 'rgba(239,68,68,.75)',
          borderColor: '#ef4444',
          borderWidth: 1,
          borderRadius: 4,
        },
      ],
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      plugins: {
        legend: { position: 'top', labels: { font: { size: 12 } } },
        tooltip: {
          callbacks: {
            label: ctx => ` ${fmt(ctx.parsed.y)}`,
          },
        },
      },
      scales: {
        y: {
          beginAtZero: true,
          ticks: {
            callback: v => '$' + v.toLocaleString(),
          },
        },
      },
    },
  });
}

function renderCategoryChart() {
  const ym = currentYearMonth();
  const expenses = txForMonth(ym).filter(t => t.type === 'expense');
  const catMap = {};
  expenses.forEach(t => {
    catMap[t.category] = (catMap[t.category] || 0) + t.amount;
  });
  const labels = Object.keys(catMap);
  const values = Object.values(catMap).map(v => roundCurrency(v));

  const emptyMsg = document.getElementById('categoryEmpty');
  const ctx = document.getElementById('categoryChart').getContext('2d');

  if (categoryChartInst) categoryChartInst.destroy();

  if (labels.length === 0) {
    emptyMsg.style.display = 'block';
    return;
  }
  emptyMsg.style.display = 'none';

  categoryChartInst = new Chart(ctx, {
    type: 'doughnut',
    data: {
      labels,
      datasets: [{
        data: values,
        backgroundColor: CHART_COLORS.slice(0, labels.length),
        borderWidth: 2,
        borderColor: '#fff',
        hoverOffset: 6,
      }],
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      plugins: {
        legend: {
          position: 'right',
          labels: { font: { size: 11 }, padding: 10, boxWidth: 12 },
        },
        tooltip: {
          callbacks: {
            label: ctx => ` ${ctx.label}: ${fmt(ctx.parsed)}`,
          },
        },
      },
    },
  });
}

/* ============================================================
   RENDER TRANSACTION ITEM
   ============================================================ */

function buildTxItem(tx, showActions = true) {
  const li = document.createElement('li');
  li.className = 'tx-item';
  li.dataset.id = tx.id;

  const isIncome = tx.type === 'income';
  const sign = isIncome ? '+' : '-';
  const amtClass = isIncome ? 'income-amt' : 'expense-amt';
  const iconClass = isIncome ? 'income-icon' : 'expense-icon';

  li.innerHTML = `
    <div class="tx-icon ${iconClass}">${categoryIcon(tx.category)}</div>
    <div class="tx-info">
      <div class="tx-desc">${escHtml(tx.description)}</div>
      <div class="tx-meta">
        ${fmtDate(tx.date)}
        <span class="tx-badge">${escHtml(tx.category)}</span>
      </div>
    </div>
    <div class="tx-amount ${amtClass}">${sign}${fmt(tx.amount)}</div>
    ${showActions ? `
    <div class="tx-actions">
      <button class="icon-btn edit-btn" data-id="${tx.id}" title="Edit">✏️</button>
      <button class="icon-btn delete-btn" data-id="${tx.id}" title="Delete">🗑️</button>
    </div>` : ''}
  `;
  return li;
}

function escHtml(str) {
  const d = document.createElement('div');
  d.appendChild(document.createTextNode(String(str)));
  return d.innerHTML;
}

/* ============================================================
   RENDER – DASHBOARD
   ============================================================ */

function renderDashboard() {
  const ym = currentYearMonth();
  const monthTx = txForMonth(ym);
  const income  = sumType(monthTx, 'income');
  const expense = sumType(monthTx, 'expense');
  const balance = income - expense;
  const savRate = income > 0 ? Math.round((balance / income) * 100) : 0;

  document.getElementById('netBalance').textContent   = fmt(balance);
  document.getElementById('totalIncome').textContent  = fmt(income);
  document.getElementById('totalExpenses').textContent = fmt(expense);
  document.getElementById('savingsRate').textContent  = savRate + '%';

  const balSub = document.getElementById('balanceSub');
  if (balance >= 0) {
    balSub.textContent = 'You\'re in the green 🎉';
    balSub.style.color = 'var(--clr-income)';
  } else {
    balSub.textContent = 'Spending exceeds income ⚠️';
    balSub.style.color = 'var(--clr-expense)';
  }

  // Recent list (last 5)
  const recentList = document.getElementById('recentList');
  const recent = [...transactions].sort((a, b) => b.date.localeCompare(a.date)).slice(0, 5);
  recentList.innerHTML = '';
  if (recent.length === 0) {
    recentList.innerHTML = '<li class="tx-empty">No transactions yet. Add one to get started!</li>';
  } else {
    recent.forEach(t => recentList.appendChild(buildTxItem(t, false)));
  }

  renderMonthlyChart();
  renderCategoryChart();
}

/* ============================================================
   RENDER – TRANSACTIONS TAB
   ============================================================ */

function populateFilterDropdowns() {
  // Month filter
  const months = [...new Set(transactions.map(t => yearMonth(t.date)).filter(Boolean))].sort().reverse();
  const filterMonth = document.getElementById('filterMonth');
  const currentVal = filterMonth.value;
  filterMonth.innerHTML = '<option value="all">All Months</option>';
  months.forEach(ym => {
    const [y, m] = ym.split('-');
    const label = new Date(Number(y), Number(m) - 1, 1).toLocaleDateString('en-US', { year: 'numeric', month: 'long' });
    const opt = document.createElement('option');
    opt.value = ym;
    opt.textContent = label;
    filterMonth.appendChild(opt);
  });
  if (months.includes(currentVal)) filterMonth.value = currentVal;

  // Category filter
  const cats = [...new Set(transactions.map(t => t.category))].sort();
  const filterCat = document.getElementById('filterCategory');
  const catVal = filterCat.value;
  filterCat.innerHTML = '<option value="all">All Categories</option>';
  cats.forEach(c => {
    const opt = document.createElement('option');
    opt.value = c;
    opt.textContent = c;
    filterCat.appendChild(opt);
  });
  if (cats.includes(catVal)) filterCat.value = catVal;
}

function renderTransactionList() {
  populateFilterDropdowns();
  const filters = getFilters();
  const filtered = applyFilters([...transactions].sort((a, b) => b.date.localeCompare(a.date)), filters);

  const txList = document.getElementById('txList');
  txList.innerHTML = '';
  if (filtered.length === 0) {
    txList.innerHTML = '<li class="tx-empty">No transactions found.</li>';
  } else {
    filtered.forEach(t => txList.appendChild(buildTxItem(t)));
  }

  // Totals row
  const inc  = sumType(filtered, 'income');
  const exp  = sumType(filtered, 'expense');
  document.getElementById('listTotals').innerHTML =
    `<span>Income: <strong style="color:var(--clr-income)">${fmt(inc)}</strong></span>
     <span>Expenses: <strong style="color:var(--clr-expense)">${fmt(exp)}</strong></span>
     <span>Net: <strong>${fmt(inc - exp)}</strong></span>`;
}

/* ============================================================
   RENDER – BUDGETS TAB
   ============================================================ */

function renderBudgets() {
  const ym = document.getElementById('viewBudgetMonth').value || currentYearMonth();
  const monthTx = txForMonth(ym).filter(t => t.type === 'expense');

  const container = document.getElementById('budgetList');
  const monthBudgets = budgets[ym] || {};

  if (Object.keys(monthBudgets).length === 0) {
    container.innerHTML = '<p class="tx-empty">No budgets set for this month. Use the form above to add one.</p>';
    return;
  }

  container.innerHTML = '';
  Object.entries(monthBudgets).forEach(([cat, limit]) => {
    const spent = monthTx.filter(t => t.category === cat).reduce((s, t) => s + t.amount, 0);
    const pct   = limit > 0 ? Math.min((spent / limit) * 100, 100) : 0;
    const over  = spent > limit;
    const warn  = !over && pct >= 80;

    let fillClass = 'under';
    if (over) fillClass = 'over';
    else if (warn) fillClass = 'warn';

    const div = document.createElement('div');
    div.className = 'budget-item';
    div.innerHTML = `
      <div class="budget-item-header">
        <span class="budget-category">${categoryIcon(cat)} ${escHtml(cat)}</span>
        <div class="budget-amounts">
          <span class="spent ${over ? 'over' : 'under'}">${fmt(spent)}</span>
          <span>/ ${fmt(limit)}</span>
          ${over ? '<span style="color:var(--clr-expense);font-weight:700">⚠️ Over budget!</span>' : ''}
        </div>
      </div>
      <div class="progress-bar-bg">
        <div class="progress-bar-fill ${fillClass}" style="width:${pct.toFixed(1)}%"></div>
      </div>
      <div class="budget-actions">
        <button class="icon-btn delete-btn" data-budget-key="${ym}::${escHtml(cat)}" title="Remove budget">🗑️ Remove</button>
      </div>
    `;
    container.appendChild(div);
  });
}

/* ============================================================
   FORM HANDLING – TRANSACTION
   ============================================================ */

function syncCategoryOptions() {
  const type = document.querySelector('input[name="txType"]:checked').value;
  const sel  = document.getElementById('txCategory');
  const incomeGrp  = document.getElementById('incomeOptions');
  const expenseGrp = document.getElementById('expenseOptions');

  if (type === 'income') {
    incomeGrp.removeAttribute('disabled');
    expenseGrp.setAttribute('disabled', '');
    // select first income option if current is expense
    if (expenseGrp.querySelector(`option[value="${sel.value}"]`)) {
      sel.value = 'Salary';
    }
  } else {
    expenseGrp.removeAttribute('disabled');
    incomeGrp.setAttribute('disabled', '');
    if (incomeGrp.querySelector(`option[value="${sel.value}"]`)) {
      sel.value = 'Housing';
    }
  }
}

function resetTxForm() {
  document.getElementById('txForm').reset();
  document.getElementById('txDate').value = todayISO();
  document.getElementById('typeIncome').checked = true;
  syncCategoryOptions();
  document.getElementById('formError').textContent = '';
  document.getElementById('txSubmitBtn').textContent = 'Add Transaction';
  document.getElementById('txCancelBtn').style.display = 'none';
  editingId = null;
}

function handleTxSubmit(e) {
  e.preventDefault();
  const errEl = document.getElementById('formError');
  errEl.textContent = '';

  const type        = document.querySelector('input[name="txType"]:checked').value;
  const description = document.getElementById('txDescription').value.trim();
  const amountRaw   = parseFloat(document.getElementById('txAmount').value);
  const category    = document.getElementById('txCategory').value;
  const date        = document.getElementById('txDate').value;

  if (!description) { errEl.textContent = 'Please enter a description.'; return; }
  if (isNaN(amountRaw) || amountRaw <= 0) { errEl.textContent = 'Please enter a valid positive amount.'; return; }
  if (!date) { errEl.textContent = 'Please select a date.'; return; }

  // Validate date is not in far future (sanity check)
  const txDate = new Date(date);
  const maxDate = new Date();
  maxDate.setFullYear(maxDate.getFullYear() + 5);
  if (txDate > maxDate) { errEl.textContent = 'Date seems too far in the future.'; return; }

  const amount = roundCurrency(amountRaw);

  if (editingId) {
    updateTransaction(editingId, { type, description, amount, category, date });
    editingId = null;
  } else {
    addTransaction({ id: genId(), type, description, amount, category, date });
  }

  resetTxForm();
  refreshAll();
}

function startEditTransaction(id) {
  const tx = transactions.find(t => t.id === id);
  if (!tx) return;
  editingId = id;

  document.getElementById(tx.type === 'income' ? 'typeIncome' : 'typeExpense').checked = true;
  syncCategoryOptions();
  document.getElementById('txDescription').value = tx.description;
  document.getElementById('txAmount').value       = tx.amount;
  document.getElementById('txCategory').value     = tx.category;
  document.getElementById('txDate').value         = tx.date;
  document.getElementById('txSubmitBtn').textContent = 'Save Changes';
  document.getElementById('txCancelBtn').style.display = '';
  document.getElementById('formError').textContent = '';

  // Switch to transactions tab and scroll to form
  switchTab('transactions');
  document.querySelector('.form-card').scrollIntoView({ behavior: 'smooth' });
}

/* ============================================================
   FORM HANDLING – BUDGET
   ============================================================ */

function handleBudgetSubmit(e) {
  e.preventDefault();
  const errEl    = document.getElementById('budgetFormError');
  errEl.textContent = '';

  const cat    = document.getElementById('budgetCategory').value;
  const amtRaw = parseFloat(document.getElementById('budgetAmount').value);
  const ym     = document.getElementById('budgetMonth').value;

  if (!cat)  { errEl.textContent = 'Please select a category.'; return; }
  if (isNaN(amtRaw) || amtRaw <= 0) { errEl.textContent = 'Please enter a valid positive amount.'; return; }
  if (!ym)   { errEl.textContent = 'Please select a month.'; return; }

  if (!budgets[ym]) budgets[ym] = {};
  budgets[ym][cat] = roundCurrency(amtRaw);
  saveBudgets(budgets);

  document.getElementById('budgetForm').reset();
  document.getElementById('budgetMonth').value = currentYearMonth();
  document.getElementById('viewBudgetMonth').value = ym;
  errEl.textContent = '';
  renderBudgets();
}

/* ============================================================
   DELETE MODAL
   ============================================================ */

function openDeleteModal(id) {
  pendingDelete = { type: 'transaction', id };
  document.getElementById('deleteModal').classList.add('open');
}

function openDeleteBudgetModal(key) {
  pendingDelete = { type: 'budget', key };
  document.getElementById('modalTitle').textContent = 'Remove Budget?';
  document.getElementById('deleteModal').classList.add('open');
}

function closeDeleteModal() {
  pendingDelete = null;
  document.getElementById('deleteModal').classList.remove('open');
  document.getElementById('modalTitle').textContent = 'Delete Transaction?';
}

/* ============================================================
   TAB NAVIGATION
   ============================================================ */

function switchTab(name) {
  document.querySelectorAll('.tab-panel').forEach(p => p.classList.remove('active'));
  document.querySelectorAll('.nav-btn').forEach(b => b.classList.remove('active'));
  document.getElementById('tab-' + name).classList.add('active');
  document.querySelector(`.nav-btn[data-tab="${name}"]`).classList.add('active');
  document.getElementById('mainNav').classList.remove('open');
}

/* ============================================================
   REFRESH ALL VIEWS
   ============================================================ */

function refreshAll() {
  renderDashboard();
  renderTransactionList();
  renderBudgets();
}

/* ============================================================
   EVENT WIRING
   ============================================================ */

function initEvents() {
  // Nav tabs
  document.querySelectorAll('.nav-btn').forEach(btn => {
    btn.addEventListener('click', () => switchTab(btn.dataset.tab));
  });

  // Dashboard "View all" link
  document.querySelectorAll('.link-btn[data-tab]').forEach(btn => {
    btn.addEventListener('click', () => switchTab(btn.dataset.tab));
  });

  // Hamburger
  document.getElementById('hamburger').addEventListener('click', () => {
    document.getElementById('mainNav').classList.toggle('open');
  });

  // Transaction type radio → update category options
  document.querySelectorAll('input[name="txType"]').forEach(r => {
    r.addEventListener('change', syncCategoryOptions);
  });

  // Transaction form submit
  document.getElementById('txForm').addEventListener('submit', handleTxSubmit);

  // Cancel edit
  document.getElementById('txCancelBtn').addEventListener('click', resetTxForm);

  // Transaction list – edit/delete (event delegation)
  document.getElementById('txList').addEventListener('click', e => {
    const editBtn   = e.target.closest('.edit-btn');
    const deleteBtn = e.target.closest('.delete-btn');
    if (editBtn)   startEditTransaction(editBtn.dataset.id);
    if (deleteBtn) openDeleteModal(deleteBtn.dataset.id);
  });

  // Filter controls
  ['filterType', 'filterMonth', 'filterCategory', 'searchInput'].forEach(id => {
    document.getElementById(id).addEventListener('input', renderTransactionList);
  });

  // Budget form
  document.getElementById('budgetForm').addEventListener('submit', handleBudgetSubmit);

  // Budget list – delete budget (event delegation)
  document.getElementById('budgetList').addEventListener('click', e => {
    const btn = e.target.closest('.delete-btn[data-budget-key]');
    if (btn) openDeleteBudgetModal(btn.dataset.budgetKey);
  });

  // View budget month selector
  document.getElementById('viewBudgetMonth').addEventListener('change', renderBudgets);

  // Delete modal
  document.getElementById('confirmDelete').addEventListener('click', () => {
    if (!pendingDelete) return;
    if (pendingDelete.type === 'transaction') {
      deleteTransaction(pendingDelete.id);
      if (editingId === pendingDelete.id) resetTxForm();
      refreshAll();
    } else if (pendingDelete.type === 'budget') {
      const [ym, cat] = pendingDelete.key.split('::');
      if (budgets[ym]) {
        delete budgets[ym][cat];
        if (Object.keys(budgets[ym]).length === 0) delete budgets[ym];
        saveBudgets(budgets);
      }
      renderBudgets();
    }
    closeDeleteModal();
  });

  document.getElementById('cancelDelete').addEventListener('click', closeDeleteModal);

  // Close modal on overlay click
  document.getElementById('deleteModal').addEventListener('click', e => {
    if (e.target === document.getElementById('deleteModal')) closeDeleteModal();
  });

  // Keyboard close modal
  document.addEventListener('keydown', e => {
    if (e.key === 'Escape') closeDeleteModal();
  });
}

/* ============================================================
   INIT
   ============================================================ */

function init() {
  // Set footer year
  document.getElementById('footerYear').textContent = new Date().getFullYear();

  // Default date to today
  document.getElementById('txDate').value = todayISO();
  document.getElementById('budgetMonth').value = currentYearMonth();
  document.getElementById('viewBudgetMonth').value = currentYearMonth();

  // Sync category dropdowns
  syncCategoryOptions();

  // Wire events
  initEvents();

  // Seed demo data if empty
  if (transactions.length === 0) seedDemoData();

  // Initial render
  refreshAll();
}

/* ============================================================
   DEMO DATA (first run only)
   ============================================================ */

function seedDemoData() {
  const ym = currentYearMonth();
  const [y, m] = ym.split('-').map(Number);

  const pad = n => String(n).padStart(2, '0');
  const d   = (day, mo = m) => `${y}-${pad(mo)}-${pad(day)}`;

  // Current month
  [
    { type: 'income',  description: 'Monthly Salary',   amount: 4500, category: 'Salary',           date: d(1) },
    { type: 'income',  description: 'Freelance Project', amount: 800,  category: 'Freelance',        date: d(5) },
    { type: 'expense', description: 'Rent',              amount: 1200, category: 'Housing',           date: d(2) },
    { type: 'expense', description: 'Electricity Bill',  amount: 95,   category: 'Utilities',         date: d(3) },
    { type: 'expense', description: 'Grocery Shopping',  amount: 230,  category: 'Food & Groceries',  date: d(7) },
    { type: 'expense', description: 'Netflix',           amount: 15,   category: 'Entertainment',     date: d(8) },
    { type: 'expense', description: 'Bus Pass',          amount: 60,   category: 'Transport',         date: d(4) },
    { type: 'expense', description: 'Gym Membership',    amount: 40,   category: 'Healthcare',        date: d(9) },
    { type: 'expense', description: 'Online Course',     amount: 50,   category: 'Education',         date: d(10) },
    { type: 'expense', description: 'Clothes',           amount: 120,  category: 'Shopping',          date: d(11) },
  ].forEach(t => transactions.push({ id: genId(), ...t }));

  // Previous month
  const prevM = m === 1 ? 12 : m - 1;
  const prevY = m === 1 ? y - 1 : y;
  const dp    = (day) => `${prevY}-${pad(prevM)}-${pad(day)}`;
  [
    { type: 'income',  description: 'Monthly Salary',   amount: 4500, category: 'Salary',          date: dp(1) },
    { type: 'expense', description: 'Rent',             amount: 1200, category: 'Housing',          date: dp(2) },
    { type: 'expense', description: 'Grocery Shopping', amount: 310,  category: 'Food & Groceries', date: dp(8) },
    { type: 'expense', description: 'Electricity Bill', amount: 88,   category: 'Utilities',        date: dp(4) },
    { type: 'expense', description: 'Cinema',           amount: 35,   category: 'Entertainment',    date: dp(15) },
    { type: 'expense', description: 'Bus Pass',         amount: 60,   category: 'Transport',        date: dp(3) },
  ].forEach(t => transactions.push({ id: genId(), ...t }));

  saveTransactions(transactions);

  // Seed budgets
  budgets[ym] = {
    'Housing':          1300,
    'Food & Groceries': 350,
    'Transport':        100,
    'Utilities':        120,
    'Entertainment':    80,
    'Shopping':         150,
  };
  saveBudgets(budgets);
}

/* ---- Boot ---- */
document.addEventListener('DOMContentLoaded', init);
