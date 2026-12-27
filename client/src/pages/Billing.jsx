// /billing — Payment and Billing System (Feature #6).
// Clients: view invoices, make full or partial (installment) payments, track balance & payment history.
// Lawyers: track earnings & due balances, issue/add charges, update due dates, view payment history.
import { useState } from 'react';
import { Link } from 'react-router-dom';
import api from '../api/client';
import { useToast } from '../context/ToastContext';
import useApi from '../hooks/useApi';
import { EmptyState, PageHeader, PageStatus, StatusBadge } from '../components/ui';
import { dateTime, money, shortDate, todayISO } from '../utils/format';

function PaymentModal({ invoice, methods, busy, onClose, onSubmit }) {
    const [amount, setAmount] = useState(invoice.balance_due.toFixed(2));
    const [method, setMethod] = useState(methods[0] || 'Card');
    const [referenceNo, setReferenceNo] = useState('');
    const [note, setNote] = useState('');

    const submit = (e) => {
        e.preventDefault();
        onSubmit({
            amount: Number.parseFloat(amount),
            payment_method: method,
            reference_no: referenceNo.trim(),
            note: note.trim(),
        });
    };

    return (
        <div className="modal_backdrop" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
            <div className="modal_box" role="dialog" aria-modal="true" aria-label="Make Payment" style={{ maxWidth: 480 }}>
                <div className="modal_head">
                    <div>
                        <h2>💳 Pay Invoice #{String(invoice.invoice_id).padStart(5, '0')}</h2>
                        <p>{invoice.case_title} · Lawyer: <strong className="gold">{invoice.other_name}</strong></p>
                    </div>
                    <button type="button" className="modal_close" onClick={onClose} aria-label="Close">✕</button>
                </div>

                <form className="login_form" onSubmit={submit} style={{ padding: '0 24px 24px' }}>
                    <div className="profile_summary" style={{ marginBottom: 16 }}>
                        <div className="profile_item">
                            <strong>Total Invoice</strong>
                            <span>{money(invoice.total_amount)}</span>
                        </div>
                        <div className="profile_item">
                            <strong>Already Paid</strong>
                            <span>{money(invoice.paid_amount)}</span>
                        </div>
                        <div className="profile_item">
                            <strong>Remaining Balance</strong>
                            <span className="gold">{money(invoice.balance_due)}</span>
                        </div>
                    </div>

                    <div className="form_group">
                        <label htmlFor="pay_amount">Payment Amount (৳) — Full or Partial Installment</label>
                        <input
                            id="pay_amount"
                            type="number"
                            min="0.01"
                            max={invoice.balance_due.toFixed(2)}
                            step="0.01"
                            value={amount}
                            onChange={(e) => setAmount(e.target.value)}
                            required
                        />
                        <div style={{ display: 'flex', gap: 8, marginTop: 8, flexWrap: 'wrap' }}>
                            <button
                                type="button"
                                className="btn_approve btn_view"
                                onClick={() => setAmount(invoice.balance_due.toFixed(2))}
                            >
                                Pay Full ({money(invoice.balance_due)})
                            </button>
                            {invoice.balance_due >= 2 && (
                                <button
                                    type="button"
                                    className="btn_approve btn_receipt"
                                    onClick={() => setAmount((invoice.balance_due / 2).toFixed(2))}
                                >
                                    Pay 50% ({money(invoice.balance_due / 2)})
                                </button>
                            )}
                        </div>
                    </div>

                    <div className="form_group">
                        <label htmlFor="pay_method">Payment Method</label>
                        <select id="pay_method" value={method} onChange={(e) => setMethod(e.target.value)} required>
                            {methods.map((m) => <option key={m} value={m}>{m}</option>)}
                        </select>
                    </div>

                    <div className="form_group">
                        <label htmlFor="pay_ref">Transaction / Reference No (optional)</label>
                        <input
                            id="pay_ref"
                            type="text"
                            placeholder="e.g. BKASH-TXN-12345"
                            maxLength={100}
                            value={referenceNo}
                            onChange={(e) => setReferenceNo(e.target.value)}
                        />
                    </div>

                    <div className="form_group">
                        <label htmlFor="pay_note">Note (optional)</label>
                        <input
                            id="pay_note"
                            type="text"
                            placeholder="e.g. 2nd installment payment"
                            maxLength={255}
                            value={note}
                            onChange={(e) => setNote(e.target.value)}
                        />
                    </div>

                    <div style={{ display: 'flex', gap: 10, justifyContent: 'flex-end' }}>
                        <button type="button" className="btn_primary btn_gray" onClick={onClose} disabled={busy}>Cancel</button>
                        <button type="submit" className="btn_primary" disabled={busy}>
                            {busy ? 'Processing…' : 'Confirm Payment'}
                        </button>
                    </div>
                </form>
            </div>
        </div>
    );
}

