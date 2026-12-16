(() => {
    const { makePlan, isoDate, addDays, isValidDate } = globalThis.LernplanerPlan;
    const storageKey = "finnholle:lernplaner:v1";
    const form = document.getElementById("task-form");
    const titleInput = document.getElementById("task-title");
    const minutesInput = document.getElementById("task-minutes");
    const deadlineInput = document.getElementById("task-deadline");
    const submit = document.getElementById("task-submit");
    const budget = document.getElementById("daily-budget");
    const exampleButton = document.querySelector("[data-load-example]");
    const taskList = document.getElementById("task-list");
    const taskEmpty = document.getElementById("task-empty");
    const taskCount = document.getElementById("task-count");
    const weekList = document.getElementById("week-list");
    const unplanned = document.getElementById("planner-unplanned");
    const unplannedList = document.getElementById("unplanned-list");
    const range = document.getElementById("plan-range");
    const plannedTime = document.getElementById("planned-minutes");
    const openTime = document.getElementById("open-minutes");
    const message = document.getElementById("planner-message");
    const storageNotice = document.getElementById("storage-notice");
    const T = FH.text;
    const calendar = document.getElementById("calendar");
    const cancel = document.getElementById("cancel-edit");
    const undo = document.getElementById("undo-task");
    const heading = document.getElementById("task-heading");
    let editing = null, removed = null, currentPlan;
    const allowedBudgets = [...budget.options].map(option => Number(option.value));
    let today = isoDate(new Date());
    let state = readState();

    function validTask(task) {
        return task && typeof task.id === "string" && typeof task.title === "string" &&
            task.title.trim().length > 0 && task.title.length <= titleInput.maxLength &&
            Number.isInteger(task.minutes) && task.minutes > 0 && task.minutes <= Number(minutesInput.max) &&
            isValidDate(task.deadline);
    }

    function readState() {
        try {
            const saved = JSON.parse(localStorage.getItem(storageKey));
            if (!saved) return { dailyMinutes: 90, tasks: [] };
            const tasks = new Map();
            if (Array.isArray(saved.tasks)) {
                for (const task of saved.tasks.filter(validTask)) {
                    const { id, title, minutes, deadline } = task;
                    tasks.set(id, { id, title, minutes, deadline, done: task.done === true });
                }
            }
            return {
                dailyMinutes: allowedBudgets.includes(saved.dailyMinutes) ? saved.dailyMinutes : 90,
                tasks: [...tasks.values()],
            };
        } catch {
            storageNotice.hidden = false;
            return { dailyMinutes: 90, tasks: [] };
        }
    }

    function saveState() {
        try {
            localStorage.setItem(storageKey, JSON.stringify(state));
            storageNotice.hidden = true;
        } catch {
            storageNotice.hidden = false;
        }
    }

    function element(tagName, className, content) {
        const node = document.createElement(tagName);
        if (className) node.className = className;
        if (content !== undefined) node.textContent = content;
        return node;
    }

    function dateText(iso, format = "date") {
        const params = format === "day" ? { weekday:"short" } : { day:"numeric", month:"short" };
        return new Intl.DateTimeFormat(T("de-CH","en-GB"), { ...params,timeZone:"UTC" }).format(new Date(iso + "T12:00:00Z"));
    }

    function duration(minutes) {
        const hours = Math.floor(minutes / 60);
        const remainder = minutes % 60;
        if (!hours) return minutes + T(" Min.", " min");
        return hours + T(" Std.", " h") + (remainder ? " " + remainder + T(" Min.", " min") : "");
    }

    function taskRow(task) {
        const row = element("li", "task-item");
        row.dataset.id = task.id;
        row.classList.toggle("task-done", task.done);
        const itemLabel = element("label", "task-check");
        const check = element("input");
        check.type = "checkbox";
        check.dataset.complete = task.id;
        check.checked = task.done;
        check.setAttribute("aria-label", T("Erledigt", "Completed") + " · " + task.title);
        const description = element("span", "task-description");
        const deadlineText = task.deadline < today ? T("Überfällig seit ", "Overdue since ") : T("Abgabe ", "Due ");
        description.append(element("strong", "task-name", task.title),
            element("span", "task-meta", duration(task.minutes) + " · " + deadlineText + dateText(task.deadline)));
        itemLabel.append(check, description);

        const remove = element("button", "task-remove");
        remove.type = "button";
        remove.dataset.remove = task.id;
        remove.setAttribute("aria-label", T("Entfernen", "Remove") + " · " + task.title);
        const symbol = element("span", "", "×");
        symbol.setAttribute("aria-hidden", "true");
        remove.append(symbol);
        const edit = element("button", "task-edit", T("Bearbeiten","Edit"));
        edit.type = "button";
        edit.setAttribute("aria-label",edit.textContent + " · " + task.title);
        edit.onclick = () => {
            editing = task.id;
            titleInput.value = task.title;
            minutesInput.value = task.minutes;
            deadlineInput.value = task.deadline;
            setMode();
            titleInput.focus();
        };
        row.append(itemLabel,edit,remove);
        return row;
    }

    function weekDay(day) {
        const row = element("li", "week-day");
        row.dataset.date = day.date;
        row.classList.toggle("current-day", day.date === today);
        const date = element("time", "week-date");
        date.dateTime = day.date;
        date.append(element("strong", "", day.date === today ? T("Heute", "Today") : dateText(day.date, "day")),
            element("span", "", dateText(day.date)));
        const content = element("div", "week-content");
        const slots = element("ul", "day-slots");
        for (const slot of day.slots) {
            const item = element("li", "day-slot");
            item.dataset.taskId = slot.taskId;
            item.dataset.minutes = String(slot.minutes);
            item.append(element("span", "slot-name", slot.title), element("strong", "", duration(slot.minutes)));
            slots.append(item);
        }
        if (day.used) content.append(slots);
        else content.append(element("p", "week-empty", T("Keine Aufgaben geplant", "No planned tasks")));

        const capacity = element("div", "week-capacity");
        const meter = element("meter");
        meter.min = 0;
        meter.max = state.dailyMinutes;
        meter.value = day.used;
        meter.setAttribute("aria-label", T("Verplante Lernzeit in Minuten","Scheduled time in minutes"));
        capacity.append(meter, element("span", "", day.used + " / " + state.dailyMinutes + T(" Min.", " min")));
        row.append(date, content, capacity);
        return row;
    }

    function unplannedRow(task) {
        const row = element("li", "unplanned-item");
        const reason = task.reason === "overdue" ? T("Abgabe vorbei","Past deadline") : T("Noch nicht eingeplant","Not yet scheduled");
        row.append(element("strong", "", task.title), element("span", "", duration(task.minutes) + " · " + reason));
        return row;
    }

    function renderPlan() {
        const pending = state.tasks.filter(task => !task.done);
        const plan = makePlan(pending, today, state.dailyMinutes);
        currentPlan = plan;
        calendar.disabled = !plan.plannedMinutes;
        plannedTime.textContent = duration(plan.plannedMinutes);
        openTime.textContent = duration(plan.totalMinutes - plan.plannedMinutes);
        range.textContent = dateText(today) + T(" bis ", " to ") + dateText(plan.days.at(-1).date);
        weekList.replaceChildren(...plan.days.map(weekDay));
        unplanned.hidden = !plan.unplanned.length;
        unplannedList.replaceChildren(...plan.unplanned.map(unplannedRow));
    }

    function setMode() {
        cancel.hidden = editing === null;
        heading.textContent = editing === null ? T("Aufgabe hinzufügen","Add task") : T("Aufgabe bearbeiten","Edit task");
        submit.textContent = editing === null ? heading.textContent : T("Änderung speichern","Save changes");
        undo.hidden = !removed;
    }

    function resetEdit() {
        editing = null;
        form.reset();
        deadlineInput.value = addDays(today,2);
        setMode();
    }

    function render() {
        setMode();
        const newDay = isoDate(new Date());
        if (newDay !== today) {
            today = newDay;
            deadlineInput.min = today;
            if (deadlineInput.value < today) deadlineInput.value = today;
        }
        budget.value = String(state.dailyMinutes);
        taskCount.textContent = String(state.tasks.length);
        taskEmpty.hidden = state.tasks.length > 0;
        exampleButton.hidden = state.tasks.length > 0;
        taskList.replaceChildren(...state.tasks.map(taskRow));
        renderPlan();
    }

    function newTask(title, minutes, deadline) {
        const id = globalThis.crypto?.randomUUID?.() ?? Date.now() + "-" + Math.random();
        return { id, title, minutes, deadline, done: false };
    }

    function applyChange(statusText) {
        saveState();
        render();
        message.textContent = statusText;
    }

    function onSubmit(event) {
        event.preventDefault();
        if (isoDate(new Date()) !== today) render();
        const task = newTask(titleInput.value.trim(), minutesInput.valueAsNumber, deadlineInput.value);
        if (!task.title) {
            message.textContent = T("Gib deiner Aufgabe einen Namen.","Add a task title.");
            titleInput.focus();
            return;
        }
        if (!validTask(task) || task.deadline < today) {
            message.textContent = T("Prüfe den Aufwand und wähle einen Abgabetermin ab heute.","Check the duration and select a deadline from today onwards.");
            return;
        }
        const original = state.tasks.find(item => item.id === editing);
        if (original) {
            Object.assign(original,{ title:task.title,minutes:task.minutes,deadline:task.deadline });
        } else {
            state.tasks.push(task);
        }
        resetEdit();
        applyChange(original ? T("Änderung gespeichert.","Changes saved.") : T("Aufgabe hinzugefügt.","Task added."));
        titleInput.focus();
    }

    function toggleTask(event) {
        const checkbox = event.target.closest("[data-complete]");
        if (!checkbox) return;
        const index = state.tasks.findIndex(task => task.id === checkbox.dataset.complete);
        if (index === -1) return;
        const task = state.tasks[index];
        task.done = checkbox.checked;
        applyChange(task.done ? T("Aufgabe erledigt.","Task complete.") : T("Aufgabe wieder offen.","Task reopened."));
        taskList.children[index].querySelector("[data-complete]").focus();
    }

    function removeTask(event) {
        const button = event.target.closest("[data-remove]");
        if (!button) return;
        const index = state.tasks.findIndex(task => task.id === button.dataset.remove);
        if (index === -1) return;
        const [task] = state.tasks.splice(index, 1);
        removed = {task,index};
        if (editing === task.id) resetEdit();
        applyChange(T("Aufgabe entfernt.","Task removed."));
        const nextRow = taskList.children[Math.min(index, taskList.children.length - 1)];
        if (nextRow) nextRow.querySelector("[data-remove]").focus();
        else exampleButton.focus();
    }

    cancel.onclick = () => { resetEdit();titleInput.focus(); };
    undo.onclick = () => {
        if (!removed) return;
        const {task,index} = removed;
        state.tasks.splice(index,0,task);
        removed = null;
        applyChange(T("Aufgabe wiederhergestellt.","Task restored."));
        taskList.children[index]?.querySelector("input")?.focus();
    };
    calendar.onclick = () => {
        if (isoDate(new Date()) !== today) render();
        if (currentPlan.plannedMinutes) FH.download(T("Lernplan","Study-plan") + "-" + today + ".ics", studyCalendar(currentPlan.days), "text/calendar");
    };
    FH.language(() => {message.textContent = ""; render();});
    form.addEventListener("submit", onSubmit);
    budget.addEventListener("change", () => {
        state.dailyMinutes = Number(budget.value);
        applyChange(T("Plan aktualisiert.","Plan updated."));
    });
    taskList.addEventListener("change", toggleTask);
    taskList.addEventListener("click", removeTask);
    exampleButton.addEventListener("click", () => {
        if (state.tasks.length) return;
        const start = isoDate(new Date());
        state.tasks = [
            newTask(T("Matheaufgaben lösen","Maths homework"), 45, addDays(start, 1)),
            newTask(T("Python-Übung abschliessen","Finish Python exercise"), 100, addDays(start, 3)),
            newTask(T("Präsentation vorbereiten","Prepare presentation"), 75, addDays(start, 5)),
        ];
        applyChange(T("Drei Beispielaufgaben hinzugefügt.","Added three sample tasks."));
        titleInput.focus();
    });
    window.addEventListener("focus", () => {
        if (isoDate(new Date()) !== today) render();
    });
    window.addEventListener("storage", event => {
        if (event.key !== storageKey && event.key !== null) return;
        state = readState();
        removed = null;
        if (editing && !state.tasks.some(item => item.id === editing)) resetEdit();
        render();
    });

    deadlineInput.min = today;
    deadlineInput.max = "9999-12-31";
    deadlineInput.value = addDays(today, 2);
    submit.disabled = false;
    budget.disabled = false;
    exampleButton.disabled = false;
    render();
})();
