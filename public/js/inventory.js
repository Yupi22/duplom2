let inventoryData = [];

async function loadInventory() {
  const statusFilter = document.getElementById("inventoryStatusFilter")?.value || "";
  const typeFilter = document.getElementById("inventoryTypeFilter")?.value || "";
  
  let url = "/inventory";
  const params = [];
  if (statusFilter) params.push(`status=${statusFilter}`);
  if (typeFilter) params.push(`item_type=${typeFilter}`);
  if (params.length) url += "?" + params.join("&");
  
  const res = await API.get(url);
  if (!res.success) { Toast.show("Ошибка загрузки", "error"); return; }
  inventoryData = res.data;
  renderInventory(inventoryData);
  updateStats(inventoryData);
  await loadEmployeesForInventory();
}

function renderInventory(items) {
  const tbody = document.querySelector("#inventoryTable tbody");
  if (!tbody) return;
  
  if (!items.length) {
    tbody.innerHTML = '<tr><td colspan="9" class="empty-state"><i class="fas fa-boxes"></i>Нет предметов инвентаризации</td></tr>';
    return;
  }
  
  tbody.innerHTML = items.map(item => {
    const typeText = getTypeText(item.item_type);
    const statusText = getStatusText(item.status);
    const conditionText = getConditionText(item.condition);
    const assignedName = item.assigned_name || "Не назначен";
    const brandModel = `${item.brand || ""} ${item.model || ""}`.trim() || "-";
    const location = `${item.location || ""} ${item.room_number ? `(каб. ${item.room_number})` : ""}`.trim() || "-";
    
    return `
      <tr>
        <td><strong>${item.inventory_number}</strong></td>
        <td>${item.item_name}</td>
        <td><span class="status-badge">${typeText}</span></td>
        <td>${brandModel}</td>
        <td>${location}</td>
        <td>${assignedName}</td>
        <td><span class="status-badge ${item.status}">${statusText}</span></td>
        <td><span class="status-badge ${item.condition}">${conditionText}</span></td>
        <td><div class="actions">
          <button class="action-btn" onclick="editInventory(${item.inventory_id})"><i class="fas fa-edit"></i></button>
          <button class="action-btn delete" onclick="deleteInventory(${item.inventory_id})"><i class="fas fa-trash"></i></button>
        </div></td>
      </tr>
    `;
  }).join("");
}

function getTypeText(type) {
  const types = { printer: "Принтер", computer: "Компьютер", monitor: "Монитор", chair: "Стул", table: "Стол переговорный", desk: "Письменный стол", lamp: "Лампа", phone: "Телефон", other: "Прочее" };
  return types[type] || type;
}

function getStatusText(status) {
  const statuses = { in_use: "В использовании", in_stock: "На складе", repair: "В ремонте", written_off: "Списано" };
  return statuses[status] || status;
}

function getConditionText(condition) {
  const conditions = { excellent: "Отличное", good: "Хорошее", satisfactory: "Удовлетворительное", poor: "Плохое" };
  return conditions[condition] || condition;
}

function updateStats(items) {
  document.getElementById("statTotal").textContent = items.length;
  document.getElementById("statInUse").textContent = items.filter(i => i.status === "in_use").length;
  document.getElementById("statInStock").textContent = items.filter(i => i.status === "in_stock").length;
  document.getElementById("statRepair").textContent = items.filter(i => i.status === "repair").length;
  document.getElementById("statWrittenOff").textContent = items.filter(i => i.status === "written_off").length;
}

async function loadEmployeesForInventory() {
  const res = await API.get("/employees");
  const select = document.getElementById("assignedTo");
  if (!select) return;
  if (res.success && res.data) {
    select.innerHTML = '<option value="">Не назначен</option>' + res.data.map(e => `<option value="${e.employee_id}">${e.last_name} ${e.first_name} (${e.position})</option>`).join("");
  }
}

function searchInventory() {
  const search = document.getElementById("inventorySearch")?.value.toLowerCase() || "";
  const filtered = inventoryData.filter(item => 
    item.item_name.toLowerCase().includes(search) ||
    (item.inventory_number || "").toLowerCase().includes(search) ||
    (item.brand || "").toLowerCase().includes(search) ||
    (item.model || "").toLowerCase().includes(search)
  );
  renderInventory(filtered);
}

function openInventoryModal() {
  document.getElementById("inventoryForm")?.reset();
  document.getElementById("inventoryId").value = "";
  document.getElementById("inventoryModalTitle").innerHTML = '<i class="fas fa-plus"></i> Добавить предмет';
  document.getElementById("invNumber").value = "INV-" + String(Date.now()).slice(-6);
  openModal("inventoryModal");
}

async function saveInventory(e) {
  e.preventDefault();
  const id = document.getElementById("inventoryId").value;
  const data = {
    inventory_number: document.getElementById("invNumber").value,
    item_name: document.getElementById("itemName").value,
    item_type: document.getElementById("itemType").value,
    brand: document.getElementById("brand").value || null,
    model: document.getElementById("model").value || null,
    serial_number: document.getElementById("serialNumber").value || null,
    location: document.getElementById("location").value || null,
    room_number: document.getElementById("roomNumber").value || null,
    assigned_to: document.getElementById("assignedTo").value || null,
    purchase_date: document.getElementById("purchaseDate").value || null,
    purchase_price: parseFloat(document.getElementById("purchasePrice").value) || null,
    status: document.getElementById("status").value,
    condition: document.getElementById("condition").value,
    description: document.getElementById("description").value || null
  };
  
  const res = id ? await API.put(`/inventory/${id}`, data) : await API.post("/inventory", data);
  if (res.success) {
    Toast.show(id ? "Предмет обновлён" : "Предмет добавлен", "success");
    closeModal("inventoryModal");
    loadInventory();
  } else {
    Toast.show(res.error || "Ошибка сохранения", "error");
  }
}

async function editInventory(id) {
  const item = inventoryData.find(i => i.inventory_id === id);
  if (!item) return;
  
  await loadEmployeesForInventory();
  setTimeout(() => {
    document.getElementById("inventoryId").value = item.inventory_id;
    document.getElementById("invNumber").value = item.inventory_number;
    document.getElementById("itemName").value = item.item_name;
    document.getElementById("itemType").value = item.item_type;
    document.getElementById("brand").value = item.brand || "";
    document.getElementById("model").value = item.model || "";
    document.getElementById("serialNumber").value = item.serial_number || "";
    document.getElementById("location").value = item.location || "";
    document.getElementById("roomNumber").value = item.room_number || "";
    document.getElementById("assignedTo").value = item.assigned_to || "";
    document.getElementById("purchaseDate").value = item.purchase_date || "";
    document.getElementById("purchasePrice").value = item.purchase_price || "";
    document.getElementById("status").value = item.status;
    document.getElementById("condition").value = item.condition;
    document.getElementById("description").value = item.description || "";
    document.getElementById("inventoryModalTitle").innerHTML = '<i class="fas fa-edit"></i> Редактировать предмет';
    openModal("inventoryModal");
  }, 100);
}

function deleteInventory(id) {
  if (confirm("Удалить предмет?")) {
    API.delete(`/inventory/${id}`).then(res => {
      if (res.success) { Toast.show("Предмет удалён", "success"); loadInventory(); }
      else Toast.show(res.error || "Ошибка", "error");
    });
  }
}

window.loadInventory = loadInventory;
window.openInventoryModal = openInventoryModal;
window.saveInventory = saveInventory;
window.editInventory = editInventory;
window.deleteInventory = deleteInventory;
window.searchInventory = searchInventory;