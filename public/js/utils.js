// Форматирование
const Format = {
  currency(amount) {
    if (amount === undefined || amount === null || isNaN(amount)) {
      return "0 ₽";
    }
    return new Intl.NumberFormat("ru-RU", {
      style: "currency",
      currency: "RUB",
      minimumFractionDigits: 0,
      maximumFractionDigits: 2,
    }).format(amount);
  },

  date(dateString) {
    if (!dateString) return "-";
    try {
      const date = new Date(dateString);
      return date.toLocaleDateString("ru-RU");
    } catch (error) {
      return dateString;
    }
  },

  dateTime(dateTimeString) {
    if (!dateTimeString) return "-";
    try {
      const date = new Date(dateTimeString);
      return date.toLocaleString("ru-RU", {
        day: "2-digit",
        month: "2-digit",
        year: "numeric",
        hour: "2-digit",
        minute: "2-digit",
      });
    } catch (error) {
      return dateTimeString;
    }
  },
};

// Валидация даты (не раньше 2020 года)
const MIN_YEAR = 2020;
const MIN_DATE = "2020-01-01";

function validateDate(dateString) {
  if (!dateString) return true;
  const year = new Date(dateString).getFullYear();
  return year >= MIN_YEAR;
}

function getMinDate() {
  return MIN_DATE;
}

// Установка ограничения на поле ввода даты
function setDateRestriction(inputElement) {
  if (inputElement && inputElement.type === 'date') {
    inputElement.setAttribute('min', MIN_DATE);
    
    inputElement.addEventListener('change', function() {
      if (this.value && !validateDate(this.value)) {
        this.value = '';
        Toast.show(`Дата не может быть раньше ${MIN_YEAR} года`, 'warning');
      }
    });
    
    inputElement.addEventListener('input', function() {
      if (this.value && !validateDate(this.value)) {
        this.value = '';
        Toast.show(`Дата не может быть раньше ${MIN_YEAR} года`, 'warning');
      }
    });
  }
}

// Применение ограничений ко всем date полям в форме
function applyDateRestrictionsToForm(formElement) {
  if (!formElement) return;
  const dateInputs = formElement.querySelectorAll('input[type="date"]');
  dateInputs.forEach(input => setDateRestriction(input));
}

// Применение ограничений ко всем date полям на странице
function applyDateRestrictionsToPage() {
  const allDateInputs = document.querySelectorAll('input[type="date"]');
  allDateInputs.forEach(input => setDateRestriction(input));
}

// Toast уведомления
const Toast = {
  show(message, type = "info") {
    let toast = document.getElementById("toast");
    if (!toast) {
      toast = document.createElement("div");
      toast.id = "toast";
      toast.className = "toast";
      document.body.appendChild(toast);
    }

    toast.className = `toast toast-${type}`;
    toast.innerHTML = `
      <i class="fas fa-${this.getIcon(type)}"></i>
      <span>${message}</span>
    `;
    toast.style.display = "flex";

    setTimeout(() => {
      toast.style.display = "none";
    }, 3000);
  },

  getIcon(type) {
    const icons = {
      success: "check-circle",
      error: "exclamation-circle",
      warning: "exclamation-triangle",
      info: "info-circle",
    };
    return icons[type] || "info-circle";
  },
};

// Модальные окна
function openModal(modalId) {
  const modal = document.getElementById(modalId);
  if (modal) {
    modal.classList.add("active");
    document.body.style.overflow = "hidden";
    setTimeout(() => {
      const dateInputs = modal.querySelectorAll('input[type="date"]');
      dateInputs.forEach(input => setDateRestriction(input));
    }, 100);
  }
}

function closeModal(modalId) {
  const modal = document.getElementById(modalId);
  if (modal) {
    modal.classList.remove("active");
    document.body.style.overflow = "";
  }
}

// Выход из системы
async function logout() {
  if (confirm("Вы уверены, что хотите выйти?")) {
    try {
      await fetch("/api/logout", { method: "POST", credentials: "include" });
      window.location.href = "/";
    } catch (error) {
      console.error("Ошибка выхода:", error);
      window.location.href = "/";
    }
  }
}

// Глобальные объекты
window.Format = Format;
window.Toast = Toast;
window.validateDate = validateDate;
window.setDateRestriction = setDateRestriction;
window.applyDateRestrictionsToForm = applyDateRestrictionsToForm;
window.applyDateRestrictionsToPage = applyDateRestrictionsToPage;
window.getMinDate = getMinDate;
window.MIN_YEAR = MIN_YEAR;
window.openModal = openModal;
window.closeModal = closeModal;
window.logout = logout;