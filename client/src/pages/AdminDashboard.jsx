// Admin panel: platform charts, lawyer verification, verification history, and activity history (#25).
import { useState } from 'react';
import api, { queryString } from '../api/client';
import useApi from '../hooks/useApi';
import { useToast } from '../context/ToastContext';
import ComplaintReview from '../components/ComplaintReview';
import { DonutChart } from '../components/Charts';
import { PageHeader, PageStatus, StatusBadge } from '../components/ui';
import { dateTime } from '../utils/format';

const VERIFICATION_COLORS = { Verified: '#22c55e', Pending: '#d4a843', Rejected: '#ef4444' };
const EMPTY_ACTIVITY_FILTERS = { user: '', role: '', action: '', entity_type: '', from: '', to: '' };

function prettyLabel(value) {
    return String(value || '').replace(/_/g, ' ').replace(/\b\w/g, (ch) => ch.toUpperCase());
}

function ActivityHistorySection() {
    const [form, setForm] = useState(EMPTY_ACTIVITY_FILTERS);
    const [applied, setApplied] = useState(EMPTY_ACTIVITY_FILTERS);
    const { data, error, loading } = useApi(`/admin/activity${queryString(applied)}`);

    const hasFilters = Object.values(applied).some(Boolean);
    const change = (e) => setForm({ ...form, [e.target.name]: e.target.value });
    const submit = (e) => {
        e.preventDefault();
        setApplied({ ...form });
    };
    const clear = () => {
        setForm(EMPTY_ACTIVITY_FILTERS);
        setApplied(EMPTY_ACTIVITY_FILTERS);
    };

    return (
        <div className="admin_section mt_40">
            <h2>Activity History</h2>

            <form className="search_form" onSubmit={submit} style={{ marginBottom: 18 }}>
                <div className="form_group inline_form_group">
                    <input type="text" name="user" placeholder="Search by user name..." value={form.user} onChange={change} />
                </div>
                <div className="form_group inline_form_group">
                    <select name="role" value={form.role} onChange={change}>
                        <option value="">All Roles</option>
                        <option value="client">Client</option>
                        <option value="lawyer">Lawyer</option>
                        <option value="admin">Admin</option>
                    </select>
                </div>
                <div className="form_group inline_form_group">
                    <select name="action" value={form.action} onChange={change}>
                        <option value="">All Actions</option>
                        {(data?.filters?.actions || []).map((a) => (
                            <option key={a} value={a}>{prettyLabel(a)}</option>
                        ))}
                    </select>
                </div>
                <div className="form_group inline_form_group">
                    <select name="entity_type" value={form.entity_type} onChange={change}>
                        <option value="">All Entities</option>
                        {(data?.filters?.entityTypes || []).map((t) => (
                            <option key={t} value={t}>{prettyLabel(t)}</option>
                        ))}
                    </select>
                </div>
                <div className="form_group inline_form_group">
                    <input type="date" name="from" value={form.from} onChange={change} aria-label="From date" />
                </div>
                <div className="form_group inline_form_group">
                    <input type="date" name="to" value={form.to} onChange={change} aria-label="To date" />
                </div>
                <div className="form_group inline_form_group">
                    <input type="submit" value="Filter" className="btn_primary" />
                </div>
                {hasFilters && (
                    <button type="button" className="btn_clear" onClick={clear}
                        style={{ marginLeft: 8, color: '#94a3b8', textDecoration: 'underline', fontSize: '0.9rem', alignSelf: 'center', background: 'none', border: 'none', cursor: 'pointer' }}>
                        Clear
                    </button>
                )}
            </form>

            {error && <div className="alert alert-error">{error}</div>}
            <div className="table_container">
                <table className="data_table">
                    <thead>
                        <tr>
                            <th>Time</th>
                            <th>User</th>
                            <th>Role</th>
                            <th>Action</th>
                            <th>Entity</th>
                            <th>Details</th>
                        </tr>
                    </thead>
                    <tbody>
                        {loading && !data ? (
                            <tr><td colSpan="6" className="text-center">Loading activity history…</td></tr>
                        ) : !data || data.logs.length === 0 ? (
                            <tr><td colSpan="6" className="text-center">No activity logs found matching these filters.</td></tr>
                        ) : (
                            data.logs.map((log) => (
                                <tr key={log.log_id}>
                                    <td className="nowrap">{dateTime(log.created_at)}</td>
                                    <td>{log.user_name}</td>
                                    <td>{prettyLabel(log.user_role)}</td>
                                    <td>{prettyLabel(log.action)}</td>
                                    <td className="nowrap">
                                        {prettyLabel(log.entity_type)}{log.entity_id ? ` #${log.entity_id}` : ''}
                                    </td>
                                    <td>{log.details || '—'}</td>
                                </tr>
                            ))
                        )}
                    </tbody>
                </table>
            </div>
        </div>
    );
}

