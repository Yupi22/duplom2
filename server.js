require("dotenv").config();
const express = require("express");
const cors = require("cors");
const mysql = require("mysql2/promise");
const path = require("path");
const cookieParser = require("cookie-parser");
const jwt = require("jsonwebtoken");

const app = express();
const PORT = process.env.PORT || 3000;
const JWT_SECRET = process.env.JWT_SECRET || "rzd-techservice-secret-key-2026";

app.use(cors({
  origin: ["http://localhost:3000", "http://127.0.0.1:3000"],
  credentials: true,
  methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization']
}));

app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(express.static(path.join(__dirname, "public")));
app.use(cookieParser());

const pool = mysql.createPool({
  host: process.env.DB_HOST || "cfif31.ru",
  database: process.env.DB_NAME || "ISPr25-24_GryaznovNS_duplom",
  user: process.env.DB_USER || "ISPr25-24_GryaznovNS",
  password: process.env.DB_PASSWORD || "ISPr25-24_GryaznovNS",
  port: process.env.DB_PORT || 3306,
  waitForConnections: true,
  connectionLimit: 10,
  queueLimit: 0,
  ssl: { rejectUnauthorized: false },
});

function authenticateToken(req, res, next) {
  const token = req.cookies?.token;
  if (!token) {
    return res.status(401).json({ success: false, message: "Не авторизован" });
  }
  jwt.verify(token, JWT_SECRET, (err, user) => {
    if (err) {
      return res.status(403).json({ success: false, message: "Недействительный токен" });
    }
    req.user = user;
    next();
  });
}

// ============ АВТОРИЗАЦИЯ ============
app.get("/api/check-auth", (req, res) => {
  const token = req.cookies?.token;
  if (!token) return res.json({ authenticated: false });
  jwt.verify(token, JWT_SECRET, (err, user) => {
    if (err) return res.json({ authenticated: false });
    res.json({ authenticated: true, user });
  });
});

app.get("/api/current-user", (req, res) => {
  const token = req.cookies?.token;
  if (!token) return res.json({ success: false });
  jwt.verify(token, JWT_SECRET, (err, user) => {
    if (err) return res.json({ success: false });
    res.json({ success: true, user });
  });
});

app.post("/api/login", async (req, res) => {
  const { username, password } = req.body;
  try {
    const [users] = await pool.execute(
      "SELECT employee_id, first_name, last_name, email, position, password FROM employees WHERE (login = ? OR email = ?) AND is_active = 1",
      [username, username]
    );
    
    if (users.length === 0) {
      return res.status(401).json({ success: false, error: "Неверный логин или пароль" });
    }
    
    const user = users[0];
    if (user.password !== password) {
      return res.status(401).json({ success: false, error: "Неверный логин или пароль" });
    }
    
    const token = jwt.sign(
      { id: user.employee_id, email: user.email, name: `${user.first_name} ${user.last_name}`, position: user.position },
      JWT_SECRET,
      { expiresIn: "24h" }
    );
    
    res.cookie("token", token, {
      maxAge: 24 * 60 * 60 * 1000,
      httpOnly: true,
      secure: false,
      sameSite: "lax",
      path: "/"
    });
    
    res.json({ 
      success: true, 
      user: { 
        id: user.employee_id, 
        name: `${user.first_name} ${user.last_name}`, 
        email: user.email, 
        position: user.position 
      } 
    });
  } catch (error) {
    res.status(500).json({ success: false, error: "Ошибка сервера" });
  }
});

app.post("/api/logout", (req, res) => {
  res.clearCookie("token", { path: "/" });
  res.json({ success: true });
});

