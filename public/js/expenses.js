let expensesData = [];

async function loadExpenses() {
  const projectId = document.getElementById("expenseProjectFilter")?.value || "";
  const status = document.getElementById("expenseStatusFilter")?.value || "";
  let url = "/expenses";
  const params = [];
  if (projectId) params.push(`project_id=${projectId}`);
  if (status) params.push(`payment_status=${status}`);
  if (params.length) url += "?" + params.join("&");
  
  console.log("Загрузка расходов по URL:", url);
  
  const res = await API.get(url);
  if (!res.success) { 
    Toast.show("Ошибка загрузки расходов: " + (res.error || ""), "error"); 
    return; 
  }
  expensesData = res.data || [];
  console.log("Получено расходов:", expensesData.length);
  renderExpenses(expensesData);
  updateTotals(expensesData);
  await loadExpenseSelects();
}

function renderExpenses(expenses) {
  const tbody = document.querySelector("#expensesTable tbody");
  if (!tbody) return;
  if (!expenses.length) {
    tbody.innerHTML = '<tr><td colspan="7" class="empty-state"><i class="fas fa-file-invoice-dollar"></i>Нет расходов</td></tr>';
    return;
  }
  tbody.innerHTML = expenses.map(e => {
    let typeText = e.expense_type;
    if (e.expense_type === "hosting") typeText = "Хостинг";
    else if (e.expense_type === "domain") typeText = "Домен";
    else if (e.expense_type === "ssl") typeText = "SSL";
    else if (e.expense_type === "development") typeText = "Разработка";
    else if (e.expense_type === "design") typeText = "Дизайн";
    else if (e.expense_type === "other") typeText = "Другое";
    
    return `
      <tr>
        <td>${Format.date(e.expense_date)}</td>
        <td>${e.project_name || "-"}</td>
        <td>${typeText}</td>
        <td>${e.description || "-"}</td>
        <td><strong>${Format.currency(e.amount)}</strong></td>
        <td><span class="status-badge ${e.payment_status}">${e.payment_status === "paid" ? "Оплачено" : "Ожидает"}</span></td>
        <td><div class="actions"><button class="action-btn delete" onclick="deleteExpense(${e.expense_id})"><i class="fas fa-trash"></i></button></div></td>
      </tr>
    `;
  }).join("");
}

function updateTotals(expenses) {
  let total = 0;
  let paid = 0;
  let pending = 0;
  
  expenses.forEach(e => {
    const amount = parseFloat(e.amount) || 0;
    total += amount;
    if (e.payment_status === "paid") {
      paid += amount;
    } else {
      pending += amount;
    }
  });
  
  console.log("Подсчёт: total=", total, "paid=", paid, "pending=", pending);
  
  const totalEl = document.getElementById("totalAmount");
  const paidEl = document.getElementById("paidAmount");
  const pendingEl = document.getElementById("pendingAmount");
  
  if (totalEl) totalEl.textContent = Format.currency(total);
  if (paidEl) paidEl.textContent = Format.currency(paid);
  if (pendingEl) pendingEl.textContent = Format.currency(pending);
}

async function loadExpenseSelects() {
  const projects = await API.get("/projects");
  const projectSelect = document.getElementById("expenseProject");
  if (projectSelect && projects.success) {
    projectSelect.innerHTML = '<option value="">Выберите проект</option>' + 
      projects.data.map(p => `<option value="${p.project_id}">${escapeHtml(p.project_name)}</option>`).join("");
  }
  const filterSelect = document.getElementById("expenseProjectFilter");
  if (filterSelect && projects.success) {
    filterSelect.innerHTML = '<option value="">Все проекты</option>' + 
      projects.data.map(p => `<option value="${p.project_id}">${escapeHtml(p.project_name)}</option>`).join("");
    filterSelect.onchange = loadExpenses;
  }
  const statusFilter = document.getElementById("expenseStatusFilter");
  if (statusFilter) statusFilter.onchange = loadExpenses;
}

function escapeHtml(str) {
  if (!str) return "";
  return str.replace(/[&<>]/g, function(m) {
    if (m === '&') return '&amp;';
    if (m === '<') return '&lt;';
    if (m === '>') return '&gt;';
    return m;
  });
}

function openExpenseModal() {
  document.getElementById("expenseForm")?.reset();
  const today = new Date().toISOString().split("T")[0];
  document.getElementById("expenseDate").value = today;
  
  const expenseDate = document.getElementById("expenseDate");
  if (expenseDate) setDateRestriction(expenseDate);
  
  openModal("expenseModal");
}

async function saveExpense(e) {
  e.preventDefault();
  
  const expenseDate = document.getElementById("expenseDate").value;
  if (expenseDate && !validateDate(expenseDate)) {
    Toast.show("Дата расхода не может быть раньше 2020 года", "error");
    return;
  }
  
  const data = {
    project_id: document.getElementById("expenseProject").value,
    expense_type: document.getElementById("expenseType").value,
    amount: parseFloat(document.getElementById("expenseAmount").value),
    expense_date: expenseDate || null,
    description: document.getElementById("expenseDescription").value || null,
    paid_by: null,
    payment_status: document.getElementById("expensePaymentStatus").value,
    invoice_number: document.getElementById("expenseInvoiceNumber").value || null
  };
  
  if (!data.project_id) { Toast.show("Выберите проект", "error"); return; }
  if (!data.expense_type) { Toast.show("Выберите тип расхода", "error"); return; }
  if (!data.amount || data.amount <= 0) { Toast.show("Введите корректную сумму", "error"); return; }
  
  const res = await API.post("/expenses", data);
  if (res.success) {
    Toast.show("Расход добавлен", "success");
    closeModal("expenseModal");
    loadExpenses();
  } else { 
    Toast.show(res.error || "Ошибка", "error"); 
  }
}

function deleteExpense(id) {
  if (confirm("Удалить расход?")) {
    API.delete(`/expenses/${id}`).then(res => {
      if (res.success) { 
        Toast.show("Расход удалён", "success"); 
        loadExpenses();
      } else { 
        Toast.show(res.error || "Ошибка", "error"); 
      }
    });
  }
}

window.loadExpenses = loadExpenses;
window.openExpenseModal = openExpenseModal;
window.saveExpense = saveExpense;
window.deleteExpense = deleteExpense;