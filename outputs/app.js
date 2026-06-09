const categories = [
  { id: "food", name: "🍙 食費", color: "#ff8cb6" },
  { id: "dining", name: "🍜 外食費", color: "#ffc98b" },
  { id: "daily", name: "🧴 日用品", color: "#9be5c2" },
  { id: "transport", name: "🚃 交通費", color: "#7cd7ea" },
  { id: "clothes", name: "👗 衣服", color: "#bda7ff" },
  { id: "social", name: "🎁 交際費", color: "#ffe77a" },
  { id: "hobby", name: "🎮 趣味", color: "#4a8ee8" },
  { id: "medical", name: "🏥 医療費", color: "#ff9aa2" },
  { id: "misc", name: "🧸 雑費", color: "#a7d8ff" },
];

if ("serviceWorker" in navigator) {
  window.addEventListener("load", () => {
    navigator.serviceWorker.register("./sw.js").catch(() => {});
  });
}

const appPassword = "joji2026";
const storageKey = "girl-money-book-expenses";
const previousStorageKey = "penguin-money-book-expenses";
const formatter = new Intl.NumberFormat("ja-JP", {
  style: "currency",
  currency: "JPY",
  maximumFractionDigits: 0,
});

const form = document.querySelector("#expenseForm");
const authForm = document.querySelector("#authForm");
const authScreen = document.querySelector("#authScreen");
const passwordInput = document.querySelector("#passwordInput");
const unlockButton = document.querySelector("#unlockButton");
const dateInput = document.querySelector("#dateInput");
const categoryInput = document.querySelector("#categoryInput");
const memoInput = document.querySelector("#memoInput");
const amountInput = document.querySelector("#amountInput");
const scopeInput = document.querySelector("#scopeInput");
const monthInput = document.querySelector("#monthInput");
const categoryList = document.querySelector("#categoryList");
const expenseList = document.querySelector("#expenseList");
const calendarGrid = document.querySelector("#calendarGrid");
const totalAmount = document.querySelector("#totalAmount");
const totalLabel = document.querySelector("#totalLabel");
const entryCount = document.querySelector("#entryCount");
const topCategory = document.querySelector("#topCategory");
const emptyState = document.querySelector("#emptyState");

let expenses = loadExpenses();

function unlockApp() {
  if (passwordInput.value.trim() !== appPassword) {
    window.alert("パスワードが間違っています");
    passwordInput.select();
    return;
  }

  authScreen.remove();
  document.body.classList.remove("auth-locked");
}

authForm.addEventListener("submit", (event) => {
  event.preventDefault();
  unlockApp();
});

unlockButton.addEventListener("click", unlockApp);
passwordInput.focus();

function loadExpenses() {
  try {
    const savedExpenses = JSON.parse(localStorage.getItem(storageKey) ?? localStorage.getItem(previousStorageKey));
    return Array.isArray(savedExpenses) ? savedExpenses : [];
  } catch {
    return [];
  }
}

function saveExpenses() {
  localStorage.setItem(storageKey, JSON.stringify(expenses));
}

function createId() {
  return crypto.randomUUID ? crypto.randomUUID() : `${Date.now()}-${Math.random()}`;
}

function setToday() {
  const today = new Date().toISOString().slice(0, 10);
  dateInput.value = today;
  if (!monthInput.value) monthInput.value = today.slice(0, 7);
}

function getVisibleExpenses() {
  if (scopeInput.value === "all") return expenses;
  return expenses.filter((expense) => expense.date?.startsWith(monthInput.value));
}

function renderCategoryOptions() {
  categoryInput.innerHTML = categories
    .map((category) => `<option value="${category.id}">${category.name}</option>`)
    .join("");
}

function getCategory(categoryId) {
  return categories.find((category) => category.id === categoryId) ?? {
    id: "unknown",
    name: "未分類",
    color: "#dfe8f7",
  };
}

function calculateTotals(visibleExpenses) {
  return categories.map((category) => {
    const amount = visibleExpenses
      .filter((expense) => expense.categoryId === category.id)
      .reduce((sum, expense) => sum + expense.amount, 0);

    return { ...category, amount };
  });
}

function renderSummary(totals, visibleExpenses) {
  const total = totals.reduce((sum, category) => sum + category.amount, 0);
  const top = totals.reduce((best, category) => (category.amount > best.amount ? category : best), {
    name: "-",
    amount: 0,
  });

  totalLabel.textContent = scopeInput.value === "all" ? "💰 全期間の合計支出" : "💰 選択月の合計支出";
  totalAmount.textContent = formatter.format(total);
  entryCount.textContent = `${visibleExpenses.length}件`;
  topCategory.textContent = top.amount > 0 ? top.name : "-";
}

function renderCategories(totals) {
  const maxAmount = Math.max(...totals.map((category) => category.amount), 1);

  categoryList.innerHTML = totals
    .map((category) => {
      const width = Math.round((category.amount / maxAmount) * 100);
      return `
        <div class="category-row" style="--bar-color: ${category.color}">
          <div class="category-name">${category.name}</div>
          <div class="meter" aria-label="${category.name} ${formatter.format(category.amount)}">
            <span style="width: ${width}%"></span>
          </div>
          <div class="category-amount">${formatter.format(category.amount)}</div>
        </div>
      `;
    })
    .join("");
}

