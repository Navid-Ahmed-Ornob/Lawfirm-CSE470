// /cases
//   client: every case they submitted, with Documents and Schedule buttons once a lawyer accepts it
//   lawyer: "Pending Approval" tab (accept / decline requests) and "My Cases" tab (status, documents, schedule)
import { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import api from '../api/client';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import useApi from '../hooks/useApi';
import BookingModal from '../components/BookingModal';
import { EmptyState, PageHeader, PageStatus, StatusBadge } from '../components/ui';
import { shortDate } from '../utils/format';

const BOOKABLE = ['Accepted', 'In Progress'];
const COMPLETED = ['Won', 'Lost', 'Settled', 'Withdrawn'];

function CaseActions({ item, onSchedule, isClient }) {
    return (
        <span className="nowrap" style={{ display: 'inline-flex', gap: '6px', flexWrap: 'wrap' }}>
            <Link to={`/messages?caseId=${item.case_id}`} className="btn_approve" style={{ background: '#3b82f6', color: '#fff' }}>
                💬 Message
            </Link>
            <Link to={`/cases/${item.case_id}/documents`} className="btn_approve btn_save">📂 Documents</Link>
            <Link to={`/cases/${item.case_id}/fees`} className="btn_approve" style={{ background: '#14b8a6', color: '#0f172a', fontWeight: 600 }}>
                💰 Fees
            </Link>
            {BOOKABLE.includes(item.status) && (
                <button type="button" className="btn_approve btn_receipt" onClick={() => onSchedule(item)}>
                    📅 Schedule
                </button>
            )}
            {isClient && COMPLETED.includes(item.status) && (
                <Link to={`/reviews?caseId=${item.case_id}`} className="btn_approve" style={{ background: '#eab308', color: '#0f172a', fontWeight: 'bold' }}>
                    ⭐ Review
                </Link>
            )}
        </span>
    );
}

function FeeAgreementModal({ caseInfo, feeTypes, busy, onClose, onSubmit }) {
    const [feeType, setFeeType] = useState(feeTypes[0] || 'Fixed');
    const [amount, setAmount] = useState('');
    const [terms, setTerms] = useState('');

    const submit = (e) => {
        e.preventDefault();
        onSubmit({ fee_type: feeType, amount: Number.parseFloat(amount), terms });
    };

    return (
        <div className="modal_backdrop" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
            <div className="modal_box" role="dialog" aria-modal="true" aria-label="Propose Fee Agreement" style={{ maxWidth: 520 }}>
                <div className="modal_head">
                    <div>
                        <h2>💰 Propose Fee Agreement</h2>
                        <p>{caseInfo.title} · Client: <strong className="gold">{caseInfo.other_name}</strong></p>
                    </div>
                    <button type="button" className="modal_close" onClick={onClose} aria-label="Close">✕</button>
                </div>
                <form className="login_form" onSubmit={submit} style={{ padding: '0 24px 24px' }}>
                    <div className="form_group">
                        <label htmlFor="fee_type">Fee Structure</label>
                        <select id="fee_type" value={feeType} onChange={(e) => setFeeType(e.target.value)} required>
                            {feeTypes.map((type) => <option key={type} value={type}>{type}</option>)}
                        </select>
                    </div>
                    <div className="form_group">
                        <label htmlFor="fee_amount">Amount (৳)</label>
                        <input id="fee_amount" type="number" min="1000" step="1000" placeholder="e.g., 25000"
                            value={amount} onChange={(e) => setAmount(e.target.value)} required />
                    </div>
                    <div className="form_group">
                        <label htmlFor="fee_terms">Terms & Conditions (optional)</label>
                        <textarea id="fee_terms"
                            placeholder="Explain what this fee covers, payment expectations, etc..."
                            value={terms} onChange={(e) => setTerms(e.target.value)} />
                    </div>
                    <div className="info_box" style={{ marginBottom: 16 }}>
                        The client must agree to these terms before the case officially starts. An invoice will be generated from this agreement once accepted.
                    </div>
                    <div style={{ display: 'flex', gap: 10, justifyContent: 'flex-end' }}>
                        <button type="button" className="btn_primary btn_gray" onClick={onClose} disabled={busy}>Cancel</button>
                        <button type="submit" className="btn_primary" disabled={busy}>
                            {busy ? 'Sending…' : 'Send Fee Agreement'}
                        </button>
                    </div>
                </form>
            </div>
        </div>
    );
}
function CloseCaseModal({ caseInfo, busy, onClose, onSubmit }) {
    const [outcome, setOutcome] = useState('Won');
    const [summary, setSummary] = useState('');

    const submit = (e) => {
        e.preventDefault();
        onSubmit({ outcome, summary });
    };

    return (
        <div className="modal_backdrop" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
            <div className="modal_box" role="dialog" aria-modal="true"
                aria-label="Close Case" style={{ maxWidth: 520 }}>
                <div className="modal_head">
                    <div>
                        <h2>Close Case</h2>
                        <p>{caseInfo.title}</p>
                    </div>
                    <button type="button" className="modal_close"
                        onClick={onClose} aria-label="Close">✕</button>
                </div>

                <form className="login_form" onSubmit={submit}
                    style={{ padding: '0 24px 24px' }}>
                    <div className="form_group">
                        <label htmlFor="case_outcome">Final Outcome</label>
                        <select id="case_outcome" value={outcome}
                            onChange={(e) => setOutcome(e.target.value)} required>
                            <option value="Won">Won</option>
                            <option value="Lost">Lost</option>
                            <option value="Settled">Settled</option>
                            <option value="Withdrawn">Withdrawn</option>
                        </select>
                    </div>

                    <div className="form_group">
                        <label htmlFor="outcome_summary">Outcome Summary</label>
                        <textarea id="outcome_summary"
                            placeholder="Briefly explain the final outcome..."
                            value={summary}
                            onChange={(e) => setSummary(e.target.value)}
                            maxLength={2000}
                            rows={4}
                            required />
                    </div>

                    <div className="info_box" style={{ marginBottom: 16 }}>
                        All invoices must be fully paid before this case can be closed.
                    </div>

                    <div style={{ display: 'flex', gap: 10, justifyContent: 'flex-end' }}>
                        <button type="button" className="btn_primary btn_gray"
                            onClick={onClose} disabled={busy}>Cancel</button>
                        <button type="submit" className="btn_primary"
                            disabled={busy || !summary.trim()}>
                            {busy ? 'Closing…' : 'Confirm Case Closure'}
                        </button>
                    </div>
                </form>
            </div>
        </div>
    );
}

/* ---------------- Client ---------------- */

function ClientCases({ data, onSchedule }) {
    return (
        <>
            <div className="text_right" style={{ marginBottom: 16 }}>
                <Link to="/lawyers" className="btn_primary">+ Submit a New Case</Link>
            </div>
            {data.cases.length === 0 ? (
                <EmptyState icon="📋" title="No cases yet">
                    Find a lawyer and submit your first case. You&apos;ll be notified when they respond.
                </EmptyState>
            ) : (
                <div className="table_container">
                    <table className="data_table">
                        <thead>
                            <tr>
                                <th>Case</th>
                                <th>Category</th>
                                <th>Lawyer</th>
                                <th>Submitted</th>
                                <th>Status</th>
                                <th>Actions</th>
                            </tr>
                        </thead>
                        <tbody>
                            {data.cases.map((c) => (
                                <tr key={c.case_id}>
                                    <td>
                                        <div style={{ fontWeight: 500 }}>{c.title}</div>
                                        {c.outcome_summary && (
                                            <div style={{
                                                marginTop: '8px',
                                                fontSize: '13px',
                                                color: 'var(--text-secondary)',
                                                whiteSpace: 'pre-wrap'
                                            }}>
                                                <strong>Final Outcome: {c.status}</strong>
                                                <p style={{ margin: '4px 0 0' }}>{c.outcome_summary}</p>
                                            </div>
                                        )}
                                    </td>
                                    <td>{c.case_type}</td>
                                    <td>{c.other_name}</td>
                                    <td>{shortDate(c.created_at)}</td>
                                    <td><StatusBadge status={c.status} /></td>
                                    <td>
                                        {c.status === 'Pending' && <span className="dim">Waiting for the lawyer</span>}
                                        {c.status === 'Awaiting Agreement' && (
                                            <Link to={`/cases/${c.case_id}/fees`} className="btn_approve" style={{ background: '#d4a843', color: '#0f172a', fontWeight: 600 }}>
                                                📝 Review Fee Agreement
                                            </Link>
                                        )}
                                        {c.status === 'Rejected' && <span className="dim">Declined</span>}
                                        {!['Pending', 'Awaiting Agreement', 'Rejected'].includes(c.status) && <CaseActions item={c} onSchedule={onSchedule} isClient={true} />}
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
            )}
        </>
    );
}

/* ---------------- Lawyer ---------------- */

function PendingRequests({ data, reload }) {
    const toast = useToast();
    const [busyId, setBusyId] = useState(null);
    const [accepting, setAccepting] = useState(null);

    const decline = async (item) => {
        if (!window.confirm(`Decline "${item.title}" from ${item.other_name}? This cannot be undone.`)) return;
        setBusyId(item.case_id);
        try {
            const result = await api.patch(`/cases/${item.case_id}/respond`, { action: 'decline' });
            toast.error(result.message);
            reload();
        } catch (err) {
            toast.error(err.message);
        } finally {
            setBusyId(null);
        }
    };

    const acceptWithFee = async (feeData) => {
        if (!accepting) return;
        setBusyId(accepting.case_id);
        try {
            const result = await api.patch(`/cases/${accepting.case_id}/respond`, {
                action: 'accept',
                ...feeData,
            });
            toast.success(result.message);
            setAccepting(null);
            reload();
        } catch (err) {
            toast.error(err.message);
        } finally {
            setBusyId(null);
        }
    };

    if (data.pending.length === 0) {
        return <EmptyState icon="📭" title="No pending requests">New case requests from clients will appear here.</EmptyState>;
    }

    return (
        <>
            {!data.isVerified && (
                <div className="alert alert-error">Your account must be verified by an admin before you can accept cases.</div>
            )}
            <div className="dashboard_grid">
                {data.pending.map((c) => (
                    <div className="dash_card pending_card request_card" key={c.case_id}>
                        <div className="card_header">
                            <h3>{c.title}</h3>
                            <span className="status_Pending">Pending</span>
                        </div>
                        <div className="card_details">
                            <p><strong>Client:</strong> {c.other_name}</p>
                            <p><strong>Category:</strong> {c.case_type}</p>
                            <p><strong>Submitted:</strong> {shortDate(c.created_at)}</p>
                            {c.incident_date && <p><strong>When it happened:</strong> {shortDate(c.incident_date)}</p>}
                            {c.parties_involved && <p><strong>Who is involved:</strong> {c.parties_involved}</p>}
                            {c.desired_outcome && <p><strong>Desired result:</strong> {c.desired_outcome}</p>}
                            {c.conflict && (
                                <div className="alert alert-error" style={{ marginTop: '12px' }}>
                                    <strong>⚠️ Conflict of Interest Detected</strong>
                                    <p>
                                        This request involves {c.conflict.opposing_party}, who is an
                                        opposing party in your active case "{c.conflict.title}".
                                    </p>
                                    <p>You cannot accept this case.</p>
                                </div>
                            )}
                        </div>
                        <p className="case_description"><strong>What happened:</strong> {c.description}</p>
                        <div className="request_actions">
                            <button
                                type="button"
                                className="btn_primary"
                                disabled={busyId === c.case_id || !data.isVerified || Boolean(c.conflict)}
                                onClick={() => setAccepting(c)}
                            >
                                {c.conflict ? 'Cannot Accept — Conflict' : 'Accept & Set Fee'}
                            </button>
                            <button type="button" className="btn_primary btn_gray" disabled={busyId === c.case_id}
                                onClick={() => decline(c)}>Decline</button>
                        </div>
                    </div>
                ))}
            </div>
            {accepting && (
                <FeeAgreementModal
                    caseInfo={accepting}
                    feeTypes={data.feeTypes || ['Fixed', 'Per Hearing', 'Per Appearance']}
                    busy={busyId === accepting.case_id}
                    onClose={() => setAccepting(null)}
                    onSubmit={acceptWithFee}
                />
            )}
        </>
    );
}

function StatusForm({ item, statuses, onSave }) {
    const [status, setStatus] = useState(item.status);
    return (
        <form className="status_form" onSubmit={(e) => { e.preventDefault(); onSave(item, status); }}>
            <select value={status} onChange={(e) => setStatus(e.target.value)} aria-label={`Status of ${item.title}`}>
                {statuses.map((s) => <option key={s} value={s}>{s}</option>)}
            </select>
            <button type="submit" disabled={status === item.status}>Update</button>
        </form>
    );
}

function LawyerCaseTable({ data, reload, onSchedule }) {
    const toast = useToast();
    const [closing, setClosing] = useState(null);
    const [closingBusy, setClosingBusy] = useState(false);

    const closeCase = async (details) => {
        if (!closing) return;

        setClosingBusy(true);
        try {
            const result = await api.patch(`/cases/${closing.case_id}/close`, details);
            toast.success(result.message);
            setClosing(null);
            reload();
        } catch (err) {
            toast.error(err.message);
        } finally {
            setClosingBusy(false);
        }
    };

    const saveStatus = async (item, status) => {
        try {
            const result = await api.patch(`/cases/${item.case_id}/status`, { status });
            toast.success(result.message);
            reload();
        } catch (err) {
            toast.error(err.message);
        }
    };

    if (data.cases.length === 0) {
        return <EmptyState icon="📂" title="No cases yet">Cases you accept will appear here.</EmptyState>;
    }

    return (
        <>
        <div className="table_container">
            <table className="data_table">
                <thead>
                    <tr>
                        <th>Case</th>
                        <th>Client</th>
                        <th>Category</th>
                        <th>Status</th>
                        <th>Update Status</th>
                        <th>Actions</th>
                    </tr>
                </thead>
                <tbody>
                    {data.cases.map((c) => (
                        <tr key={c.case_id}>
                            <td style={{ fontWeight: 500 }}>{c.title}</td>
                            <td>{c.other_name}</td>
                            <td>{c.case_type}</td>
                            <td><StatusBadge status={c.status} /></td>
                            <td>
                                {c.status === 'Awaiting Agreement' ? (
                                    <span className="dim">Waiting for client</span>
                                ) : (
                                    <StatusForm key={c.status} item={c} statuses={data.statuses} onSave={saveStatus} />
                                )}
                            </td>
                            <td>
                                {c.status === 'Awaiting Agreement' ? (
                                    <Link to={`/cases/${c.case_id}/fees`} className="btn_approve" style={{ background: '#14b8a6', color: '#0f172a', fontWeight: 600 }}>
                                        💰 View Agreement
                                    </Link>
                                ) : (
                                    <>
                                        <CaseActions item={c} onSchedule={onSchedule} isClient={false} />
                                        {['Accepted', 'In Progress', 'Waiting for Documents', 'Scheduled for Hearing'].includes(c.status) && (
                                            <button
                                                type="button"
                                                className="btn_primary"
                                                style={{ marginTop: 6 }}
                                                onClick={() => setClosing(c)}
                                            >
                                                Close Case
                                            </button>
                                        )}
                                    </>
                                )}
                            </td>
                        </tr>
                    ))}
                </tbody>
            </table>
        </div>
            {closing && (
                <CloseCaseModal
                    caseInfo={closing}
                    busy={closingBusy}
                    onClose={() => setClosing(null)}
                    onSubmit={closeCase}
                />
            )}
        </>
    );
}

/* ---------------- Page ---------------- */

export default function Cases() {
    const { user } = useAuth();
    const { data, error, loading, reload } = useApi('/cases');
    const [params, setParams] = useSearchParams();
    const [booking, setBooking] = useState(null);
    const isLawyer = user.role === 'lawyer';
    const tab = params.get('tab') === 'pending' ? 'pending' : 'cases';

    return (
        <main>
            <section className="dashboard dashboard_section">
                <PageHeader title={isLawyer ? '📋 Cases' : '📋 My Cases'}>
                    <p>{isLawyer ? 'Answer new case requests and manage the cases you have accepted.' : 'Track the cases you have sent to lawyers.'}</p>
                </PageHeader>
                <PageStatus error={error} loading={loading && !data} />

                {data && isLawyer && (
                    <>
                        <div className="tab_bar" role="tablist">
                            <button type="button" role="tab" aria-selected={tab === 'pending'}
                                className={`tab_button ${tab === 'pending' ? 'active' : ''}`}
                                onClick={() => setParams({ tab: 'pending' })}>
                                Pending Approval
                                {data.pending.length > 0 && <span className="card_badge">{data.pending.length}</span>}
                            </button>
                            <button type="button" role="tab" aria-selected={tab === 'cases'}
                                className={`tab_button ${tab === 'cases' ? 'active' : ''}`}
                                onClick={() => setParams({})}>
                                My Cases
                            </button>
                        </div>
                        {tab === 'pending'
                            ? <PendingRequests data={data} reload={reload} />
                            : <LawyerCaseTable data={data} reload={reload} onSchedule={setBooking} />}
                    </>
                )}

                {data && !isLawyer && <ClientCases data={data} onSchedule={setBooking} />}
            </section>

            {booking && (
                <BookingModal
                    caseInfo={booking}
                    role={user.role}
                    onClose={() => setBooking(null)}
                    onDone={() => setBooking(null)}
                />
            )}
        </main>
    );
}
