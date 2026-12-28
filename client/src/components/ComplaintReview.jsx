// Admin: review complaints and warn, suspend or dismiss.
import api from '../api/client';
import useApi from '../hooks/useApi';
import { useToast } from '../context/ToastContext';
import { PageStatus, StatusBadge } from './ui';

export default function ComplaintReview() {
    const toast = useToast();
    const { data, error, loading, reload } = useApi('/complaints');

    const run = async (request) => {
        try {
            toast.success((await request()).message);
            reload();
        } catch (err) {
            toast.error(err.message);
        }
    };
    const decide = (c, action) => {
        const note = window.prompt(`${action[0].toUpperCase()}${action.slice(1)}: add a note (optional). Cancel to go back.`, '');
        if (note !== null) run(() => api.patch(`/complaints/${c.complaint_id}`, { action, note }));
    };

    return (
        <div className="admin_section mt_40">
            <h2>Complaints</h2>
            <PageStatus error={error} loading={loading && !data} />
            {data && (
                <div className="table_container">
                    <table className="data_table">
                        <thead><tr><th>Client</th><th>Lawyer</th><th>Complaint</th><th>Status</th><th>Action</th></tr></thead>
                        <tbody>
                            {data.complaints.length === 0 && <tr><td colSpan="5" className="text-center">No complaints.</td></tr>}
                            {data.complaints.map((c) => (
                                <tr key={c.complaint_id}>
                                    <td>{c.client_name}</td>
                                    <td>{c.lawyer_name}{Boolean(c.is_suspended) && <div className="dim">Suspended now</div>}</td>
                                    <td><strong>{c.category}</strong><div className="dim">{c.description}</div></td>
                                    <td>
                                        <StatusBadge status={c.status} />
                                        {c.decided_by_name && <div className="dim">by {c.decided_by_name}</div>}
                                        {c.admin_note && <div className="dim">{c.admin_note}</div>}
                                    </td>
                                    <td>
                                        {c.status === 'Open' && (
                                            <>
                                                <button type="button" className="btn_approve btn_small" onClick={() => decide(c, 'warn')}>Warn</button>{' '}
                                                <button type="button" className="btn_reject btn_small" onClick={() => decide(c, 'suspend')}>Suspend</button>{' '}
                                                <button type="button" className="btn_approve btn_small" onClick={() => decide(c, 'dismiss')}>Dismiss</button>
                                            </>
                                        )}
                                        {c.status === 'Suspended' && Boolean(c.is_suspended) && (
                                            <button type="button" className="btn_approve btn_small"
                                                onClick={() => run(() => api.delete(`/complaints/suspensions/${c.lawyer_id}`))}>Lift suspension</button>
                                        )}
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
            )}
        </div>
    );
}