export default function Billing() {
    const toast = useToast();
    const { data, error, loading, reload } = useApi('/billing');

    const [payingInvoice, setPayingInvoice] = useState(null);
    const [busyPay, setBusyPay] = useState(false);

    const [chargeForm, setChargeForm] = useState({
        case_id: '',
        amount: '',
        due_date: '',
        description: '',
    });
    const [busyCharge, setBusyCharge] = useState(false);

    const submitPayment = async (payload) => {
        if (!payingInvoice) return;
        setBusyPay(true);
        try {
            const res = await api.post(`/billing/invoices/${payingInvoice.invoice_id}/payments`, payload);
            toast.success(res.message);
            setPayingInvoice(null);
            reload();
        } catch (err) {
            toast.error(err.message);
        } finally {
            setBusyPay(false);
        }
    };

    const submitCharge = async (e) => {
        e.preventDefault();
        setBusyCharge(true);
        try {
            const res = await api.post('/billing/invoices', {
                case_id: Number(chargeForm.case_id),
                amount: Number.parseFloat(chargeForm.amount),
                due_date: chargeForm.due_date,
                description: chargeForm.description,
            });
            toast.success(res.message);
            setChargeForm({ case_id: '', amount: '', due_date: '', description: '' });
            reload();
        } catch (err) {
            toast.error(err.message);
        } finally {
            setBusyCharge(false);
        }
    };

    const isLawyer = data?.role === 'lawyer';

    return (
        <main>
            <section className="dashboard">
                <PageHeader title="💳 Billing & Payments">
                    <p className="subtitle">
                        {isLawyer
                            ? 'Track earnings, outstanding balances, invoices, and client installment payments.'
                            : 'View your case invoices, make full or partial installment payments, and download receipts.'}
                    </p>
                </PageHeader>

                <PageStatus error={error} loading={loading && !data} />

                {data && (
                    <>
                        {/* Summary Cards */}
                        <div className="summary_row" style={{ alignItems: 'flex-start' }}>
                            <div className="summary_card summary_green">
                                <span className="summary_label">
                                    {isLawyer ? 'Total Earnings Collected' : 'Total Paid'}
                                </span>
                                <span className="summary_value">{money(data.summary.total_paid)}</span>
                                <div style={{ marginTop: 12, borderTop: '1px solid rgba(74,222,128,0.25)', paddingTop: 8 }}>
                                    <span style={{ fontSize: '0.8rem', color: '#bbf7d0' }}>
                                        Out of {money(data.summary.total_billed)} billed
                                    </span>
                                </div>
                            </div>

                            <div className="summary_card summary_yellow">
                                <span className="summary_label">
                                    {isLawyer ? 'Outstanding Balance' : 'Balance Due'}
                                </span>
                                <span className="summary_value">{money(data.summary.total_outstanding)}</span>
                                {isLawyer && data.summary.due_clients.length > 0 && (
                                    <div style={{ marginTop: 12, borderTop: '1px solid rgba(251,191,36,0.25)', paddingTop: 8 }}>
                                        <span style={{ fontSize: '0.8rem', color: '#fef3c7', display: 'block', marginBottom: 4 }}>
                                            Pending From:
                                        </span>
                                        {data.summary.due_clients.map((dc) => (
                                            <p key={dc.name} style={{ fontSize: '0.85rem', display: 'flex', justifyContent: 'space-between', marginBottom: 3 }}>
                                                <span>{dc.name}</span>
                                                <strong>{money(dc.amount)}</strong>
                                            </p>
                                        ))}
                                    </div>
                                )}
                            </div>

                            <div className="summary_card summary_blue">
                                <span className="summary_label">Total Invoices</span>
                                <span className="summary_value">{data.summary.invoice_count}</span>
                                <div style={{ marginTop: 12, borderTop: '1px solid rgba(96,165,250,0.25)', paddingTop: 8 }}>
                                    <span style={{ fontSize: '0.8rem', color: '#dbeafe' }}>
                                        {data.summary.paid_count} fully paid · {data.summary.invoice_count - data.summary.paid_count} pending
                                    </span>
                                </div>
                            </div>
                        </div>

                        {/* Lawyer: Issue Invoice / Add Fee Charge */}
                        {isLawyer && (
                            <div className="dashboard_section">
                                <h2>Create Invoice / Add Fee Charge</h2>
                                {data.activeCases.length === 0 ? (
                                    <EmptyState icon="📋" title="No active cases">
                                        You need an accepted case before issuing an invoice or adding charges.
                                    </EmptyState>
                                ) : (
                                    <div className="table_container panel_padded">
                                        <p className="muted" style={{ marginBottom: 14, fontSize: '0.9rem' }}>
                                            If the selected case already has an invoice (e.g. from its fee agreement), this charge will be added to it automatically.
                                            For extra out-of-pocket costs with receipts, use the case&apos;s <strong className="gold">Fees &amp; Expenses</strong> page.
                                        </p>
                                        <form className="login_form" onSubmit={submitCharge}>
                                            <div className="form_group">
                                                <label htmlFor="bill_case">Select Case</label>
                                                <select
                                                    id="bill_case"
                                                    value={chargeForm.case_id}
                                                    onChange={(e) => setChargeForm({ ...chargeForm, case_id: e.target.value })}
                                                    required
                                                >
                                                    <option value="">— Choose a case —</option>
                                                    {data.activeCases.map((ac) => (
                                                        <option key={ac.case_id} value={ac.case_id}>
                                                            {ac.title} ({ac.other_name})
                                                        </option>
                                                    ))}
                                                </select>
                                            </div>
                                            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: 16 }}>
                                                <div className="form_group">
                                                    <label htmlFor="bill_amount">Amount (৳)</label>
                                                    <input
                                                        id="bill_amount"
                                                        type="number"
                                                        min="0.01"
                                                        step="0.01"
                                                        placeholder="e.g. 5000.00"
                                                        value={chargeForm.amount}
                                                        onChange={(e) => setChargeForm({ ...chargeForm, amount: e.target.value })}
                                                        required
                                                    />
                                                </div>
                                                <div className="form_group">
                                                    <label htmlFor="bill_due">Due Date (optional)</label>
                                                    <input
                                                        id="bill_due"
                                                        type="date"
                                                        min={todayISO()}
                                                        value={chargeForm.due_date}
                                                        onChange={(e) => setChargeForm({ ...chargeForm, due_date: e.target.value })}
                                                    />
                                                </div>
                                            </div>
                                            <div className="form_group">
                                                <label htmlFor="bill_desc">Description</label>
                                                <input
                                                    id="bill_desc"
                                                    type="text"
                                                    maxLength={255}
                                                    placeholder="e.g. Legal drafting fee, Additional hearing appearance..."
                                                    value={chargeForm.description}
                                                    onChange={(e) => setChargeForm({ ...chargeForm, description: e.target.value })}
                                                    required
                                                />
                                            </div>
                                            <input type="submit" value={busyCharge ? 'Saving…' : 'Issue Invoice / Add Charge'} disabled={busyCharge} />
                                        </form>
                                    </div>
                                )}
                            </div>
                        )}

                        {/* Invoices Table */}
                        <div className="dashboard_section">
                            <h2>{isLawyer ? 'Case Invoices' : 'My Invoices'}</h2>
                            {data.invoices.length === 0 ? (
                                <EmptyState icon="📄" title="No invoices yet">
                                    {isLawyer
                                        ? 'Invoices appear automatically when a client accepts a fee agreement, or create one above.'
                                        : 'No invoices have been issued for your cases yet.'}
                                </EmptyState>
                            ) : (
                                <div className="table_container">
                                    <table className="data_table">
                                        <thead>
                                            <tr>
                                                <th>Invoice</th>
                                                <th>Case</th>
                                                <th>{isLawyer ? 'Client' : 'Lawyer'}</th>
                                                <th>Total</th>
                                                <th>Paid</th>
                                                <th>Balance</th>
                                                <th>Due Date</th>
                                                <th>Status</th>
                                                <th>Actions</th>
                                            </tr>
                                        </thead>
                                        <tbody>
                                            {data.invoices.map((inv) => (
                                                <tr key={inv.invoice_id}>
                                                    <td className="nowrap">#{String(inv.invoice_id).padStart(5, '0')}</td>
                                                    <td style={{ fontWeight: 500 }}>{inv.case_title}</td>
                                                    <td>{inv.other_name}</td>
                                                    <td className="nowrap"><strong>{money(inv.total_amount)}</strong></td>
                                                    <td className="nowrap" style={{ color: '#4ade80' }}>{money(inv.paid_amount)}</td>
                                                    <td className="nowrap" style={{ color: inv.balance_due > 0 ? '#fbbf24' : '#94a3b8' }}>
                                                        {money(inv.balance_due)}
                                                    </td>
                                                    <td className="nowrap">{inv.due_date ? shortDate(inv.due_date) : <span className="dim">—</span>}</td>
                                                    <td><StatusBadge status={inv.status} /></td>
                                                    <td className="nowrap" style={{ display: 'inline-flex', gap: 6, flexWrap: 'wrap' }}>
                                                        {!isLawyer && inv.balance_due > 0 && (
                                                            <button
                                                                type="button"
                                                                className="btn_approve"
                                                                style={{ background: '#eab308', color: '#0f172a', fontWeight: 600 }}
                                                                onClick={() => setPayingInvoice(inv)}
                                                            >
                                                                💳 Pay
                                                            </button>
                                                        )}
                                                        <Link to={`/cases/${inv.case_id}/fees`} className="btn_approve btn_save">
                                                            💰 Details
                                                        </Link>
                                                        <Link to={`/billing/invoices/${inv.invoice_id}`} className="btn_approve btn_receipt">
                                                            🖨️ Receipt
                                                        </Link>
                                                    </td>
                                                </tr>
                                            ))}
                                        </tbody>
                                    </table>
                                </div>
                            )}
                        </div>

                        {/* Payment History */}
                        <div className="dashboard_section">
                            <h2>Payment History</h2>
                            {data.payments.length === 0 ? (
                                <EmptyState icon="🧾" title="No payments recorded yet">
                                    Full and partial installment payments will appear here once submitted.
                                </EmptyState>
                            ) : (
                                <div className="table_container">
                                    <table className="data_table">
                                        <thead>
                                            <tr>
                                                <th>Date</th>
                                                <th>Invoice</th>
                                                <th>Case</th>
                                                <th>{isLawyer ? 'Client' : 'Lawyer'}</th>
                                                <th>Method</th>
                                                <th>Reference</th>
                                                <th>Note</th>
                                                <th>Amount</th>
                                            </tr>
                                        </thead>
                                        <tbody>
                                            {data.payments.map((p) => (
                                                <tr key={p.payment_id}>
                                                    <td className="nowrap">{dateTime(p.paid_at)}</td>
                                                    <td className="nowrap">
                                                        <Link to={`/billing/invoices/${p.invoice_id}`} className="gold">
                                                            #{String(p.invoice_id).padStart(5, '0')}
                                                        </Link>
                                                    </td>
                                                    <td>{p.case_title}</td>
                                                    <td>{p.other_name}</td>
                                                    <td>{p.payment_method}</td>
                                                    <td>{p.reference_no || <span className="dim">—</span>}</td>
                                                    <td>{p.note || <span className="dim">—</span>}</td>
                                                    <td className="nowrap" style={{ color: '#4ade80', fontWeight: 600 }}>
                                                        {money(p.amount)}
                                                    </td>
                                                </tr>
                                            ))}
                                        </tbody>
                                    </table>
                                </div>
                            )}
                        </div>
                    </>
                )}
            </section>

            {payingInvoice && (
                <PaymentModal
                    invoice={payingInvoice}
                    methods={data?.paymentMethods || ['Card', 'Bank Transfer', 'Mobile Banking', 'Cash']}
                    busy={busyPay}
                    onClose={() => setPayingInvoice(null)}
                    onSubmit={submitPayment}
                />
            )}
        </main>
    );
}