export default function AdminDashboard() {
    const { data, error, loading, reload } = useApi('/dashboard/admin');
    const toast = useToast();

    const verify = async (lawyer, action) => {
        const verb = action === 'approve' ? 'Approve' : 'Reject';
        if (!window.confirm(`${verb} ${lawyer.full_name}?`)) return;
        try {
            const result = await api.patch(`/admin/lawyers/${lawyer.lawyer_id}/verification`, { action });
            action === 'approve' ? toast.success(result.message) : toast.error(result.message);
            reload();
        } catch (err) {
            toast.error(err.message);
        }
    };

    return (
        <main>
            <section className="dashboard">
                <PageHeader title="Admin Panel">
                    <p className="role_badge admin_badge">Administrator</p>
                </PageHeader>
                <PageStatus error={error} loading={loading && !data} />

                {data && (
                    <>
                        <div className="chart_row">
                            <div className="chart_card_box">
                                <h3>Platform Cases</h3>
                                <DonutChart chart={data.caseChart} empty="No cases yet." />
                            </div>
                            <div className="chart_card_box">
                                <h3>Lawyer Verification</h3>
                                <DonutChart chart={data.verificationChart} empty="No lawyers yet." colors={VERIFICATION_COLORS} />
                            </div>
                        </div>

                        <div className="admin_section">
                            <h2>Pending Lawyer Verifications</h2>
                            <div className="table_container">
                                <table className="data_table">
                                    <thead>
                                        <tr>
                                            <th>Name</th>
                                            <th>Specialization</th>
                                            <th>Location</th>
                                            <th>Experience</th>
                                            <th>Document</th>
                                            <th>Action</th>
                                        </tr>
                                    </thead>
                                    <tbody>
                                        {data.pendingLawyers.length === 0 ? (
                                            <tr><td colSpan="6" className="text-center">No pending verifications. All caught up!</td></tr>
                                        ) : (
                                            data.pendingLawyers.map((l) => (
                                                <tr key={l.lawyer_id}>
                                                    <td>{l.full_name}</td>
                                                    <td>{l.specialization}</td>
                                                    <td>{l.location}</td>
                                                    <td>{l.experience_years} yrs</td>
                                                    <td>
                                                        {l.has_document ? (
                                                            <a href={`/api/admin/lawyers/${l.lawyer_id}/document`} target="_blank" rel="noreferrer"
                                                                style={{ color: '#fbbf24', textDecoration: 'underline' }}>View Doc</a>
                                                        ) : (
                                                            <span className="muted">None</span>
                                                        )}
                                                    </td>
                                                    <td>
                                                        <button type="button" className="btn_approve btn_small" style={{ marginRight: 5 }}
                                                            onClick={() => verify(l, 'approve')}>Approve</button>
                                                        <button type="button" className="btn_reject btn_small"
                                                            onClick={() => verify(l, 'reject')}>Reject</button>
                                                    </td>
                                                </tr>
                                            ))
                                        )}
                                    </tbody>
                                </table>
                            </div>
                        </div>

                        <div className="admin_section mt_40">
                            <h2>Verification History</h2>
                            <div className="table_container">
                                <table className="data_table">
                                    <thead>
                                        <tr>
                                            <th>Lawyer</th>
                                            <th>Specialization</th>
                                            <th>Decision</th>
                                            <th>Approved / Rejected By</th>
                                            <th>Date</th>
                                        </tr>
                                    </thead>
                                    <tbody>
                                        {data.verificationHistory.length === 0 ? (
                                            <tr><td colSpan="5" className="text-center">No verification decisions yet.</td></tr>
                                        ) : (
                                            data.verificationHistory.map((l) => (
                                                <tr key={l.lawyer_id}>
                                                    <td>{l.full_name}</td>
                                                    <td>{l.specialization}</td>
                                                    <td><StatusBadge status={l.verification_status} /></td>
                                                    <td>{l.verified_by_name || '—'}</td>
                                                    <td>{l.verified_at ? dateTime(l.verified_at) : '—'}</td>
                                                </tr>
                                            ))
                                        )}
                                    </tbody>
                                </table>
                            </div>
                        </div>

                        <ComplaintReview />

                        <ActivityHistorySection />
                    </>
                )}
            </section>
        </main>
    );
}
