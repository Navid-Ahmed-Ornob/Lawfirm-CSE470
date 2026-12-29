// /cases/:caseId/fees — Fee Agreement (#16), read-only Invoice summary, and Case Expenses (#17).
import { useRef, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import api from '../api/client';
import { useToast } from '../context/ToastContext';
import useApi from '../hooks/useApi';
import { PageHeader, PageStatus, StatusBadge } from '../components/ui';
import { dateTime, money, shortDate, todayISO } from '../utils/format';

export default function CaseFees() {
    const { caseId } = useParams();
    const toast = useToast();
    const feeApi = useApi(`/cases/${caseId}/fee-agreement`);
    const expApi = useApi(`/cases/${caseId}/expenses`);

    const [responding, setResponding] = useState(false);
    const [busyExpense, setBusyExpense] = useState(false);
    const [expenseForm, setExpenseForm] = useState({
        title: '',
        category: 'Court Fee',
        amount: '',
        expense_date: todayISO(),
        note: '',
    });
    const [receiptFile, setReceiptFile] = useState(null);
    const receiptInput = useRef(null);

    const reloadAll = () => {
        feeApi.reload();
        expApi.reload();
    };

    const respondAgreement = async (action) => {
        const question = action === 'agree'
            ? 'Agree to these fee terms? Your case will officially start and an invoice will be generated.'
            : 'Decline these fee terms? This case request will be rejected.';
        if (!window.confirm(question)) return;

        setResponding(true);
        try {
            const result = await api.patch(`/cases/${caseId}/fee-agreement/respond`, { action });
            action === 'agree' ? toast.success(result.message) : toast.error(result.message);
            reloadAll();
        } catch (err) {
            toast.error(err.message);
        } finally {
            setResponding(false);
        }
    };

    const addExpense = async (e) => {
        e.preventDefault();
        if (receiptFile && receiptFile.size > 10 * 1024 * 1024) {
            toast.error('Receipt file is too large (max 10 MB).');
            return;
        }
        const form = new FormData();
        form.append('title', expenseForm.title);
        form.append('category', expenseForm.category);
        form.append('amount', expenseForm.amount);
        form.append('expense_date', expenseForm.expense_date);
        form.append('note', expenseForm.note);
        if (receiptFile) form.append('receipt', receiptFile);

        setBusyExpense(true);
        try {
            const result = await api.post(`/cases/${caseId}/expenses`, form);
            toast.success(result.message);
            setExpenseForm({ title: '', category: 'Court Fee', amount: '', expense_date: todayISO(), note: '' });
            setReceiptFile(null);
            if (receiptInput.current) receiptInput.current.value = '';
            reloadAll();
        } catch (err) {
            toast.error(err.message);
        } finally {
            setBusyExpense(false);
        }
    };

    const deleteExpense = async (expense) => {
        if (!window.confirm(`Delete expense "${expense.title}" (${money(expense.amount)})? It will also be removed from the invoice.`)) return;
        try {
            const result = await api.delete(`/expenses/${expense.expense_id}`);
            toast.success(result.message);
            reloadAll();
        } catch (err) {
            toast.error(err.message);
        }
    };

    const feeData = feeApi.data;
    const expData = expApi.data;
    const agreement = feeData?.agreement;
    const invoices = feeData?.invoices || expData?.invoices || (feeData?.invoice ? [feeData.invoice] : []);
    const items = expData?.items || feeData?.items || [];
    const payments = feeData?.payments || [];
    const isClient = feeData?.userRole === 'client';
    const totalBilled = invoices.reduce((sum, inv) => sum + Number(inv.total_amount || 0), 0);
    const totalPaid = invoices.reduce((sum, inv) => sum + Number(inv.paid_amount || 0), 0);
    const totalBalance = invoices.reduce((sum, inv) => sum + Number(inv.balance_due || 0), 0);

    return (
        <main>
            <section className="dashboard">
                <PageHeader title="💰 Fee Agreement & Expenses">
                    {feeData && (
                        <p className="subtitle">
                            Case: <strong className="gold">{feeData.case.title}</strong> · <StatusBadge status={feeData.case.status} />
                        </p>
                    )}
                </PageHeader>

                <PageStatus error={feeApi.error || expApi.error} loading={(feeApi.loading && !feeData) || (expApi.loading && !expData)} />

                {feeData && (
                    <>
                        {/* -------- Feature #16: Fee Agreement -------- */}
                        <div className="dashboard_section">
                            <h2>Fee Agreement</h2>
                            <div className="table_container panel_padded">
                                {!agreement ? (
                                    <p className="muted">No fee agreement is recorded for this case (legacy or pre-accepted case).</p>
                                ) : (
                                    <div>
                                        <div className="profile_summary" style={{ marginBottom: 16 }}>
                                            <div className="profile_item">
                                                <strong>Fee Structure</strong>
                                                <span>{agreement.fee_type}</span>
                                            </div>
                                            <div className="profile_item">
                                                <strong>Amount</strong>
                                                <span>{money(agreement.amount)}</span>
                                            </div>
                                            <div className="profile_item">
                                                <strong>Status</strong>
                                                <span><StatusBadge status={agreement.status} /></span>
                                            </div>
                                            <div className="profile_item">
                                                <strong>Proposed</strong>
                                                <span>{shortDate(agreement.created_at)}</span>
                                            </div>
                                        </div>

                                        {agreement.terms && (
                                            <p style={{ marginBottom: 16, lineHeight: 1.6 }}>
                                                <strong>Terms & Notes:</strong> {agreement.terms}
                                            </p>
                                        )}

                                        {agreement.responded_at && (
                                            <p className="muted" style={{ fontSize: '0.9rem' }}>
                                                Client responded on {dateTime(agreement.responded_at)}.
                                            </p>
                                        )}

                                        {isClient && agreement.status === 'Pending' && feeData.case.status === 'Awaiting Agreement' && (
                                            <div style={{ display: 'flex', gap: 12, marginTop: 18, flexWrap: 'wrap' }}>
                                                <button type="button" className="btn_primary" disabled={responding}
                                                    onClick={() => respondAgreement('agree')}>
                                                    {responding ? 'Processing…' : '✅ Agree & Start Case'}
                                                </button>
                                                <button type="button" className="btn_primary btn_gray" disabled={responding}
                                                    onClick={() => respondAgreement('decline')}>
                                                    Decline Terms
                                                </button>
                                            </div>
                                        )}

                                        {!isClient && agreement.status === 'Pending' && (
                                            <div className="info_box" style={{ marginTop: 12 }}>
                                                Waiting for the client to agree to these fee terms before the case officially starts.
                                            </div>
                                        )}
                                    </div>
                                )}
                            </div>
                        </div>

                        {/* -------- Invoice Breakdown (supports multiple invoices per case) -------- */}
                        <div className="dashboard_section">
                            <h2>Invoice Summary{invoices.length > 1 ? ` (${invoices.length} Invoices)` : ''}</h2>
                            <div className="table_container panel_padded">
                                {invoices.length === 0 ? (
                                    <p className="muted">
                                        An invoice will be automatically generated once the client agrees to the fee agreement (or when an expense is added).
                                    </p>
                                ) : (
                                    <>
                                        <div className="profile_summary" style={{ marginBottom: 16 }}>
                                            <div className="profile_item">
                                                <strong>Invoices</strong>
                                                <span>{invoices.length}</span>
                                            </div>
                                            <div className="profile_item">
                                                <strong>Total Billed</strong>
                                                <span className="gold">{money(totalBilled)}</span>
                                            </div>
                                            <div className="profile_item">
                                                <strong>Total Paid</strong>
                                                <span style={{ color: '#4ade80' }}>{money(totalPaid)}</span>
                                            </div>
                                            <div className="profile_item">
                                                <strong>Total Balance Due</strong>
                                                <span style={{ color: totalBalance > 0 ? '#fbbf24' : '#94a3b8' }}>
                                                    {money(totalBalance)}
                                                </span>
                                            </div>
                                        </div>

                                        <div style={{ display: 'flex', gap: 10, marginBottom: 16, flexWrap: 'wrap' }}>
                                            <Link to="/billing" className="btn_primary">
                                                {isClient && totalBalance > 0 ? '💳 Pay Invoice / Installment' : '💳 Open Billing'}
                                            </Link>
                                        </div>

                                        <table className="data_table" style={{ marginBottom: 20 }}>
                                            <thead>
                                                <tr>
                                                    <th>Invoice #</th>
                                                    <th>Total</th>
                                                    <th>Paid</th>
                                                    <th>Balance</th>
                                                    <th>Due Date</th>
                                                    <th>Status</th>
                                                    <th>Receipt</th>
                                                </tr>
                                            </thead>
                                            <tbody>
                                                {invoices.map((inv) => (
                                                    <tr key={inv.invoice_id}>
                                                        <td className="nowrap">#{String(inv.invoice_id).padStart(5, '0')}</td>
                                                        <td className="nowrap">{money(inv.total_amount)}</td>
                                                        <td className="nowrap" style={{ color: '#4ade80' }}>{money(inv.paid_amount)}</td>
                                                        <td className="nowrap" style={{ color: inv.balance_due > 0 ? '#fbbf24' : '#94a3b8' }}>
                                                            {money(inv.balance_due)}
                                                        </td>
                                                        <td className="nowrap">{inv.due_date ? shortDate(inv.due_date) : <span className="dim">—</span>}</td>
                                                        <td><StatusBadge status={inv.status} /></td>
                                                        <td className="nowrap">
                                                            <Link to={`/billing/invoices/${inv.invoice_id}`} className="btn_approve btn_receipt">
                                                                🖨️ Receipt
                                                            </Link>
                                                        </td>
                                                    </tr>
                                                ))}
                                            </tbody>
                                        </table>

                                        <h3 style={{ marginBottom: 10 }}>Invoice Line Items</h3>
                                        <table className="data_table">
                                            <thead>
                                                <tr>
                                                    <th>Invoice #</th>
                                                    <th>Type</th>
                                                    <th>Description</th>
                                                    <th>Amount</th>
                                                    <th>Added</th>
                                                </tr>
                                            </thead>
                                            <tbody>
                                                {items.length === 0 ? (
                                                    <tr><td colSpan="5" className="text-center">No invoice items yet.</td></tr>
                                                ) : (
                                                    items.map((item) => (
                                                        <tr key={item.item_id}>
                                                            <td className="nowrap">#{String(item.invoice_id).padStart(5, '0')}</td>
                                                            <td>{item.item_type}</td>
                                                            <td>{item.description}</td>
                                                            <td>{money(item.amount)}</td>
                                                            <td>{shortDate(item.created_at)}</td>
                                                        </tr>
                                                    ))
                                                )}
                                            </tbody>
                                        </table>

                                        {payments.length > 0 && (
                                            <div style={{ marginTop: 20 }}>
                                                <h3 style={{ marginBottom: 10 }}>Payment History</h3>
                                                <table className="data_table">
                                                    <thead>
                                                        <tr>
                                                            <th>Date</th>
                                                            <th>Invoice #</th>
                                                            <th>Method</th>
                                                            <th>Reference</th>
                                                            <th>Note</th>
                                                            <th>Amount</th>
                                                        </tr>
                                                    </thead>
                                                    <tbody>
                                                        {payments.map((p) => (
                                                            <tr key={p.payment_id}>
                                                                <td className="nowrap">{dateTime(p.paid_at)}</td>
                                                                <td className="nowrap">
                                                                    <Link to={`/billing/invoices/${p.invoice_id}`} className="gold">
                                                                        #{String(p.invoice_id).padStart(5, '0')}
                                                                    </Link>
                                                                </td>
                                                                <td>{p.payment_method}</td>
                                                                <td>{p.reference_no || '—'}</td>
                                                                <td>{p.note || '—'}</td>
                                                                <td style={{ color: '#4ade80', fontWeight: 600 }}>{money(p.amount)}</td>
                                                            </tr>
                                                        ))}
                                                    </tbody>
                                                </table>
                                            </div>
                                        )}
                                    </>
                                )}
                            </div>
                        </div>

                        {/* -------- Feature #17: Case Expenses -------- */}
                        {expData && (
                            <div className="dashboard_section">
                                <h2>Case Expenses</h2>

                                {expData.canAdd && (
                                    <div className="table_container panel_padded" style={{ marginBottom: 20 }}>
                                        <h3 style={{ marginBottom: 14 }}>Add Case Expense</h3>
                                        <form className="login_form" onSubmit={addExpense}>
                                            <div className="form_group">
                                                <label htmlFor="exp_title">Expense Title</label>
                                                <input id="exp_title" type="text" placeholder="e.g., High Court Stamp Fee"
                                                    value={expenseForm.title}
                                                    onChange={(e) => setExpenseForm({ ...expenseForm, title: e.target.value })}
                                                    required />
                                            </div>
                                            <div className="form_group">
                                                <label htmlFor="exp_category">Category</label>
                                                <select id="exp_category" value={expenseForm.category}
                                                    onChange={(e) => setExpenseForm({ ...expenseForm, category: e.target.value })}
                                                    required>
                                                    {expData.categories.map((cat) => <option key={cat} value={cat}>{cat}</option>)}
                                                </select>
                                            </div>
                                            <div className="form_group">
                                                <label htmlFor="exp_amount">Amount (৳)</label>
                                                <input id="exp_amount" type="number" min="1000" step="1000" placeholder="e.g., 2000"
                                                    value={expenseForm.amount}
                                                    onChange={(e) => setExpenseForm({ ...expenseForm, amount: e.target.value })}
                                                    required />
                                            </div>
                                            <div className="form_group">
                                                <label htmlFor="exp_date">Expense Date</label>
                                                <input id="exp_date" type="date" value={expenseForm.expense_date}
                                                    onChange={(e) => setExpenseForm({ ...expenseForm, expense_date: e.target.value })}
                                                    required />
                                            </div>
                                            <div className="form_group">
                                                <label htmlFor="exp_note">Note (optional)</label>
                                                <textarea id="exp_note" placeholder="Additional details about this expense..."
                                                    value={expenseForm.note}
                                                    onChange={(e) => setExpenseForm({ ...expenseForm, note: e.target.value })} />
                                            </div>
                                            <div className="form_group">
                                                <label htmlFor="exp_receipt">Receipt Photo / PDF (optional, max 10MB)</label>
                                                <input id="exp_receipt" ref={receiptInput} type="file" className="file_input"
                                                    accept=".pdf,.jpg,.jpeg,.png"
                                                    onChange={(e) => setReceiptFile(e.target.files[0] || null)} />
                                            </div>
                                            <input type="submit" value={busyExpense ? 'Adding…' : 'Add Expense & Update Invoice'} disabled={busyExpense} />
                                        </form>
                                    </div>
                                )}

                                <div className="table_container">
                                    <table className="data_table">
                                        <thead>
                                            <tr>
                                                <th>Date</th>
                                                <th>Title</th>
                                                <th>Category</th>
                                                <th>Amount</th>
                                                <th>Note</th>
                                                <th>Receipt</th>
                                                {expData.canAdd && <th>Action</th>}
                                            </tr>
                                        </thead>
                                        <tbody>
                                            {expData.expenses.length === 0 ? (
                                                <tr>
                                                    <td colSpan={expData.canAdd ? 7 : 6} className="text-center">
                                                        No case expenses recorded yet.
                                                    </td>
                                                </tr>
                                            ) : (
                                                expData.expenses.map((exp) => (
                                                    <tr key={exp.expense_id}>
                                                        <td className="nowrap">{shortDate(exp.expense_date)}</td>
                                                        <td style={{ fontWeight: 500 }}>{exp.title}</td>
                                                        <td>{exp.category}</td>
                                                        <td>{money(exp.amount)}</td>
                                                        <td>{exp.note || '—'}</td>
                                                        <td className="nowrap">
                                                            {exp.has_receipt ? (
                                                                <a href={`/api/expenses/${exp.expense_id}/receipt`} target="_blank" rel="noreferrer"
                                                                    className="btn_approve btn_view">
                                                                    🧾 View
                                                                </a>
                                                            ) : (
                                                                <span className="muted">None</span>
                                                            )}
                                                        </td>
                                                        {expData.canAdd && (
                                                            <td className="nowrap">
                                                                <button type="button" className="btn_reject btn_delete"
                                                                    onClick={() => deleteExpense(exp)}>
                                                                    🗑️ Delete
                                                                </button>
                                                            </td>
                                                        )}
                                                    </tr>
                                                ))
                                            )}
                                        </tbody>
                                    </table>
                                </div>
                            </div>
                        )}
                    </>
                )}

                <div className="back_link"><Link to="/cases">← Back to My Cases</Link></div>
            </section>
        </main>
    );
}
