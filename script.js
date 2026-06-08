(function () {
  const STORAGE_KEY = "nextask-tasks-v1";
  const THEME_KEY = "nextask-theme";

  // ---------- Theme ----------
  const themeBtn = document.getElementById("themeToggle");
  const applyTheme = (t) => {
    document.documentElement.setAttribute("data-theme", t);
    if (themeBtn) themeBtn.textContent = t === "dark" ? "☀" : "☾";
  };
  const savedTheme = localStorage.getItem(THEME_KEY) ||
    (window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light");
  applyTheme(savedTheme);
  if (themeBtn) {
    themeBtn.addEventListener("click", () => {
      const next = document.documentElement.getAttribute("data-theme") === "dark" ? "light" : "dark";
      localStorage.setItem(THEME_KEY, next);
      applyTheme(next);
    });
  }

  // ---------- Year ----------
  const yr = document.getElementById("year");
  if (yr) yr.textContent = new Date().getFullYear();

  // ---------- Dashboard (only on index) ----------
  const form = document.getElementById("taskForm");
  if (!form) return;

  const titleInput = document.getElementById("taskTitle");
  const priorityInput = document.getElementById("taskPriority");
  const dateInput = document.getElementById("taskDate");
  const timeInput = document.getElementById("taskTime");
  const listEl = document.getElementById("taskList");
  const searchInput = document.getElementById("searchInput");
  const filterBtns = document.querySelectorAll(".filter-btn");

  const statTotal = document.getElementById("statTotal");
  const statPending = document.getElementById("statPending");
  const statCompleted = document.getElementById("statCompleted");
  const progressBar = document.getElementById("progressBar");
  const progressLabel = document.getElementById("progressLabel");

  let tasks = loadTasks();
  let filter = "all";
  let query = "";
  let editingId = null;

  function loadTasks() {
    try { return JSON.parse(localStorage.getItem(STORAGE_KEY)) || []; }
    catch { return []; }
  }
  function saveTasks() {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(tasks));
  }
  function uid() {
    return Math.random().toString(36).slice(2) + Date.now().toString(36);
  }

  function formatDue(iso) {
    if (!iso) return "";
    const d = new Date(iso);
    return d.toLocaleString(undefined, { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" });
  }

  function render() {
    // stats
    const total = tasks.length;
    const completed = tasks.filter(t => t.completed).length;
    statTotal.textContent = total;
    statCompleted.textContent = completed;
    statPending.textContent = total - completed;
    const pct = total ? Math.round((completed / total) * 100) : 0;
    progressBar.style.width = pct + "%";
    progressLabel.textContent = pct + "%";

    // filter + search + sort
    const q = query.trim().toLowerCase();
    const rank = { high: 0, medium: 1, low: 2 };
    const visible = tasks
      .filter(t => filter === "all" ? true : filter === "completed" ? t.completed : !t.completed)
      .filter(t => q ? t.title.toLowerCase().includes(q) : true)
      .sort((a, b) => {
        if (a.completed !== b.completed) return a.completed ? 1 : -1;
        const pr = rank[a.priority] - rank[b.priority];
        if (pr !== 0) return pr;
        const da = a.dueAt ? new Date(a.dueAt).getTime() : Infinity;
        const db = b.dueAt ? new Date(b.dueAt).getTime() : Infinity;
        return da - db;
      });

    listEl.innerHTML = "";
    if (visible.length === 0) {
      const empty = document.createElement("div");
      empty.className = "glass-card empty";
      empty.innerHTML = tasks.length === 0
        ? "<p><strong>No tasks here yet</strong></p><p>Add your first task above to get started.</p>"
        : "<p><strong>No matches</strong></p><p>Try a different filter or search.</p>";
      listEl.appendChild(empty);
      return;
    }

    visible.forEach(task => listEl.appendChild(renderTask(task)));
  }

  function renderTask(task) {
    const el = document.createElement("div");
    el.className = "glass-card task" + (task.completed ? " completed" : "");

    const check = document.createElement("button");
    check.className = "task-check";
    check.innerHTML = "✓";
    check.addEventListener("click", () => {
      task.completed = !task.completed;
      saveTasks(); render();
    });

    const body = document.createElement("div");
    body.className = "task-body";

    if (editingId === task.id) {
      const edit = document.createElement("div");
      edit.className = "task-edit";
      edit.innerHTML = `
        <input type="text" value="${escapeHtml(task.title)}" />
        <select>
          <option value="high"${task.priority==="high"?" selected":""}>High</option>
          <option value="medium"${task.priority==="medium"?" selected":""}>Medium</option>
          <option value="low"${task.priority==="low"?" selected":""}>Low</option>
        </select>
        <input type="datetime-local" value="${task.dueAt ? task.dueAt.slice(0,16) : ""}" />
      `;
      body.appendChild(edit);

      const actions = document.createElement("div");
      actions.className = "task-actions";
      actions.innerHTML = `<button title="Save">💾</button><button title="Cancel">✕</button>`;
      actions.children[0].addEventListener("click", () => {
        const [ti, pr, du] = edit.querySelectorAll("input, select");
        task.title = ti.value.trim() || task.title;
        task.priority = pr.value;
        task.dueAt = du.value ? new Date(du.value).toISOString() : undefined;
        editingId = null; saveTasks(); render();
      });
      actions.children[1].addEventListener("click", () => { editingId = null; render(); });

      el.appendChild(check); el.appendChild(body); el.appendChild(actions);
      return el;
    }

    const titleRow = document.createElement("div");
    titleRow.innerHTML = `<span class="task-title">${escapeHtml(task.title)}</span>
      <span class="pill pill-${task.priority}">${task.priority}</span>`;
    body.appendChild(titleRow);

    if (task.dueAt) {
      const meta = document.createElement("div");
      const overdue = !task.completed && new Date(task.dueAt) < new Date();
      meta.className = "task-meta" + (overdue ? " overdue" : "");
      meta.textContent = "▦ " + formatDue(task.dueAt) + (overdue ? " • overdue" : "");
      body.appendChild(meta);
    }

    const actions = document.createElement("div");
    actions.className = "task-actions";
    actions.innerHTML = `<button class="edit" title="Edit">✎</button>
      <button class="delete" title="Delete">🗑</button>`;
    actions.querySelector(".edit").addEventListener("click", () => { editingId = task.id; render(); });
    actions.querySelector(".delete").addEventListener("click", () => {
      tasks = tasks.filter(t => t.id !== task.id); saveTasks(); render();
    });

    el.appendChild(check); el.appendChild(body); el.appendChild(actions);
    return el;
  }

  function escapeHtml(str) {
    return String(str).replace(/[&<>"']/g, s => ({
      "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
    }[s]));
  }

  // events
  form.addEventListener("submit", (e) => {
    e.preventDefault();
    const title = titleInput.value.trim();
    if (!title) return;
    let dueAt;
    if (dateInput.value) {
      const t = timeInput.value || "23:59";
      dueAt = new Date(`${dateInput.value}T${t}`).toISOString();
    }
    tasks.unshift({
      id: uid(), title, priority: priorityInput.value,
      dueAt, completed: false, createdAt: new Date().toISOString(),
    });
    titleInput.value = ""; dateInput.value = ""; timeInput.value = "";
    priorityInput.value = "medium";
    saveTasks(); render();
  });

  searchInput.addEventListener("input", (e) => { query = e.target.value; render(); });
  filterBtns.forEach(btn => btn.addEventListener("click", () => {
    filterBtns.forEach(b => b.classList.remove("active"));
    btn.classList.add("active"); filter = btn.dataset.filter; render();
  }));

  render();
})();
