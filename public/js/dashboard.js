async function loadDashboard() {
  try {
    const stats = await API.get("/dashboard/stats");
    if (stats.success) {
      document.getElementById("activeProjects").textContent = stats.data.activeProjects;
      document.getElementById("totalProjects").textContent = stats.data.totalProjects;
      document.getElementById("totalCustomers").textContent = stats.data.totalCustomers;
      document.getElementById("totalEmployees").textContent = stats.data.totalEmployees;
      document.getElementById("activeEmployees").textContent = stats.data.activeEmployees;
      document.getElementById("pendingTasks").textContent = stats.data.pendingTasks;
      document.getElementById("completedTasks").textContent = stats.data.completedTasks;
      document.getElementById("totalExpenses").textContent = Format.currency(stats.data.totalExpenses);
      document.getElementById("paidExpenses").textContent = Format.currency(stats.data.paidExpenses);
    }
    await loadRecentProjects();
    await loadEmployeesList();
    await loadRecentTasks();
  } catch (err) { Toast.show("Ошибка загрузки", "error"); }
}

async function loadRecentProjects() {
  const projects = await API.get("/active-projects");
  const tbody = document.querySelector("#recentProjectsTable tbody");
  if (!tbody) return;
  if (!projects.success || !projects.data.length) {
    tbody.innerHTML = '<tr><td colspan="4" class="empty-state">Нет активных проектов</td></tr>';
    return;
  }
  tbody.innerHTML = projects.data.slice(0, 5).map(p => `
    <tr>
      <td><strong>${p.project_name}</strong></td>
      <td>${p.company_name || "-"}</td>
      <td><span class="status-badge ${p.status}">${p.status === "in_progress" ? "В работе" : "План"}</span></td>
      <td><button class="action-btn" onclick="window.location.href='/projects.html'"><i class="fas fa-arrow-right"></i></button></td>
    </tr>
  `).join("");
}

async function loadEmployeesList() {
  const employees = await API.get("/employees");
  const tbody = document.querySelector("#employeesTable tbody");
  if (!tbody) return;
  if (!employees.success || !employees.data.length) {
    tbody.innerHTML = '<tr><td colspan="3" class="empty-state">Нет сотрудников</td></tr>';
    return;
  }
  tbody.innerHTML = employees.data.map(e => `
    <tr>
      <td><strong>${e.last_name} ${e.first_name}</strong></td>
      <td>${e.position}</td>
      <td>${e.department || "-"}</td>
    </tr>
  `).join("");
}

async function loadRecentTasks() {
  const tasks = await API.get("/tasks");
  const tbody = document.querySelector("#recentTasksTable tbody");
  if (!tbody) return;
  if (!tasks.success || !tasks.data.length) {
    tbody.innerHTML = '<tr><td colspan="4" class="empty-state">Нет задач</td></tr>';
    return;
  }
  tbody.innerHTML = tasks.data.slice(0, 5).map(t => `
    <tr>
      <td>${t.task_name}</td>
      <td>${t.project_name || "-"}</td>
      <td><span class="status-badge ${t.status}">${t.status === "in_progress" ? "В работе" : t.status === "completed" ? "Завершена" : "Новая"}</span></td>
      <td><button class="action-btn" onclick="window.location.href='/tasks.html'"><i class="fas fa-arrow-right"></i></button></td>
    </tr>
  `).join("");
}

window.loadDashboard = loadDashboard;