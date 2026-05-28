let tasksData = [];

async function loadTasks() {
  try {
    const projectId = document.getElementById("projectFilter")?.value || "";
    const url = projectId ? `/tasks?project_id=${projectId}` : "/tasks";
    const res = await API.get(url);
    if (!res.success) { 
      Toast.show("Ошибка загрузки задач", "error"); 
      return; 
    }
    tasksData = res.data;
    renderTasks(tasksData);
    await loadTaskSelects();
  } catch (error) {
    console.error("Ошибка загрузки задач:", error);
    Toast.show("Ошибка загрузки задач", "error");
  }
}

function renderTasks(tasks) {
  const tbody = document.querySelector("#tasksTable tbody");
  if (!tbody) return;
  
  if (!tasks || tasks.length === 0) {
    tbody.innerHTML = '<tr><td colspan="8" class="empty-state"><i class="fas fa-tasks"></i>Нет задач</td></tr>';
    return;
  }
  
  tbody.innerHTML = tasks.map(t => `
    <tr>
      <td><strong>${escapeHtml(t.task_name)}</strong></td>
      <td>${escapeHtml(t.project_name) || "-"}</td>
      <td>${escapeHtml(t.assigned_name) || "-"}</td>
      <td><span class="status-badge ${t.priority}">${getPriorityText(t.priority)}</span></td>
      <td>${formatDateDisplay(t.due_date) || "-"}</td>
      <td><span class="status-badge ${t.status}">${getTaskStatusText(t.status)}</span></td>
      <td>
        <div class="actions">
          <button class="action-btn" onclick="openStatusModal(${t.task_id}, '${t.status}')" title="Изменить статус"><i class="fas fa-edit"></i></button>
          <button class="action-btn delete" onclick="deleteTask(${t.task_id})" title="Удалить задачу"><i class="fas fa-trash"></i></button>
        </div>
      </td>
    </tr>
  `).join("");
}

function formatDateDisplay(dateString) {
  if (!dateString) return "";
  try {
    if (dateString.includes('T')) {
      return dateString.split('T')[0];
    }
    return dateString;
  } catch {
    return dateString;
  }
}

function getPriorityText(priority) {
  const texts = { low: "Низкий", medium: "Средний", high: "Высокий", critical: "Критический" };
  return texts[priority] || priority;
}

function getTaskStatusText(status) {
  const texts = { new: "Новая", in_progress: "В работе", testing: "Тестирование", completed: "Завершена" };
  return texts[status] || status;
}

function escapeHtml(str) {
  if (!str) return "";
  return String(str).replace(/[&<>]/g, function(m) {
    if (m === '&') return '&amp;';
    if (m === '<') return '&lt;';
    if (m === '>') return '&gt;';
    return m;
  });
}

async function loadTaskSelects() {
  try {
    const projects = await API.get("/projects");
    const employees = await API.get("/employees");
    
    const projectSelect = document.getElementById("taskProject");
    if (projectSelect && projects.success) {
      projectSelect.innerHTML = '<option value="">Выберите проект</option>' + 
        projects.data.map(p => `<option value="${p.project_id}">${escapeHtml(p.project_name)}</option>`).join("");
    }
    
    const assigneeSelect = document.getElementById("taskAssignee");
    if (assigneeSelect && employees.success) {
      assigneeSelect.innerHTML = '<option value="">Выберите исполнителя</option>' + 
        employees.data.map(e => `<option value="${e.employee_id}">${escapeHtml(e.first_name)} ${escapeHtml(e.last_name)}</option>`).join("");
    }
    
    const filterSelect = document.getElementById("projectFilter");
    if (filterSelect && projects.success) {
      filterSelect.innerHTML = '<option value="">Все проекты</option>' + 
        projects.data.map(p => `<option value="${p.project_id}">${escapeHtml(p.project_name)}</option>`).join("");
      filterSelect.onchange = loadTasks;
    }
  } catch (error) {
    console.error("Ошибка загрузки списков:", error);
  }
}

function openTaskModal() {
  const form = document.getElementById("taskForm");
  if (form) form.reset();
  
  const title = document.getElementById("taskModalTitle");
  if (title) title.innerHTML = '<i class="fas fa-plus"></i> Новая задача';
  
  const dueDate = document.getElementById("taskDueDate");
  if (dueDate) {
    dueDate.value = "";
    setDateRestriction(dueDate);
  }
  
  openModal("taskModal");
}

async function saveTask(e) {
  e.preventDefault();
  
  const dueDate = document.getElementById("taskDueDate").value;
  if (dueDate && !validateDate(dueDate)) {
    Toast.show("Дата выполнения не может быть раньше 2020 года", "error");
    return;
  }
  
  const data = {
    project_id: document.getElementById("taskProject").value || null,
    assigned_to: document.getElementById("taskAssignee").value || null,
    task_name: document.getElementById("taskName").value,
    description: document.getElementById("taskDescription").value || null,
    priority: document.getElementById("taskPriority").value,
    status: document.getElementById("taskStatus").value,
    due_date: dueDate || null,
    estimated_hours: parseFloat(document.getElementById("taskEstimatedHours").value) || null
  };
  
  const res = await API.post("/tasks", data);
  if (res.success) {
    Toast.show("Задача создана", "success");
    closeModal("taskModal");
    loadTasks();
  } else { 
    Toast.show(res.error || "Ошибка", "error"); 
  }
}

function openStatusModal(id, currentStatus) {
  document.getElementById("currentTaskId").value = id;
  document.getElementById("taskStatusSelect").value = currentStatus;
  openModal("statusModal");
}

async function updateTaskStatus() {
  const id = document.getElementById("currentTaskId").value;
  const status = document.getElementById("taskStatusSelect").value;
  const actualHours = document.getElementById("taskActualHours").value;
  
  const res = await API.put(`/tasks/${id}/status`, { status, actual_hours: actualHours || null });
  if (res.success) {
    Toast.show("Статус обновлён", "success");
    closeModal("statusModal");
    loadTasks();
  } else { 
    Toast.show(res.error || "Ошибка", "error"); 
  }
}

async function deleteTask(id) {
  if (confirm("Вы уверены, что хотите удалить эту задачу?")) {
    const res = await API.delete(`/tasks/${id}`);
    if (res.success) {
      Toast.show("Задача удалена", "success");
      loadTasks();
    } else {
      Toast.show(res.error || "Ошибка удаления", "error");
    }
  }
}

function filterTasks() {
  const activeFilter = document.querySelector("#tasksPage .filter-item.active");
  const status = activeFilter ? activeFilter.dataset.filter : "all";
  
  let filtered = [...tasksData];
  if (status !== "all") {
    filtered = filtered.filter(t => t.status === status);
  }
  
  renderTasks(filtered);
}

function setupTaskFilters() {
  const filters = document.querySelectorAll("#tasksPage .filter-item");
  filters.forEach(filter => {
    filter.addEventListener("click", function() {
      filters.forEach(f => f.classList.remove("active"));
      this.classList.add("active");
      filterTasks();
    });
  });
}

window.loadTasks = loadTasks;
window.openTaskModal = openTaskModal;
window.saveTask = saveTask;
window.openStatusModal = openStatusModal;
window.updateTaskStatus = updateTaskStatus;
window.deleteTask = deleteTask;
window.filterTasks = filterTasks;
window.setupTaskFilters = setupTaskFilters;