function renderExpenses(visibleExpenses) {
  emptyState.hidden = visibleExpenses.length > 0;
  expenseList.innerHTML = visibleExpenses
    .slice()
    .sort((a, b) => `${b.date}-${b.createdAt}`.localeCompare(`${a.date}-${a.createdAt}`))
    .map((expense) => {
      const category = getCategory(expense.categoryId);
      return `
        <li class="expense-item">
          <div>
            <div class="item-title">
              <span class="tag" style="background: ${category.color}33">${category.name}</span>
              <span class="memo">${escapeHtml(expense.memo)}</span>
            </div>
            <div class="item-meta">${expense.date}</div>
          </div>
          <div class="amount">${formatter.format(expense.amount)}</div>
          <button class="delete-button" type="button" data-id="${expense.id}" aria-label="削除">×</button>
        </li>
      `;
    })
    .join("");
}

function renderCalendar() {
  const [year, month] = monthInput.value.split("-").map(Number);
  const firstDay = new Date(year, month - 1, 1);
  const daysInMonth = new Date(year, month, 0).getDate();
  const startOffset = firstDay.getDay();
  const expensesByDay = new Map();

  expenses
    .filter((expense) => expense.date?.startsWith(monthInput.value))
    .forEach((expense) => {
      const day = Number(expense.date.slice(8, 10));
      expensesByDay.set(day, [...(expensesByDay.get(day) ?? []), expense]);
    });

  const cells = [];
  for (let index = 0; index < startOffset; index += 1) {
    cells.push('<div class="calendar-day is-empty" aria-hidden="true"></div>');
  }

  for (let day = 1; day <= daysInMonth; day += 1) {
    const dayExpenses = expensesByDay.get(day) ?? [];
    const amount = dayExpenses.reduce((sum, expense) => sum + expense.amount, 0);
    const detailHtml =
      amount > 0
        ? `
          <div class="calendar-detail" role="dialog" aria-label="${day}日の支出詳細">
            <strong>${day}日 ${formatter.format(amount)}</strong>
            <ul>
              ${dayExpenses
                .map((expense) => {
                  const category = getCategory(expense.categoryId);
                  return `
                    <li>
                      <span>${category.name} ${escapeHtml(expense.memo)}</span>
                      <em>${formatter.format(expense.amount)}</em>
                    </li>
                  `;
                })
                .join("")}
            </ul>
          </div>
        `
        : "";
    cells.push(`
      <div class="calendar-day ${amount > 0 ? "has-expense" : ""}" data-calendar-day="${day}">
        <span class="calendar-date">${day}</span>
        <span class="calendar-amount">${amount > 0 ? formatter.format(amount) : ""}</span>
        ${detailHtml}
      </div>
    `);
  }

  calendarGrid.innerHTML = cells.join("");
}

calendarGrid.addEventListener("click", (event) => {
  const day = event.target.closest(".calendar-day.has-expense");
  if (!day) return;

  calendarGrid.querySelectorAll(".calendar-day.is-open").forEach((openDay) => {
    if (openDay !== day) openDay.classList.remove("is-open");
  });
  day.classList.toggle("is-open");
});

document.addEventListener("click", (event) => {
  if (event.target.closest(".calendar-day.has-expense")) return;
  calendarGrid.querySelectorAll(".calendar-day.is-open").forEach((day) => day.classList.remove("is-open"));
});

function render() {
  monthInput.disabled = scopeInput.value === "all";
  const visibleExpenses = getVisibleExpenses();
  const totals = calculateTotals(visibleExpenses);
  renderSummary(totals, visibleExpenses);
  renderCategories(totals);
  renderExpenses(visibleExpenses);
  renderCalendar();
}

function escapeHtml(value) {
  const div = document.createElement("div");
  div.textContent = value;
  return div.innerHTML;
}

form.addEventListener("submit", (event) => {
  event.preventDefault();

  const amount = Number(amountInput.value);
  const memo = memoInput.value.trim();
  if (!Number.isFinite(amount) || amount <= 0 || memo.length === 0) return;

  expenses.push({
    id: createId(),
    date: dateInput.value,
    categoryId: categoryInput.value,
    memo,
    amount: Math.round(amount),
    createdAt: Date.now(),
  });

  monthInput.value = dateInput.value.slice(0, 7);
  saveExpenses();
  form.reset();
  setToday();
  render();
  memoInput.focus();
});

expenseList.addEventListener("click", (event) => {
  const button = event.target.closest("[data-id]");
  if (!button) return;

  const confirmed = window.confirm("本当に消してよろしいですか？");
  if (!confirmed) return;

  expenses = expenses.filter((expense) => expense.id !== button.dataset.id);
  saveExpenses();
  render();
});

monthInput.addEventListener("change", render);
scopeInput.addEventListener("change", render);

renderCategoryOptions();
setToday();
render();
