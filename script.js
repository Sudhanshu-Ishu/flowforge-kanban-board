
/* ==========================================
   FLOWFORGE — TASK MANAGEMENT ENGINE
   ========================================== */

const STORAGE_KEY = "flowforge-tasks-v1";

const STATUSES = ["todo", "doing", "done"];

const STATUS_LABELS = {
    todo: "To Do",
    doing: "In Progress",
    done: "Completed"
};

// DOM elements
const taskDialog = document.getElementById("task-dialog");
const taskForm = document.getElementById("task-form");
const taskIdInput = document.getElementById("task-id");
const taskTitleInput = document.getElementById("task-title");
const taskDescriptionInput = document.getElementById("task-description");
const taskPriorityInput = document.getElementById("task-priority");
const taskStatusInput = document.getElementById("task-status");
const taskDeadlineInput = document.getElementById("task-deadline");

const dialogTitle = document.getElementById("dialog-title");
const saveTaskButton = document.getElementById("save-task-btn");

const searchInput = document.getElementById("task-search");
const priorityFilter = document.getElementById("priority-filter");

let draggedTaskId = null;
let tasks = loadTasks();

/* ==========================================
   STORAGE
   ========================================== */

function loadTasks() {
    try {
        const savedData = localStorage.getItem(STORAGE_KEY);

        if (!savedData) {
            return [];
        }

        const parsedData = JSON.parse(savedData);

        if (!Array.isArray(parsedData)) {
            console.warn("FlowForge: Invalid saved task data.");
            return [];
        }

        return parsedData.filter(task =>
            task &&
            typeof task.id === "string" &&
            typeof task.title === "string" &&
            task.title.trim() !== "" &&
            STATUSES.includes(task.status) &&
            ["high", "medium", "low"].includes(task.priority)
        ).map(task => ({
            id: task.id,
            title: task.title,
            description:
                typeof task.description === "string"
                    ? task.description
                    : "",
            priority: task.priority,
            status: task.status,
            deadline:
                typeof task.deadline === "string"
                    ? task.deadline
                    : "",
            createdAt:
                typeof task.createdAt === "string"
                    ? task.createdAt
                    : new Date().toISOString()
        }));
    } catch (error) {
        console.error("FlowForge could not load saved tasks:", error);
        return [];
    }
}

function saveTasks() {
    try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(tasks));

        document.querySelector(".live-status").innerHTML =
            '<span class="live-dot"></span> All changes saved locally';

        return true;
    } catch (error) {
        console.error("FlowForge could not save tasks:", error);

        document.querySelector(".live-status").textContent =
            "Unable to save changes";

        return false;
    }
}

/* ==========================================
   UTILITIES
   ========================================== */

