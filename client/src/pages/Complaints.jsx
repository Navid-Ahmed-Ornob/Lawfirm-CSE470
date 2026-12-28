// /complaints — client: file a complaint about a lawyer and follow the decision.
import { useState } from 'react';
import api from '../api/client';
import useApi from '../hooks/useApi';
import { useToast } from '../context/ToastContext';
import { PageHeader, PageStatus, StatusBadge } from '../components/ui';
import { dateTime } from '../utils/format';

const EMPTY = { lawyer_id: '', category: '', description: '' };

export default function Complaints() {
    const toast = useToast();
    const { data, error, loading, reload } = useApi('/complaints');
    const [form, setForm] = useState(EMPTY);
    const change = (e) => setForm({ ...form, [e.target.name]: e.target.value });

    const submit = async (e) => {
        e.preventDefault();
        try {
            const result = await api.post('/complaints', form);
            toast.success(result.message);
            setForm(EMPTY);
            reload();
        } catch (err) {
            toast.error(err.message);
        }
    };

    return (
        <main>
            <section className="dashboard">
                <PageHeader title="Complaints">
                    <p>Report a problem with a lawyer. An admin reviews every complaint.</p>
                </PageHeader>
                <PageStatus error={error} loading={loading && !data} />
                {data && (
                    <>
                        <div className="dashboard_section">
                            <h2>File a complaint</h2>
                            {data.lawyers.length === 0 ? (
                                <p>You can file a complaint once you have a case or appointment with a lawyer.</p>
                            ) : (
                                <form onSubmit={submit}>
                                    <div className="form_group">
                                        <label htmlFor="cp_lawyer">Lawyer</label>
                                        <select id="cp_lawyer" name="lawyer_id" required value={form.lawyer_id} onChange={change}>
                                            <option value="">Choose a lawyer</option>
                                            {data.lawyers.map((l) => <option key={l.lawyer_id} value={l.lawyer_id}>{l.full_name}</option>)}
                                        </select>
                                    </div>
                                    <div className="form_group">
                                        <label htmlFor="cp_type">Problem</label>
                                        <select id="cp_type" name="category" required value={form.category} onChange={change}>
                                            <option value="">Choose a type</option>
                                            {data.categories.map((c) => <option key={c}>{c}</option>)}
                                        </select>
                                    </div>
                                    <div className="form_group">
                                        <label htmlFor="cp_text">What happened?</label>
                                        <textarea id="cp_text" name="description" required minLength={20} maxLength={2000}
                                            value={form.description} onChange={change} />
                                    </div>
                                    <button type="submit" className="btn_primary">Send complaint</button>
                                </form>
                            )}
                        </div>
                        <div className="dashboard_section">
                            <h2>My complaints</h2>
                            <div className="table_container">
                                <table className="data_table">
                                    <thead><tr><th>Lawyer</th><th>Problem</th><th>Filed</th><th>Status</th><th>Admin note</th></tr></thead>
                                    <tbody>
                                        {data.complaints.length === 0 && <tr><td colSpan="5" className="text-center">No complaints yet.</td></tr>}
                                        {data.complaints.map((c) => (
                                            <tr key={c.complaint_id}>
                                                <td>{c.lawyer_name}</td>
                                                <td>{c.category}<div className="dim">{c.description}</div></td>
                                                <td>{dateTime(c.created_at)}</td>
                                                <td><StatusBadge status={c.status} /></td>
                                                <td>{c.admin_note || '—'}</td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            </div>
                        </div>
                    </>
                )}
            </section>
        </main>
    );
}
