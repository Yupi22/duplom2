document.addEventListener("DOMContentLoaded", async () => {
  // Страницы, доступные без авторизации
  const publicPages = ["/login.html", "/index.html", "/", ""];
  const currentPath = window.location.pathname;
  const isPublic = publicPages.includes(currentPath) || 
                   currentPath === "/" ||
                   currentPath === "/index.html" ||
                   currentPath === "/login.html";

  console.log("Текущая страница:", currentPath, "Публичная:", isPublic);

  if (!isPublic) {
    try {
      console.log("Проверка авторизации...");
      const response = await fetch("/api/check-auth", { 
        credentials: "include",
        headers: { "Cache-Control": "no-cache" }
      });
      const data = await response.json();
      console.log("Результат проверки:", data);
      
      if (!data.authenticated) {
        console.log("Не авторизован, перенаправление на логин");
        window.location.href = "/login.html";
        return;
      }
      console.log("Авторизован как:", data.user);
      await loadNavigation();
    } catch (err) {
      console.error("Ошибка проверки авторизации:", err);
      window.location.href = "/login.html";
      return;
    }
  }

  // Загрузка соответствующей страницы
  const page = currentPath.split("/").pop() || "index.html";
  console.log("Загрузка страницы:", page);
  
  setTimeout(() => {
    if (page === "dashboard.html" && window.loadDashboard) window.loadDashboard();
    else if (page === "projects.html" && window.loadProjects) window.loadProjects();
    else if (page === "customers.html" && window.loadCustomers) window.loadCustomers();
    else if (page === "tasks.html" && window.loadTasks) window.loadTasks();
    else if (page === "expenses.html" && window.loadExpenses) window.loadExpenses();
    else if (page === "inventory.html" && window.loadInventory) window.loadInventory();
    else if (page === "employees.html" && window.loadEmployees) window.loadEmployees();
  }, 100);
});

async function loadNavigation() {
  const header = document.querySelector(".header");
  if (!header || document.querySelector(".nav")) return;
  
  const navHtml = `
    <button class="mobile-menu-toggle" id="mobileMenuToggle" onclick="toggleMobileMenu()">
      <i class="fas fa-bars"></i>
    </button>
    <a href="/dashboard.html" class="logo">
      <div class="logo-icon">Р</div>
      <div class="logo-text">РЖД <span>ТС</span></div>
    </a>
    <nav class="nav" id="mainNav">
      <a href="/dashboard.html" class="nav-item"><i class="fas fa-chart-line"></i> Дашборд</a>
      <a href="/projects.html" class="nav-item"><i class="fas fa-folder"></i> Проекты</a>
      <a href="/customers.html" class="nav-item"><i class="fas fa-users"></i> Клиенты</a>
      <a href="/tasks.html" class="nav-item"><i class="fas fa-tasks"></i> Задачи</a>
      <a href="/expenses.html" class="nav-item"><i class="fas fa-ruble-sign"></i> Расходы</a>
      <a href="/inventory.html" class="nav-item"><i class="fas fa-boxes"></i> Инвентаризация</a>
      <a href="/employees.html" class="nav-item"><i class="fas fa-user-tie"></i> Сотрудники</a>
      <a href="#" class="nav-item" onclick="logout()"><i class="fas fa-sign-out-alt"></i> Выйти</a>
    </nav>
    <div class="overlay" id="mobileOverlay" onclick="closeMobileMenu()"></div>
  `;
  
  header.innerHTML = navHtml;
  
  const current = window.location.pathname.split("/").pop();
  document.querySelectorAll(".nav-item").forEach(item => {
    if (item.getAttribute("href") === current) item.classList.add("active");
  });
}

function toggleMobileMenu() {
  const nav = document.getElementById("mainNav");
  const overlay = document.getElementById("mobileOverlay");
  nav?.classList.toggle("open");
  overlay?.classList.toggle("open");
  document.body.style.overflow = nav?.classList.contains("open") ? "hidden" : "";
}

function closeMobileMenu() {
  const nav = document.getElementById("mainNav");
  const overlay = document.getElementById("mobileOverlay");
  nav?.classList.remove("open");
  overlay?.classList.remove("open");
  document.body.style.overflow = "";
}

async function logout() {
  if (confirm("Выйти из системы?")) {
    await fetch("/api/logout", { method: "POST", credentials: "include" });
    window.location.href = "/";
  }
}

window.toggleMobileMenu = toggleMobileMenu;
window.closeMobileMenu = closeMobileMenu;
window.logout = logout;