function createTaskId() {
    if (window.crypto && typeof window.crypto.randomUUID === "function") {
        return window.crypto.randomUUID();
    }

    return `task-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
}

function escapeHTML(value) {
    return String(value).replace(/[&<>"']/g, character => ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#39;"
    })[character]);
}

function formatDeadline(dateString) {
    if (!dateString) {
        return "";
    }

    const date = new Date(`${dateString}T00:00:00`);

    if (Number.isNaN(date.getTime())) {
        return "";
    }

    return date.toLocaleDateString(undefined, {
        day: "numeric",
        month: "short",
        year: "numeric"
    });
}

function getDeadlineClass(task) {
    if (!task.deadline || task.status === "done") {
        return task.status === "done" && task.deadline
            ? "completed-deadline"
            : "";
    }

    const today = new Date();
    today.setHours(0, 0, 0, 0);

    const deadline = new Date(`${task.deadline}T00:00:00`);
    const difference = deadline.getTime() - today.getTime();

    if (difference < 0) {
        return "overdue";
    }

    if (difference <= 2 * 24 * 60 * 60 * 1000) {
        return "due-soon";
    }

    return "";
}

/* ==========================================
   TASK DIALOG
   ========================================== */

function openTaskDialog(status = "todo", task = null) {
    taskForm.reset();

    taskIdInput.value = "";
    taskStatusInput.value = STATUSES.includes(status) ? status : "todo";
    taskPriorityInput.value = "medium";

    if (task) {
        dialogTitle.textContent = "Edit task";
        saveTaskButton.textContent = "Save Changes";

        taskIdInput.value = task.id;
        taskTitleInput.value = task.title;
        taskDescriptionInput.value = task.description;
        taskPriorityInput.value = task.priority;
        taskStatusInput.value = task.status;
        taskDeadlineInput.value = task.deadline;
    } else {
        dialogTitle.textContent = "Create a task";
        saveTaskButton.textContent = "Create Task";
    }

    if (!taskDialog.open) {
        taskDialog.showModal();
    }

    taskTitleInput.focus();
}

function closeTaskDialog() {
    if (taskDialog.open) {
        taskDialog.close();
    }
}

document.getElementById("add-task-btn").addEventListener("click", () => {
    openTaskDialog("todo");
});

document.querySelectorAll("[data-add-status]").forEach(button => {
    button.addEventListener("click", () => {
        openTaskDialog(button.dataset.addStatus);
    });
});

document.getElementById("close-dialog").addEventListener("click", closeTaskDialog);
document.getElementById("cancel-dialog").addEventListener("click", closeTaskDialog);

taskDialog.addEventListener("click", event => {
    if (event.target === taskDialog) {
        closeTaskDialog();
    }
});

taskForm.addEventListener("submit", event => {
    event.preventDefault();

    const title = taskTitleInput.value.trim();
    const description = taskDescriptionInput.value.trim();
    const priority = taskPriorityInput.value;
    const status = taskStatusInput.value;
    const deadline = taskDeadlineInput.value;
    const editingId = taskIdInput.value;

    if (!title) {
        taskTitleInput.focus();
        return;
    }

    if (
        !["high", "medium", "low"].includes(priority) ||
        !STATUSES.includes(status)
    ) {
        alert("Please select a valid priority and status.");
        return;
    }

    if (deadline) {
        const parsedDeadline = new Date(`${deadline}T00:00:00`);

        if (Number.isNaN(parsedDeadline.getTime())) {
            alert("Please enter a valid deadline.");
            return;
        }
    }

    if (editingId) {
        const task = tasks.find(item => item.id === editingId);

        if (!task) {
            alert("This task could not be found.");
            closeTaskDialog();
            return;
        }

        task.title = title;
        task.description = description;
        task.priority = priority;
        task.status = status;
        task.deadline = deadline;
    } else {
        tasks.push({
            id: createTaskId(),
            title,
            description,
            priority,
            status,
            deadline,
            createdAt: new Date().toISOString()
        });
    }

    saveTasks();
    renderApp();
    closeTaskDialog();
});

/* ==========================================
   RENDER TASK CARDS
   ========================================== */

function createTaskCard(task) {
    const card = document.createElement("article");

    card.className = "task-card";
    card.draggable = true;
    card.dataset.taskId = task.id;

    const safeTitle = escapeHTML(task.title);
    const safeDescription = escapeHTML(task.description);
    const safePriority = escapeHTML(task.priority);
    const safeId = escapeHTML(task.id.slice(0, 8).toUpperCase());

    const deadlineClass = getDeadlineClass(task);
    const deadlineText = formatDeadline(task.deadline);

    card.innerHTML = `
        <div class="task-card-top">
            <span class="priority-badge priority-${safePriority}">
                ${safePriority.charAt(0).toUpperCase() + safePriority.slice(1)}
            </span>

            <div class="task-actions">
                <button
                    type="button"
                    class="task-action edit-task"
                    aria-label="Edit ${safeTitle}"
                    title="Edit task"
                >✎</button>

                <button
                    type="button"
                    class="task-action delete-task"
                    aria-label="Delete ${safeTitle}"
                    title="Delete task"
                >×</button>
            </div>
        </div>

        <h4>${safeTitle}</h4>

        ${
            safeDescription
                ? `<p class="task-description">${safeDescription}</p>`
                : ""
        }

        ${
            deadlineText
                ? `
                    <div class="task-deadline ${deadlineClass}">
                        ◷ ${escapeHTML(deadlineText)}
                        ${
                            deadlineClass === "overdue"
                                ? " · Overdue"
                                : deadlineClass === "due-soon"
                                    ? " · Due soon"
                                    : ""
                        }
                    </div>
                `
                : ""
        }

        <div class="task-card-bottom">
            <span class="task-id">#${safeId}</span>
            <span class="task-id">${STATUS_LABELS[task.status]}</span>
        </div>
    `;

    card.querySelector(".edit-task").addEventListener("click", () => {
        openTaskDialog(task.status, task);
    });

    card.querySelector(".delete-task").addEventListener("click", () => {
        deleteTask(task.id);
    });

    card.addEventListener("dragstart", event => {
        draggedTaskId = task.id;
        card.classList.add("dragging");

        event.dataTransfer.effectAllowed = "move";
        event.dataTransfer.setData("text/plain", task.id);
    });

    card.addEventListener("dragend", () => {
        draggedTaskId = null;
        card.classList.remove("dragging");

        document.querySelectorAll(".kanban-column").forEach(column => {
            column.classList.remove("drag-over");
        });
    });

    return card;
}

/* ==========================================
   DRAG AND DROP
   ========================================== */

document.querySelectorAll(".kanban-column").forEach(column => {
    column.addEventListener("dragover", event => {
        event.preventDefault();

        column.classList.add("drag-over");

        if (event.dataTransfer) {
            event.dataTransfer.dropEffect = "move";
        }
    });

    column.addEventListener("dragleave", event => {
        if (!column.contains(event.relatedTarget)) {
            column.classList.remove("drag-over");
        }
    });

    column.addEventListener("drop", event => {
        event.preventDefault();
        column.classList.remove("drag-over");

        const taskId =
            event.dataTransfer.getData("text/plain") || draggedTaskId;

        const newStatus = column.dataset.status;
        const task = tasks.find(item => item.id === taskId);

        if (!task || !STATUSES.includes(newStatus)) {
            return;
        }

        task.status = newStatus;

        saveTasks();
        renderApp();
    });
});

/* ==========================================
   DELETE TASKS
   ========================================== */

function deleteTask(taskId) {
    const task = tasks.find(item => item.id === taskId);

    if (!task) {
        return;
    }

    const shouldDelete = window.confirm(
        `Delete "${task.title}"? This action cannot be undone.`
    );

    if (!shouldDelete) {
        return;
    }

    tasks = tasks.filter(item => item.id !== taskId);

    saveTasks();
    renderApp();
}

/* ==========================================
   SEARCH AND PRIORITY FILTER
   ========================================== */

searchInput.addEventListener("input", renderApp);
priorityFilter.addEventListener("change", renderApp);

function getVisibleTasks() {
    const searchTerm = searchInput.value.trim().toLowerCase();
    const selectedPriority = priorityFilter.value;

    return tasks.filter(task => {
        const matchesSearch =
            task.title.toLowerCase().includes(searchTerm) ||
            task.description.toLowerCase().includes(searchTerm);

        const matchesPriority =
            selectedPriority === "all" ||
            task.priority === selectedPriority;

        return matchesSearch && matchesPriority;
    });
}

/* ==========================================
   UPDATE STATISTICS
   ========================================== */

function updateStatistics() {
    const total = tasks.length;
    const inProgress = tasks.filter(task => task.status === "doing").length;
    const completed = tasks.filter(task => task.status === "done").length;

    const completionRate = total
        ? Math.round((completed / total) * 100)
        : 0;

    document.getElementById("total-tasks").textContent = total;
    document.getElementById("progress-tasks").textContent = inProgress;
    document.getElementById("completed-tasks").textContent = completed;

    document.getElementById("completion-rate").textContent = completionRate;
    document.getElementById("progress-fill").style.width = `${completionRate}%`;

    document.getElementById("sidebar-task-count").textContent = total;
}

/* ==========================================
   RENDER THE COMPLETE BOARD
   ========================================== */

function renderApp() {
    const visibleTasks = getVisibleTasks();

    const listElements = {
        todo: document.getElementById("todo-list"),
        doing: document.getElementById("doing-list"),
        done: document.getElementById("done-list")
    };

    const countElements = {
        todo: document.getElementById("todo-count"),
        doing: document.getElementById("doing-count"),
        done: document.getElementById("done-count")
    };

    for (const status of STATUSES) {
        listElements[status].replaceChildren();

        const columnTasks = visibleTasks.filter(
            task => task.status === status
        );

        countElements[status].textContent = columnTasks.length;

        if (columnTasks.length === 0) {
            const emptyState = document.createElement("div");
            emptyState.className = "empty-state";

            const hasFilters =
                searchInput.value.trim() !== "" ||
                priorityFilter.value !== "all";

            emptyState.innerHTML = `
                <span class="empty-state-icon">
                    ${hasFilters ? "⌕" : "＋"}
                </span>
                <span>
                    ${
                        hasFilters
                            ? "No matching tasks"
                            : "No tasks here yet"
                    }
                </span>
            `;

            listElements[status].appendChild(emptyState);
        } else {
            columnTasks.forEach(task => {
                listElements[status].appendChild(createTaskCard(task));
            });
        }
    }

    updateStatistics();
}

/* ==========================================
   INITIALIZE APPLICATION
   ========================================== */

renderApp();
