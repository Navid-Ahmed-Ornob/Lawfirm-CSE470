// Day-before hearing reminders: checked at server start, every hour, and after a date is added.
const Hearing = require('../models/Hearing');
const Notification = require('../models/Notification');
const { today, prettyDate } = require('./dates');

async function sendDueReminders() {
    try {
        const next = new Date(`${today()}T00:00:00Z`);
        next.setUTCDate(next.getUTCDate() + 1);
        const tomorrow = next.toISOString().slice(0, 10);

        for (const h of await Hearing.dueForReminder(tomorrow)) {
            if (!(await Hearing.claimReminder(h.hearing_id))) continue;
            const court = h.court_name ? ` at ${h.court_name}` : '';
            await Notification.push(
                h.user_id,
                `Reminder: your hearing for "${h.title}" is tomorrow, ${prettyDate(tomorrow)}${court}.`.slice(0, 255),
                '/hearings'
            );
        }
    } catch (err) {
        console.error('Hearing reminders failed:', err.message);
    }
}

function startHearingReminders() {
    sendDueReminders();
    setInterval(sendDueReminders, 60 * 60 * 1000).unref();
}

module.exports = { sendDueReminders, startHearingReminders };
