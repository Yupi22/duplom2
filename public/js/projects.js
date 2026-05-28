let projectsData = [];

async function loadProjects() {
  try {
    const res = await API.get("/projects");
    if (!res.success) { 
      Toast.show("Ошибка загрузки проектов", "error"); 
      return; 
    }
    projectsData = res.data;
    
    // Загружаем данные о бюджете для каждого проекта
    for (let i = 0; i < projectsData.length; i++) {
      const budgetStats = await API.get(`/projects/${projectsData[i].project_id}/budget-stats`);
      if (budgetStats.success) {
        projectsData[i].spent = budgetStats.data.spent;
        projectsData[i].remaining = budgetStats.data.remaining;
      } else {
        projectsData[i].spent = 0;
        projectsData[i].remaining = projectsData[i].budget || 0;
      }
    }
    
    renderProjects(projectsData);
    await loadProjectSelects();
  } catch (error) {
    console.error("Ошибка загрузки проектов:", error);
    Toast.show("Ошибка загрузки проектов", "error");
  }
}

function renderProjects(projects) {
  const tbody = document.querySelector("#projectsTable tbody");
  if (!tbody) {
    console.error("Таблица projectsTable не найдена");
    return;
  }
  
  if (!projects || projects.length === 0) {
    tbody.innerHTML = '<tr><td colspan="9" class="empty-state"><i class="fas fa-folder-open"></i>Нет проектов</td></tr>';
    return;
  }
  
  tbody.innerHTML = projects.map(p => {
    const remainingClass = p.remaining < 0 ? 'negative' : 'positive';
    return `
      <tr>
        <td><strong>${escapeHtml(p.project_name)}</strong></td>
        <td>${escapeHtml(p.company_name) || "-"}</td>
        <td>${escapeHtml(p.manager_name) || "-"}</td>
        <td>${formatDateInput(p.start_date)}</td>
        <td>${formatDateInput(p.end_date) || "-"}</td>
        <td>${Format.currency(p.budget)}</td>
        <td>${Format.currency(p.spent || 0)}</td>
        <td class="budget-remaining ${remainingClass}">${Format.currency(p.remaining)}</td>
        <td><span class="status-badge ${p.status}">${getStatusText(p.status)}</span></td>
        <td>
          <div class="actions">
            <button class="action-btn" onclick="editProject(${p.project_id})" title="Редактировать"><i class="fas fa-edit"></i></button>
            <button class="action-btn delete" onclick="deleteProject(${p.project_id})" title="Удалить"><i class="fas fa-trash"></i></button>
          </div>
        </td>
      </tr>
    `;
  }).join("");
}

function formatDateInput(dateString) {
  if (!dateString) return "-";
  try {
    // Если дата в формате ISO с T, берем только первую часть
    if (dateString.includes('T')) {
      return dateString.split('T')[0];
    }
    return dateString;
  } catch (error) {
    return dateString;
  }
}

