let employeesData = [];

async function loadEmployees() {
  const res = await API.get("/employees");
  if (!res.success) { Toast.show("Ошибка загрузки", "error"); return; }
  employeesData = res.data;
  renderEmployees(employeesData);
}

function renderEmployees(employees) {
  const tbody = document.querySelector("#employeesTable tbody");
  if (!tbody) return;
  if (!employees.length) {
    tbody.innerHTML = '<tr><td colspan="8" class="empty-state"><i class="fas fa-users"></i>Нет сотрудников</td></tr>';
    return;
  }
  tbody.innerHTML = employees.map(emp => `
    <tr>
      <td>${emp.last_name} ${emp.first_name} ${emp.patronymic || ""}</td>
      <td>${emp.position}</td>
      <td>${emp.department || "-"}</td>
      <td>${emp.email}</td>
      <td>${emp.phone || "-"}</td>
      <td>${Format.date(emp.hire_date)}</td>
      <td><span class="status-badge ${emp.is_active ? 'active' : 'inactive'}">${emp.is_active ? 'Активен' : 'Уволен'}</span></td>
      <td><div class="actions"><button class="action-btn" onclick="editEmployee(${emp.employee_id})"><i class="fas fa-edit"></i></button><button class="action-btn delete" onclick="deleteEmployee(${emp.employee_id})"><i class="fas fa-trash"></i></button></div></td>
    </tr>
  `).join("");
}

function searchEmployees() {
  const search = document.getElementById("employeeSearch")?.value.toLowerCase() || "";
  const filtered = employeesData.filter(emp => 
    emp.last_name.toLowerCase().includes(search) ||
    emp.first_name.toLowerCase().includes(search) ||
    (emp.patronymic || "").toLowerCase().includes(search) ||
    emp.position.toLowerCase().includes(search) ||
    emp.email.toLowerCase().includes(search)
  );
  renderEmployees(filtered);
}

function openEmployeeModal() {
  document.getElementById("employeeForm")?.reset();
  document.getElementById("employeeId").value = "";
  document.getElementById("employeeModalTitle").innerHTML = '<i class="fas fa-user-plus"></i> Добавить сотрудника';
  document.getElementById("isActive").value = "1";
  
  const hireDate = document.getElementById("hireDate");
  if (hireDate) setDateRestriction(hireDate);
  
  openModal("employeeModal");
}

async function saveEmployee(e) {
  e.preventDefault();
  
  const hireDate = document.getElementById("hireDate").value;
  if (hireDate && !validateDate(hireDate)) {
    Toast.show("Дата найма не может быть раньше 2020 года", "error");
    return;
  }
  
  const id = document.getElementById("employeeId").value;
  const data = {
    last_name: document.getElementById("lastName").value,
    first_name: document.getElementById("firstName").value,
    patronymic: document.getElementById("patronymic").value || null,
    position: document.getElementById("position").value,
    department: document.getElementById("department").value || null,
    email: document.getElementById("email").value,
    phone: document.getElementById("phone").value || null,
    hire_date: hireDate || null,
    is_active: parseInt(document.getElementById("isActive").value),
    login: document.getElementById("login").value,
    password: document.getElementById("password").value || "admin123"
  };
  
  const res = id ? await API.put(`/employees/${id}`, data) : await API.post("/employees", data);
  if (res.success) {
    Toast.show(id ? "Сотрудник обновлён" : "Сотрудник добавлен", "success");
    closeModal("employeeModal");
    loadEmployees();
  } else {
    Toast.show(res.error || "Ошибка", "error");
  }
}

function editEmployee(id) {
  const emp = employeesData.find(e => e.employee_id === id);
  if (!emp) return;
  
  document.getElementById("employeeId").value = emp.employee_id;
  document.getElementById("lastName").value = emp.last_name;
  document.getElementById("firstName").value = emp.first_name;
  document.getElementById("patronymic").value = emp.patronymic || "";
  document.getElementById("position").value = emp.position;
  document.getElementById("department").value = emp.department || "";
  document.getElementById("email").value = emp.email;
  document.getElementById("phone").value = emp.phone || "";
  document.getElementById("hireDate").value = emp.hire_date || "";
  document.getElementById("isActive").value = emp.is_active ? "1" : "0";
  document.getElementById("login").value = emp.login || "";
  document.getElementById("password").value = "";
  document.getElementById("employeeModalTitle").innerHTML = '<i class="fas fa-user-edit"></i> Редактировать сотрудника';
  
  const hireDate = document.getElementById("hireDate");
  if (hireDate) setDateRestriction(hireDate);
  
  openModal("employeeModal");
}

function deleteEmployee(id) {
  if (confirm("Удалить сотрудника?")) {
    API.delete(`/employees/${id}`).then(res => {
      if (res.success) { Toast.show("Сотрудник удалён", "success"); loadEmployees(); }
      else Toast.show(res.error || "Ошибка", "error");
    });
  }
}

window.loadEmployees = loadEmployees;
window.searchEmployees = searchEmployees;
window.openEmployeeModal = openEmployeeModal;
window.saveEmployee = saveEmployee;
window.editEmployee = editEmployee;
window.deleteEmployee = deleteEmployee;