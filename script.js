(() => {
    const root = document.documentElement;
    const toggle = document.querySelector("[data-theme-toggle]");
    if (toggle) {
        function setTheme(dark) {
            root.dataset.theme = dark ? "dark" : "light";
            toggle.setAttribute("aria-pressed", String(dark));
            toggle.title = dark ? "Hellen Modus einschalten" : "Dunklen Modus einschalten";
            document.querySelector('meta[name="theme-color"]').content = dark ? "#0e1422" : "#ffffff";
        }
        setTheme(root.dataset.theme === "dark");
        toggle.hidden = false;
        toggle.addEventListener("click", () => {
            setTheme(root.dataset.theme !== "dark");
            try {
                localStorage.setItem("finnholle:theme", root.dataset.theme);
            } catch { /* Nur für diese Seite umschalten. */ }
        });
    }

    const menuToggle = document.querySelector("[data-menu-toggle]");
    const menu = document.querySelector("[data-site-menu]");
    if (menuToggle && menu) {
        menuToggle.hidden = false;
        root.classList.add("has-menu");
        const open = () => menu.hasAttribute("data-open");
        function setMenu(isOpen) {
            menu.toggleAttribute("data-open", isOpen);
            menuToggle.setAttribute("aria-expanded", String(isOpen));
        }
        menuToggle.addEventListener("click", () => setMenu(!open()));
        menu.addEventListener("click", event => {
            if (event.target.closest("a")) setMenu(false);
        });
        document.addEventListener("keydown", event => {
            if (event.key === "Escape" && open()) {
                setMenu(false);
                menuToggle.focus();
            }
        });
        function closeOutside(event) {
            if (open() && !menu.contains(event.target) && !menuToggle.contains(event.target)) setMenu(false);
        }
        document.addEventListener("pointerdown", closeOutside);
        document.addEventListener("focusin", closeOutside);
        window.addEventListener("pageshow", () => setMenu(false));
        window.matchMedia("(min-width: 761px)").addEventListener("change", () => setMenu(false));

        const skills = document.getElementById("skills");
        const start = menu.querySelector('[aria-current="page"]');
        const skillsLink = menu.querySelector('[href="#skills"]');
        if (skills && start && skillsLink && "IntersectionObserver" in window) {
            new IntersectionObserver(([entry]) => {
                if (entry.isIntersecting) {
                    start.removeAttribute("aria-current");
                    skillsLink.setAttribute("aria-current", "location");
                } else {
                    skillsLink.removeAttribute("aria-current");
                    start.setAttribute("aria-current", "page");
                }
            }, {rootMargin: "-15% 0px -22% 0px"}).observe(skills);
        }
    }

    const form = document.getElementById("contactForm");
    if (!form) return;
    const submit = document.getElementById("submitButton");
    const status = document.getElementById("form-status");
    const fields = ["name", "email", "subject", "message"].map(name => form.elements.namedItem(name));
    const buttonLabel = submit.textContent;
    const recipient = document.getElementById("contact-email").textContent.trim();
    submit.disabled = false;

    function setStatus(message, state) {
        status.dataset.state = state;
        status.textContent = message;
    }

    // Erst beim Senden Kontakt mit dem externen Dienst aufnehmen.
    async function loadEmailClient() {
        if (!window.emailjs) {
            await new Promise((resolve, reject) => {
                const sdk = document.createElement("script");
                sdk.src = "https://cdn.jsdelivr.net/npm/@emailjs/browser@3/dist/email.min.js";
                sdk.onload = resolve;
                sdk.onerror = reject;
                document.head.append(sdk);
            });
        }
        return window.emailjs;
    }

    form.addEventListener("submit", async event => {
        event.preventDefault();
        if (submit.disabled) return;
        const values = fields.map(field => field.value.trim());
        const emptyIndex = values.indexOf("");
        if (emptyIndex !== -1) {
            setStatus("Bitte fülle alle Felder aus.", "error");
            fields[emptyIndex].focus();
            return;
        }

        const [name, email, subject, message] = values;
        submit.disabled = true;
        submit.textContent = "Wird gesendet …";
        setStatus("Deine Nachricht wird gesendet …", "pending");
        try {
            const client = await loadEmailClient();
            const config = EMAILJS_CONFIG;
            client.init(config.PUBLIC_KEY);
            const result = await client.send(config.SERVICE_ID, config.TEMPLATE_ID, {
                to_name: "Finn Holle",
                to_email: recipient,
                to: recipient,
                from_name: name,
                from_email: email,
                reply_to: email,
                user_email: email,
                email,
                subject,
                message,
            });
            if (result.status !== 200) throw new Error("Versand fehlgeschlagen");
            if (fields.every((field, i) => field.value.trim() === values[i])) form.reset();
            setStatus("Danke für deine Nachricht. Ich melde mich bei dir.", "success");
        } catch {
            setStatus("Versand fehlgeschlagen. Deine Eingaben bleiben erhalten. Schreib mir direkt an " + recipient + ".", "error");
        } finally {
            submit.disabled = false;
            submit.textContent = buttonLabel;
        }
    });
})();