// ============ DASHBOARD ============
app.get("/api/dashboard/stats", authenticateToken, async (req, res) => {
  try {
    const [active] = await pool.execute("SELECT COUNT(*) as count FROM projects WHERE status IN ('planned', 'in_progress')");
    const [totalProjects] = await pool.execute("SELECT COUNT(*) as count FROM projects");
    const [customers] = await pool.execute("SELECT COUNT(*) as count FROM customers");
    const [employees] = await pool.execute("SELECT COUNT(*) as count FROM employees WHERE is_active = 1");
    const [pendingTasks] = await pool.execute("SELECT COUNT(*) as count FROM tasks WHERE status IN ('new', 'in_progress')");
    const [completedTasks] = await pool.execute("SELECT COUNT(*) as count FROM tasks WHERE status = 'completed'");
    const [totalExpenses] = await pool.execute("SELECT COALESCE(SUM(amount), 0) as total FROM expenses");
    const [paidExpenses] = await pool.execute("SELECT COALESCE(SUM(amount), 0) as total FROM expenses WHERE payment_status = 'paid'");
    const [activeEmployees] = await pool.execute("SELECT COUNT(*) as count FROM employees WHERE is_active = 1");
    const [inventoryCount] = await pool.execute("SELECT COUNT(*) as count FROM inventory");
    const [inventoryInUse] = await pool.execute("SELECT COUNT(*) as count FROM inventory WHERE status = 'in_use'");
    
    res.json({
      success: true,
      data: {
        activeProjects: active[0].count || 0,
        totalProjects: totalProjects[0].count || 0,
        totalCustomers: customers[0].count || 0,
        totalEmployees: employees[0].count || 0,
        pendingTasks: pendingTasks[0].count || 0,
        completedTasks: completedTasks[0].count || 0,
        totalExpenses: totalExpenses[0].total || 0,
        paidExpenses: paidExpenses[0].total || 0,
        activeEmployees: activeEmployees[0].count || 0,
        inventoryCount: inventoryCount[0].count || 0,
        inventoryInUse: inventoryInUse[0].count || 0,
      },
    });
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
});

// ============ ПРОЕКТЫ ============
app.get("/api/projects", authenticateToken, async (req, res) => {
  try {
    const [rows] = await pool.execute(`
      SELECT p.*, c.company_name, CONCAT(e.first_name, ' ', e.last_name) as manager_name 
      FROM projects p 
      LEFT JOIN customers c ON p.customer_id = c.customer_id 
      LEFT JOIN employees e ON p.project_manager_id = e.employee_id 
      ORDER BY p.created_at DESC
    `);
    res.json({ success: true, data: rows });
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
});

app.get("/api/projects/:id/budget-stats", authenticateToken, async (req, res) => {
  try {
    const [project] = await pool.execute("SELECT budget FROM projects WHERE project_id = ?", [req.params.id]);
    const [expenses] = await pool.execute("SELECT COALESCE(SUM(amount), 0) as spent FROM expenses WHERE project_id = ?", [req.params.id]);
    const budget = project[0]?.budget || 0;
    const spent = expenses[0]?.spent || 0;
    res.json({ success: true, data: { budget, spent, remaining: budget - spent, percentage: budget > 0 ? (spent / budget) * 100 : 0 } });
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
});

app.post("/api/projects", authenticateToken, async (req, res) => {
  try {
    const { project_name, customer_id, project_manager_id, start_date, end_date, status, budget, description } = req.body;
    const [result] = await pool.execute(
      "INSERT INTO projects (project_name, customer_id, project_manager_id, start_date, end_date, status, budget, description) VALUES (?, ?, ?, ?, ?, ?, ?, ?)",
      [project_name, customer_id || null, project_manager_id || null, start_date || null, end_date || null, status || 'planned', budget || null, description || null]
    );
    res.status(201).json({ success: true, message: "Проект создан", id: result.insertId });
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
});

app.put("/api/projects/:id", authenticateToken, async (req, res) => {
  try {
    const { project_name, customer_id, project_manager_id, start_date, end_date, status, budget, description } = req.body;
    await pool.execute(
      "UPDATE projects SET project_name=?, customer_id=?, project_manager_id=?, start_date=?, end_date=?, status=?, budget=?, description=? WHERE project_id=?",
      [project_name, customer_id || null, project_manager_id || null, start_date || null, end_date || null, status, budget || null, description || null, req.params.id]
    );
    res.json({ success: true, message: "Проект обновлен" });
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
});

app.delete("/api/projects/:id", authenticateToken, async (req, res) => {
  try {
    await pool.execute("DELETE FROM tasks WHERE project_id = ?", [req.params.id]);
    await pool.execute("DELETE FROM expenses WHERE project_id = ?", [req.params.id]);
    await pool.execute("DELETE FROM projects WHERE project_id = ?", [req.params.id]);
    res.json({ success: true, message: "Проект удален" });
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
});

// ============ КЛИЕНТЫ ============
app.get("/api/customers", authenticateToken, async (req, res) => {
  try {
    const [rows] = await pool.execute("SELECT * FROM customers ORDER BY company_name");
    res.json({ success: true, data: rows });
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
});

app.post("/api/customers", authenticateToken, async (req, res) => {
  try {
    const { company_name, contact_person, email, phone, address, inn, kpp, ogrn } = req.body;
    const [result] = await pool.execute(
      "INSERT INTO customers (company_name, contact_person, email, phone, address, inn, kpp, ogrn) VALUES (?, ?, ?, ?, ?, ?, ?, ?)",
      [company_name, contact_person || null, email || null, phone || null, address || null, inn || null, kpp || null, ogrn || null]
    );
    res.status(201).json({ success: true, message: "Клиент создан", id: result.insertId });
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
});

app.put("/api/customers/:id", authenticateToken, async (req, res) => {
  try {
    const { company_name, contact_person, email, phone, address, inn, kpp, ogrn } = req.body;
    await pool.execute(
      "UPDATE customers SET company_name=?, contact_person=?, email=?, phone=?, address=?, inn=?, kpp=?, ogrn=? WHERE customer_id=?",
      [company_name, contact_person || null, email || null, phone || null, address || null, inn || null, kpp || null, ogrn || null, req.params.id]
    );
    res.json({ success: true, message: "Клиент обновлен" });
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
});

app.delete("/api/customers/:id", authenticateToken, async (req, res) => {
  try {
    const [projects] = await pool.execute("SELECT project_id FROM projects WHERE customer_id = ?", [req.params.id]);
    if (projects.length > 0) {
      return res.status(400).json({ success: false, error: "У клиента есть проекты" });
    }
    await pool.execute("DELETE FROM customers WHERE customer_id = ?", [req.params.id]);
    res.json({ success: true, message: "Клиент удален" });
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
});

// ============ СОТРУДНИКИ ============
app.get("/api/employees", authenticateToken, async (req, res) => {
  try {
    const [rows] = await pool.execute("SELECT employee_id, first_name, last_name, patronymic, position, department, email, phone, hire_date, is_active, login FROM employees WHERE is_active = 1 ORDER BY last_name, first_name");
    res.json({ success: true, data: rows });
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
});

app.post("/api/employees", authenticateToken, async (req, res) => {
  try {
    const { first_name, last_name, patronymic, position, department, email, phone, hire_date, is_active, login, password } = req.body;
    const [result] = await pool.execute(
      "INSERT INTO employees (first_name, last_name, patronymic, position, department, email, phone, hire_date, is_active, login, password) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)",
      [first_name, last_name, patronymic || null, position, department || null, email, phone || null, hire_date || null, is_active || 1, login, password || 'admin123']
    );
    res.status(201).json({ success: true, message: "Сотрудник добавлен", id: result.insertId });
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
});

app.put("/api/employees/:id", authenticateToken, async (req, res) => {
  try {
    const { first_name, last_name, patronymic, position, department, email, phone, hire_date, is_active, login, password } = req.body;
    await pool.execute(
      "UPDATE employees SET first_name=?, last_name=?, patronymic=?, position=?, department=?, email=?, phone=?, hire_date=?, is_active=?, login=?, password=? WHERE employee_id=?",
      [first_name, last_name, patronymic || null, position, department || null, email, phone || null, hire_date || null, is_active, login, password, req.params.id]
    );
    res.json({ success: true, message: "Сотрудник обновлен" });
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
});

app.delete("/api/employees/:id", authenticateToken, async (req, res) => {
  try {
    await pool.execute("UPDATE inventory SET assigned_to = NULL WHERE assigned_to = ?", [req.params.id]);
    await pool.execute("DELETE FROM employees WHERE employee_id = ?", [req.params.id]);
    res.json({ success: true, message: "Сотрудник удален" });
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
});

// ============ ЗАДАЧИ ============
app.get("/api/tasks", authenticateToken, async (req, res) => {
  try {
    let sql = `
      SELECT t.*, p.project_name, CONCAT(e.first_name, ' ', e.last_name) as assigned_name 
      FROM tasks t 
      LEFT JOIN projects p ON t.project_id = p.project_id 
      LEFT JOIN employees e ON t.assigned_to = e.employee_id 
      WHERE 1=1
    `;
    const params = [];
    if (req.query.project_id) {
      sql += " AND t.project_id = ?";
      params.push(req.query.project_id);
    }
    if (req.query.status) {
      sql += " AND t.status = ?";
      params.push(req.query.status);
    }
    sql += " ORDER BY t.created_date DESC";
    const [rows] = await pool.execute(sql, params);
    res.json({ success: true, data: rows });
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
});

app.post("/api/tasks", authenticateToken, async (req, res) => {
  try {
    const { project_id, assigned_to, task_name, description, priority, status, due_date, estimated_hours } = req.body;
    const [result] = await pool.execute(
      "INSERT INTO tasks (project_id, assigned_to, task_name, description, priority, status, due_date, estimated_hours) VALUES (?, ?, ?, ?, ?, ?, ?, ?)",
      [project_id || null, assigned_to || null, task_name, description || null, priority || 'medium', status || 'new', due_date || null, estimated_hours || null]
    );
    res.status(201).json({ success: true, message: "Задача создана", id: result.insertId });
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
});

app.put("/api/tasks/:id/status", authenticateToken, async (req, res) => {
  try {
    const { status, actual_hours } = req.body;
    let sql = "UPDATE tasks SET status = ?";
    const params = [status];
    if (status === "completed") sql += ", completed_date = NOW()";
    if (actual_hours) { sql += ", actual_hours = ?"; params.push(actual_hours); }
    sql += " WHERE task_id = ?";
    params.push(req.params.id);
    await pool.execute(sql, params);
    res.json({ success: true, message: "Статус обновлен" });
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
});

// НОВЫЙ МАРШРУТ: Удаление задачи
app.delete("/api/tasks/:id", authenticateToken, async (req, res) => {
  try {
    const [result] = await pool.execute("DELETE FROM tasks WHERE task_id = ?", [req.params.id]);
    if (result.affectedRows === 0) {
      return res.status(404).json({ success: false, message: "Задача не найдена" });
    }
    res.json({ success: true, message: "Задача удалена" });
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
});

// ============ РАСХОДЫ ============
app.get("/api/expenses", authenticateToken, async (req, res) => {
  try {
    let sql = `
      SELECT e.*, p.project_name, CONCAT(emp.first_name, ' ', emp.last_name) as paid_by_name 
      FROM expenses e 
      LEFT JOIN projects p ON e.project_id = p.project_id 
      LEFT JOIN employees emp ON e.paid_by = emp.employee_id 
      WHERE 1=1
    `;
    const params = [];
    if (req.query.project_id) {
      sql += " AND e.project_id = ?";
      params.push(req.query.project_id);
    }
    if (req.query.payment_status) {
      sql += " AND e.payment_status = ?";
      params.push(req.query.payment_status);
    }
    sql += " ORDER BY e.expense_date DESC";
    const [rows] = await pool.execute(sql, params);
    res.json({ success: true, data: rows });
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
});

app.post("/api/expenses", authenticateToken, async (req, res) => {
  try {
    const { project_id, expense_type, amount, expense_date, description, paid_by, payment_status, invoice_number } = req.body;
    const [result] = await pool.execute(
      "INSERT INTO expenses (project_id, expense_type, amount, expense_date, description, paid_by, payment_status, invoice_number) VALUES (?, ?, ?, ?, ?, ?, ?, ?)",
      [project_id || null, expense_type, amount, expense_date || null, description || null, paid_by || null, payment_status || 'pending', invoice_number || null]
    );
    res.status(201).json({ success: true, message: "Расход добавлен", id: result.insertId });
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
});

app.delete("/api/expenses/:id", authenticateToken, async (req, res) => {
  try {
    const [result] = await pool.execute("DELETE FROM expenses WHERE expense_id = ?", [req.params.id]);
    if (result.affectedRows === 0) {
      return res.status(404).json({ success: false, message: "Расход не найден" });
    }
    res.json({ success: true, message: "Расход удален" });
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
});

// ============ ИНВЕНТАРИЗАЦИЯ ============
app.get("/api/inventory", authenticateToken, async (req, res) => {
  try {
    let sql = `
      SELECT i.*, CONCAT(e.first_name, ' ', e.last_name) as assigned_name
      FROM inventory i
      LEFT JOIN employees e ON i.assigned_to = e.employee_id
      WHERE 1=1
    `;
    const params = [];
    if (req.query.status) { sql += " AND i.status = ?"; params.push(req.query.status); }
    if (req.query.item_type) { sql += " AND i.item_type = ?"; params.push(req.query.item_type); }
    sql += " ORDER BY i.inventory_number";
    const [rows] = await pool.execute(sql, params);
    res.json({ success: true, data: rows });
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
});

app.post("/api/inventory", authenticateToken, async (req, res) => {
  try {
    const { inventory_number, item_name, item_type, brand, model, serial_number, location, room_number, assigned_to, purchase_date, purchase_price, status, condition, description } = req.body;
    const [result] = await pool.execute(
      "INSERT INTO inventory (inventory_number, item_name, item_type, brand, model, serial_number, location, room_number, assigned_to, purchase_date, purchase_price, status, `condition`, description) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)",
      [inventory_number, item_name, item_type, brand || null, model || null, serial_number || null, location || null, room_number || null, assigned_to || null, purchase_date || null, purchase_price || null, status || 'in_use', condition || 'good', description || null]
    );
    res.status(201).json({ success: true, message: "Предмет добавлен", id: result.insertId });
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
});

app.put("/api/inventory/:id", authenticateToken, async (req, res) => {
  try {
    const { inventory_number, item_name, item_type, brand, model, serial_number, location, room_number, assigned_to, purchase_date, purchase_price, status, condition, description } = req.body;
    await pool.execute(
      "UPDATE inventory SET inventory_number=?, item_name=?, item_type=?, brand=?, model=?, serial_number=?, location=?, room_number=?, assigned_to=?, purchase_date=?, purchase_price=?, status=?, `condition`=?, description=? WHERE inventory_id=?",
      [inventory_number, item_name, item_type, brand || null, model || null, serial_number || null, location || null, room_number || null, assigned_to || null, purchase_date || null, purchase_price || null, status, condition, description || null, req.params.id]
    );
    res.json({ success: true, message: "Предмет обновлен" });
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
});

app.delete("/api/inventory/:id", authenticateToken, async (req, res) => {
  try {
    await pool.execute("DELETE FROM inventory WHERE inventory_id = ?", [req.params.id]);
    res.json({ success: true, message: "Предмет удален" });
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
});

// ============ ДОПОЛНИТЕЛЬНЫЕ МАРШРУТЫ ============
app.get("/api/active-projects", authenticateToken, async (req, res) => {
  try {
    const [rows] = await pool.execute(`
      SELECT p.*, c.company_name, CONCAT(e.first_name, ' ', e.last_name) as manager 
      FROM projects p 
      LEFT JOIN customers c ON p.customer_id = c.customer_id 
      LEFT JOIN employees e ON p.project_manager_id = e.employee_id 
      WHERE p.status IN ('in_progress', 'planned')
    `);
    res.json({ success: true, data: rows });
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
});

app.get("/api/task-statistics", authenticateToken, async (req, res) => {
  try {
    const [rows] = await pool.execute(`
      SELECT e.employee_id, CONCAT(e.first_name, ' ', e.last_name) as employee_name, 
      COUNT(t.task_id) as total_tasks,
      SUM(CASE WHEN t.status = 'completed' THEN 1 ELSE 0 END) as completed_tasks 
      FROM employees e 
      LEFT JOIN tasks t ON e.employee_id = t.assigned_to 
      GROUP BY e.employee_id
    `);
    res.json({ success: true, data: rows });
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
});

app.get("/api/health", async (req, res) => {
  res.json({ status: "OK", timestamp: new Date().toISOString() });
});

app.get("*", (req, res) => {
  if (req.path.startsWith("/api/")) {
    return res.status(404).json({ error: "Not found" });
  }
  res.sendFile(path.join(__dirname, "public", "index.html"));
});

async function start() {
  try {
    const conn = await pool.getConnection();
    console.log("✅ Подключено к MySQL");
    conn.release();
    
    app.listen(PORT, () => {
      console.log(`\n🚀 Сервер: http://localhost:${PORT}`);
      console.log("🔐 Данные для входа:");
      console.log("   Логин: ivanov, petrov, sidorova, kozlov, novikova, admin");
      console.log("   Пароль: admin123\n");
    });
  } catch (err) {
    console.error("❌ Ошибка подключения к MySQL:", err.message);
    app.listen(PORT, () => {
      console.log(`🚀 Сервер: http://localhost:${PORT}`);
    });
  }
}

start();