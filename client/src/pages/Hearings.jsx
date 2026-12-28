// /hearings — lawyer: record hearing dates and outcomes; client: see upcoming and past hearings.
import { useState } from 'react';
import api from '../api/client';
import useApi from '../hooks/useApi';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { PageHeader, PageStatus } from '../components/ui';
import { shortDate } from '../utils/format';

/** Summary and next court date for a hearing that has happened. */
function OutcomeForm({ hearing, today, run }) {
    const [summary, setSummary] = useState('');
    const [next, setNext] = useState('');
    const submit = (e) => {
        e.preventDefault();
        run(() => api.patch(`/hearings/${hearing.hearing_id}`, { summary, next_hearing_date: next }));
    };
    return (
        <form onSubmit={submit}>
            <div className="form_group">
                <label htmlFor={`s${hearing.hearing_id}`}>What happened?</label>
                <textarea id={`s${hearing.hearing_id}`} required maxLength={2000} value={summary}
                    onChange={(e) => setSummary(e.target.value)} />
            </div>
            <div className="form_group">
                <label htmlFor={`n${hearing.hearing_id}`}>Next court date (optional)</label>
                <input id={`n${hearing.hearing_id}`} type="date" min={today} value={next} onChange={(e) => setNext(e.target.value)} />
            </div>
            <button type="submit" className="btn_approve">Save outcome</button>
        </form>
    );
}

export default function Hearings() {
    const { user } = useAuth();
    const toast = useToast();
    const { data, error, loading, reload } = useApi('/hearings');
    const [form, setForm] = useState({ case_id: '', hearing_date: '' });
    const isLawyer = user.role === 'lawyer';
    const change = (e) => setForm({ ...form, [e.target.name]: e.target.value });

    const run = async (request) => {
        try {
            toast.success((await request()).message);
            reload();
        } catch (err) {
            toast.error(err.message);
        }
    };
    const add = (e) => {
        e.preventDefault();
        run(() => api.post('/hearings', form));
    };

    const upcoming = data ? data.hearings.filter((h) => !h.summary && h.hearing_date >= data.today) : [];
    // Lawyers also see past hearings that still need a summary; today's appears in both lists.
    const waiting = data && isLawyer ? data.hearings.filter((h) => !h.summary && h.hearing_date <= data.today) : [];
    const past = data ? data.hearings.filter((h) => h.summary || h.hearing_date < data.today).reverse() : [];

    const table = (rows, empty, lastHeading, lastCell) => (
        <div className="table_container">
            <table className="data_table">
                <thead>
                    <tr><th>Date</th><th>Case</th><th>{isLawyer ? 'Client' : 'Lawyer'}</th><th>{lastHeading}</th></tr>
                </thead>
                <tbody>
                    {rows.length === 0 && <tr><td colSpan="4" className="text-center">{empty}</td></tr>}
                    {rows.map((h) => (
                        <tr key={h.hearing_id}>
                            <td>{shortDate(h.hearing_date)}</td>
                            <td>
                                {h.case_title}
                                <div className="dim">{[h.court_name, h.case_number].filter(Boolean).join(', ')}</div>
                            </td>
                            <td>{isLawyer ? h.client_name : h.lawyer_name}</td>
                            <td>{lastCell(h)}</td>
                        </tr>
                    ))}
                </tbody>
            </table>
        </div>
    );

    return (
        <main>
            <section className="dashboard">
                <PageHeader title="Hearings">
                    <p>{isLawyer ? 'Record court dates and what happened at each hearing.' : 'Your court dates and what happened at each one.'}</p>
                </PageHeader>
                <PageStatus error={error} loading={loading && !data} />
                {data && (
                    <>
                        {isLawyer && (
                            <div className="dashboard_section">
                                <h2>Add a hearing date</h2>
                                <form onSubmit={add}>
                                    <div className="form_group">
                                        <label htmlFor="h_case">Case</label>
                                        <select id="h_case" name="case_id" required value={form.case_id} onChange={change}>
                                            <option value="">Choose a case</option>
                                            {data.cases.map((c) => <option key={c.case_id} value={c.case_id}>{c.title}</option>)}
                                        </select>
                                    </div>
                                    <div className="form_group">
                                        <label htmlFor="h_date">Hearing date</label>
                                        <input id="h_date" type="date" name="hearing_date" required value={form.hearing_date} onChange={change} />
                                    </div>
                                    <button type="submit" className="btn_primary">Save date</button>
                                </form>
                            </div>
                        )}

                        <div className="dashboard_section">
                            <h2>Upcoming hearings</h2>
                            {table(upcoming, 'No upcoming hearings.', isLawyer ? 'Action' : 'When', (h) => {
                                if (!isLawyer) return h.hearing_date === data.today ? 'Today' : 'Scheduled';
                                return (
                                    <button type="button" className="btn_reject"
                                        onClick={() => window.confirm('Remove this hearing date?') && run(() => api.delete(`/hearings/${h.hearing_id}`))}>
                                        Remove
                                    </button>
                                );
                            })}
                        </div>

                        {waiting.length > 0 && (
                            <div className="dashboard_section">
                                <h2>Waiting for a summary</h2>
                                {table(waiting, '', 'Outcome', (h) => <OutcomeForm hearing={h} today={data.today} run={run} />)}
                            </div>
                        )}

                        <div className="dashboard_section">
                            <h2>Past hearings</h2>
                            {table(past, 'No past hearings yet.', 'Summary', (h) => (
                                <>
                                    {h.summary || <span className="dim">Summary not added yet</span>}
                                    {h.next_hearing_date && <div className="dim">Next court date: {shortDate(h.next_hearing_date)}</div>}
                                </>
                            ))}
                        </div>
                    </>
                )}
            </section>
        </main>
    );
}
