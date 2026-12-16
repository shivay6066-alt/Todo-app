const TASKS_KEY = "todo.tasks.v1";

/* ---------- State ---------- */
let tasks = loadTasks();
let filter = "all";      // all | active | completed
let query = "";
let editingId = null;

/* ---------- Elements ---------- */
const $ = (id) => document.getElementById(id);
const form = $("taskForm");
const input = $("taskInput");
const prioritySelect = $("priority");
const dueInput = $("dueDate");
const list = $("taskList");
const emptyState = $("emptyState");
const countEl = $("count");
const clearBtn = $("clearCompleted");
const searchInput = $("search");
const progressBar = $("progressBar");
const progressText = $("progressText");
const filterBtns = document.querySelectorAll(".filter");

/* ---------- Storage ---------- */
function loadTasks() {
    try {
        const data = JSON.parse(localStorage.getItem(TASKS_KEY) || "[]");
        return Array.isArray(data) ? data : [];
    } catch (e) {
        return [];
    }
}

function saveTasks() {
    try {
        localStorage.setItem(TASKS_KEY, JSON.stringify(tasks));
    } catch (e) {
        /* storage unavailable: app still works for this session */
    }
}

/* ---------- Actions ---------- */
function addTask(text, priority, due) {
    tasks.unshift({
        id: Date.now().toString(36) + Math.random().toString(36).slice(2, 6),
        text,
        done: false,
        priority,
        due: due || ""
    });
    commit();
}

function toggleTask(id) {
    const task = tasks.find((t) => t.id === id);
    if (task) task.done = !task.done;
    commit();
}

function deleteTask(id) {
    tasks = tasks.filter((t) => t.id !== id);
    commit();
}

function updateText(id, text) {
    const task = tasks.find((t) => t.id === id);
    if (task && text.trim()) task.text = text.trim();
    editingId = null;
    commit();
}

function commit() {
    saveTasks();
    render();
}

/* ---------- Helpers ---------- */
function todayString() {
    const d = new Date();
    const month = String(d.getMonth() + 1).padStart(2, "0");
    const day = String(d.getDate()).padStart(2, "0");
    return `${d.getFullYear()}-${month}-${day}`;
}

function formatDate(value) {
    return new Date(value + "T00:00:00").toLocaleDateString(undefined, {
        day: "numeric",
        month: "short"
    });
}

function el(tag, className, text) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined) node.textContent = text;
    return node;
}

/* ---------- Rendering ---------- */
function createItem(task) {
    const li = el("li", "task");
    const overdue = task.due && !task.done && task.due < todayString();
    if (task.done) li.classList.add("completed");
    if (overdue) li.classList.add("overdue");

    const checkbox = el("input");
    checkbox.type = "checkbox";
    checkbox.checked = task.done;
    checkbox.setAttribute("aria-label", "Mark task as done");
    checkbox.onchange = () => toggleTask(task.id);

    const body = el("div", "task-body");

    if (editingId === task.id) {
        const editor = el("input", "task-edit");
        editor.type = "text";
        editor.value = task.text;
        editor.maxLength = 120;
        editor.setAttribute("aria-label", "Edit task");
        let finished = false;

        const finish = (save) => {
            if (finished) return;
            finished = true;
            if (save) {
                updateText(task.id, editor.value);
            } else {
                editingId = null;
                render();
            }
        };

        editor.onkeydown = (e) => {
            if (e.key === "Enter") finish(true);
            if (e.key === "Escape") finish(false);
        };
        editor.onblur = () => finish(true);
        body.appendChild(editor);
        setTimeout(() => {
            editor.focus();
            editor.select();
        }, 0);
    } else {
        const text = el("span", "task-text", task.text);
        text.ondblclick = () => {
            editingId = task.id;
            render();
        };
        text.title = "Double-click to edit";
        body.appendChild(text);
    }

    const meta = el("div", "meta");
    const labels = { low: "Low", medium: "Medium", high: "High" };
    meta.appendChild(el("span", `badge ${task.priority}`, labels[task.priority] || "Medium"));
    if (task.due) {
        meta.appendChild(el("span", "due", (overdue ? "Overdue: " : "Due ") + formatDate(task.due)));
    }
    body.appendChild(meta);

    const actions = el("div", "actions");
    const editBtn = el("button", "edit", "Edit");
    editBtn.type = "button";
    editBtn.onclick = () => {
        editingId = task.id;
        render();
    };
    const deleteBtn = el("button", "delete", "Delete");
    deleteBtn.type = "button";
    deleteBtn.onclick = () => deleteTask(task.id);
    actions.append(editBtn, deleteBtn);

    li.append(checkbox, body, actions);
    return li;
}

function render() {
    const q = query.trim().toLowerCase();
    const visible = tasks.filter((t) => {
        if (filter === "active" && t.done) return false;
        if (filter === "completed" && !t.done) return false;
        return !q || t.text.toLowerCase().includes(q);
    });

    list.replaceChildren(...visible.map(createItem));

    if (visible.length === 0) {
        emptyState.hidden = false;
        emptyState.textContent = tasks.length === 0
            ? "No tasks yet. Add your first one above."
            : "No tasks match this filter or search.";
    } else {
        emptyState.hidden = true;
    }

    const total = tasks.length;
    const done = tasks.filter((t) => t.done).length;
    const left = total - done;

    countEl.textContent = `${left} ${left === 1 ? "task" : "tasks"} left`;
    clearBtn.hidden = done === 0;
    progressBar.style.width = total ? `${(done / total) * 100}%` : "0";
    progressText.textContent = `${done} of ${total} done`;
}

/* ---------- Events ---------- */
form.addEventListener("submit", (e) => {
    e.preventDefault();
    const text = input.value.trim();
    if (!text) {
        input.classList.add("invalid");
        input.focus();
        return;
    }
    addTask(text, prioritySelect.value, dueInput.value);
    input.value = "";
    dueInput.value = "";
    input.focus();
});

input.addEventListener("input", () => input.classList.remove("invalid"));

searchInput.addEventListener("input", () => {
    query = searchInput.value;
    render();
});

filterBtns.forEach((btn) => {
    btn.addEventListener("click", () => {
        filter = btn.dataset.filter;
        filterBtns.forEach((b) => b.setAttribute("aria-pressed", String(b === btn)));
        render();
    });
});

clearBtn.addEventListener("click", () => {
    tasks = tasks.filter((t) => !t.done);
    commit();
});

render();