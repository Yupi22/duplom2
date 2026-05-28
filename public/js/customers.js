let customersData = [];

async function loadCustomers() {
  try {
    const res = await API.get("/customers");
    if (!res.success) { 
      Toast.show("Ошибка загрузки клиентов", "error"); 
      return; 
    }
    customersData = res.data;
    renderCustomers(customersData);
  } catch (error) {
    console.error("Ошибка загрузки клиентов:", error);
    Toast.show("Ошибка загрузки клиентов", "error");
  }
}

function renderCustomers(customers) {
  const tbody = document.querySelector("#customersTable tbody");
  if (!tbody) return;
  
  if (!customers || customers.length === 0) {
    tbody.innerHTML = '<tr><td colspan="5" class="empty-state"><i class="fas fa-users"></i>Нет клиентов</td></tr>';
    return;
  }
  
  tbody.innerHTML = customers.map(c => `
    <tr>
      <td><strong>${escapeHtml(c.company_name)}</strong></td>
      <td>${escapeHtml(c.contact_person) || "-"}</td>
      <td>${escapeHtml(c.email) || "-"}</td>
      <td>${escapeHtml(c.phone) || "-"}</td>
      <td>
        <div class="actions">
          <button class="action-btn" onclick="editCustomer(${c.customer_id})" title="Редактировать"><i class="fas fa-edit"></i></button>
          <button class="action-btn delete" onclick="deleteCustomer(${c.customer_id})" title="Удалить"><i class="fas fa-trash"></i></button>
        </div>
      </td>
    </tr>
  `).join("");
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

function searchCustomers() {
  const search = document.getElementById("customerSearch")?.value.toLowerCase() || "";
  const filtered = customersData.filter(c => 
    (c.company_name || "").toLowerCase().includes(search) || 
    (c.contact_person || "").toLowerCase().includes(search) ||
    (c.email || "").toLowerCase().includes(search)
  );
  renderCustomers(filtered);
}

function openCustomerModal() {
  const form = document.getElementById("customerForm");
  if (form) form.reset();
  
  const idField = document.getElementById("customerId");
  if (idField) idField.value = "";
  
  const title = document.getElementById("customerModalTitle");
  if (title) title.innerHTML = '<i class="fas fa-user-plus"></i> Добавить клиента';
  
  openModal("customerModal");
}

async function saveCustomer(e) {
  e.preventDefault();
  
  const id = document.getElementById("customerId").value;
  const data = {
    company_name: document.getElementById("customerCompany").value,
    contact_person: document.getElementById("customerContact").value || null,
    email: document.getElementById("customerEmail").value || null,
    phone: document.getElementById("customerPhone").value || null,
    address: document.getElementById("customerAddress").value || null,
    inn: document.getElementById("customerINN").value || null,
    kpp: document.getElementById("customerKPP").value || null,
    ogrn: document.getElementById("customerOGRN").value || null
  };
  
  const res = id ? await API.put(`/customers/${id}`, data) : await API.post("/customers", data);
  if (res.success) {
    Toast.show(id ? "Клиент обновлён" : "Клиент создан", "success");
    closeModal("customerModal");
    loadCustomers();
  } else {
    Toast.show(res.error || "Ошибка", "error");
  }
}

function editCustomer(id) {
  const customer = customersData.find(c => c.customer_id === id);
  if (!customer) {
    Toast.show("Клиент не найден", "error");
    return;
  }
  
  document.getElementById("customerId").value = customer.customer_id;
  document.getElementById("customerCompany").value = customer.company_name || "";
  document.getElementById("customerContact").value = customer.contact_person || "";
  document.getElementById("customerEmail").value = customer.email || "";
  document.getElementById("customerPhone").value = customer.phone || "";
  document.getElementById("customerAddress").value = customer.address || "";
  document.getElementById("customerINN").value = customer.inn || "";
  document.getElementById("customerKPP").value = customer.kpp || "";
  document.getElementById("customerOGRN").value = customer.ogrn || "";
  
  const title = document.getElementById("customerModalTitle");
  if (title) title.innerHTML = '<i class="fas fa-user-edit"></i> Редактировать клиента';
  
  openModal("customerModal");
}

function deleteCustomer(id) {
  if (confirm("Удалить клиента? Убедитесь, что у него нет проектов.")) {
    API.delete(`/customers/${id}`).then(res => {
      if (res.success) { 
        Toast.show("Клиент удалён", "success"); 
        loadCustomers(); 
      } else {
        Toast.show(res.error || "Ошибка", "error");
      }
    });
  }
}

window.loadCustomers = loadCustomers;
window.searchCustomers = searchCustomers;
window.openCustomerModal = openCustomerModal;
window.saveCustomer = saveCustomer;
window.editCustomer = editCustomer;
window.deleteCustomer = deleteCustomer;