function getStatusText(status) {
  const statuses = {
    planned: "План",
    in_progress: "В работе",
    completed: "Завершён",
    on_hold: "Приостановлен",
    cancelled: "Отменён"
  };
  return statuses[status] || status;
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

async function loadProjectSelects() {
  try {
    const customers = await API.get("/customers");
    const employees = await API.get("/employees");
    
    const customerSelect = document.getElementById("projectCustomer");
    if (customerSelect && customers.success) {
      customerSelect.innerHTML = '<option value="">Выберите клиента</option>' + 
        customers.data.map(c => `<option value="${c.customer_id}">${escapeHtml(c.company_name)}</option>`).join("");
    }
    
    const managerSelect = document.getElementById("projectManager");
    if (managerSelect && employees.success) {
      managerSelect.innerHTML = '<option value="">Выберите менеджера</option>' + 
        employees.data.map(e => `<option value="${e.employee_id}">${escapeHtml(e.first_name)} ${escapeHtml(e.last_name)}</option>`).join("");
    }
  } catch (error) {
    console.error("Ошибка загрузки списков:", error);
  }
}

function openProjectModal() {
  try {
    const form = document.getElementById("projectForm");
    if (form) form.reset();
    
    const idField = document.getElementById("projectId");
    if (idField) idField.value = "";
    
    const title = document.getElementById("projectModalTitle");
    if (title) title.innerHTML = '<i class="fas fa-plus"></i> Добавить проект';
    
    // Очищаем поля дат
    const startDate = document.getElementById("projectStartDate");
    const endDate = document.getElementById("projectEndDate");
    if (startDate) startDate.value = "";
    if (endDate) endDate.value = "";
    
    // Устанавливаем ограничения на даты
    if (startDate) setDateRestriction(startDate);
    if (endDate) setDateRestriction(endDate);
    
    openModal("projectModal");
  } catch (error) {
    console.error("Ошибка открытия модалки:", error);
    Toast.show("Ошибка открытия формы", "error");
  }
}

async function saveProject(e) {
  e.preventDefault();
  
  try {
    const id = document.getElementById("projectId").value;
    
    const startDate = document.getElementById("projectStartDate").value;
    const endDate = document.getElementById("projectEndDate").value;
    
    if (startDate && !validateDate(startDate)) {
      Toast.show("Дата начала не может быть раньше 2020 года", "error");
      return;
    }
    if (endDate && !validateDate(endDate)) {
      Toast.show("Дата окончания не может быть раньше 2020 года", "error");
      return;
    }
    
    const data = {
      project_name: document.getElementById("projectName").value,
      customer_id: document.getElementById("projectCustomer").value || null,
      project_manager_id: document.getElementById("projectManager").value || null,
      start_date: startDate || null,
      end_date: endDate || null,
      status: document.getElementById("projectStatus").value,
      budget: parseFloat(document.getElementById("projectBudget").value) || null,
      description: document.getElementById("projectDescription").value || null
    };
    
    const res = id ? await API.put(`/projects/${id}`, data) : await API.post("/projects", data);
    
    if (res.success) {
      Toast.show(id ? "Проект обновлён" : "Проект создан", "success");
      closeModal("projectModal");
      loadProjects();
    } else {
      Toast.show(res.error || "Ошибка сохранения", "error");
    }
  } catch (error) {
    console.error("Ошибка сохранения:", error);
    Toast.show("Ошибка сохранения проекта", "error");
  }
}

function editProject(id) {
  try {
    const project = projectsData.find(p => p.project_id === id);
    if (!project) {
      Toast.show("Проект не найден", "error");
      return;
    }
    
    // Заполняем поля формы
    const idField = document.getElementById("projectId");
    const nameField = document.getElementById("projectName");
    const customerField = document.getElementById("projectCustomer");
    const managerField = document.getElementById("projectManager");
    const startDateField = document.getElementById("projectStartDate");
    const endDateField = document.getElementById("projectEndDate");
    const statusField = document.getElementById("projectStatus");
    const budgetField = document.getElementById("projectBudget");
    const descField = document.getElementById("projectDescription");
    const titleField = document.getElementById("projectModalTitle");
    
    if (idField) idField.value = project.project_id;
    if (nameField) nameField.value = project.project_name || "";
    if (customerField) customerField.value = project.customer_id || "";
    if (managerField) managerField.value = project.project_manager_id || "";
    if (startDateField) startDateField.value = formatDateForInput(project.start_date);
    if (endDateField) endDateField.value = formatDateForInput(project.end_date);
    if (statusField) statusField.value = project.status || "planned";
    if (budgetField) budgetField.value = project.budget || "";
    if (descField) descField.value = project.description || "";
    if (titleField) titleField.innerHTML = '<i class="fas fa-edit"></i> Редактировать проект';
    
    // Устанавливаем ограничения на даты
    if (startDateField) setDateRestriction(startDateField);
    if (endDateField) setDateRestriction(endDateField);
    
    openModal("projectModal");
  } catch (error) {
    console.error("Ошибка редактирования:", error);
    Toast.show("Ошибка открытия формы редактирования", "error");
  }
}

function formatDateForInput(dateString) {
  if (!dateString) return "";
  try {
    // Если дата в формате ISO с T, берем только первую часть
    if (dateString.includes('T')) {
      return dateString.split('T')[0];
    }
    return dateString;
  } catch (error) {
    return "";
  }
}

function deleteProject(id) {
  if (confirm("Удалить проект? Все связанные задачи и расходы также будут удалены.")) {
    API.delete(`/projects/${id}`).then(res => {
      if (res.success) { 
        Toast.show("Проект удалён", "success"); 
        loadProjects(); 
      } else {
        Toast.show(res.error || "Ошибка удаления", "error");
      }
    });
  }
}

function filterProjects() {
  const activeFilter = document.querySelector(".filter-item.active");
  const status = activeFilter ? activeFilter.dataset.filter : "all";
  const search = document.getElementById("projectSearch")?.value.toLowerCase() || "";
  
  let filtered = [...projectsData];
  
  if (status !== "all") {
    filtered = filtered.filter(p => p.status === status);
  }
  if (search) {
    filtered = filtered.filter(p => 
      (p.project_name || "").toLowerCase().includes(search) || 
      (p.company_name || "").toLowerCase().includes(search)
    );
  }
  
  renderProjects(filtered);
}

function setupProjectFilters() {
  const filters = document.querySelectorAll("#projectsPage .filter-item");
  filters.forEach(filter => {
    filter.addEventListener("click", function() {
      filters.forEach(f => f.classList.remove("active"));
      this.classList.add("active");
      filterProjects();
    });
  });
  
  const searchInput = document.getElementById("projectSearch");
  if (searchInput) {
    searchInput.addEventListener("keyup", filterProjects);
  }
}

// Экспортируем функции в глобальную область
window.loadProjects = loadProjects;
window.openProjectModal = openProjectModal;
window.saveProject = saveProject;
window.editProject = editProject;
window.deleteProject = deleteProject;
window.filterProjects = filterProjects;
window.setupProjectFilters = setupProjectFilters;