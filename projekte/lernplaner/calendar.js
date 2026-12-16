(() => {
    // RFC 5545 floating local time. Fold lines by UTF-8 byte length, never through a character.
    const encoder = new TextEncoder();
    function fold(line) {
        let result = "", bytes = 0;
        for (const c of line) {
            const width = encoder.encode(c).length;
            if (bytes + width > 75) {
                result += "\r\n ";
                bytes = 1;
            }
            result += c;
            bytes += width;
        }
        return result;
    }
    function escapeText(value) {
        return String(value).replace(/\\/g,"\\\\").replace(/\r\n|[\r\n]/g,"\\n").replace(/[,;]/g,"\\$&");
    }
    function time(min) {
        const hh = String(Math.floor(min / 60)).padStart(2, "0");
        const mm = String(min % 60).padStart(2, "0");
        return "T" + hh + mm + "00";
    }
    function calendar(days, now = new Date()) {
        const lines = ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//Finn Holle//Lernplaner//DE", "CALSCALE:GREGORIAN"];
        const stamp = now.toISOString().slice(0,19).replace(/[-:]/g,"") + "Z";
        for (const day of days) {
            const date = day.date.replaceAll("-", "");
            let start = 18 * 60;
            for (const slot of day.slots) {
                lines.push("BEGIN:VEVENT", "UID:" + escapeText(slot.taskId) + "-" + date + "@finnholle.ch",
                    "DTSTAMP:" + stamp, "DTSTART:" + date + time(start), "DTEND:" + date + time(start + slot.minutes),
                    "SUMMARY:" + escapeText(slot.title), "END:VEVENT");
                start += slot.minutes;
            }
        }
        lines.push("END:VCALENDAR");
        return lines.map(fold).join("\r\n") + "\r\n";
    }
    globalThis.studyCalendar = calendar;
})();
