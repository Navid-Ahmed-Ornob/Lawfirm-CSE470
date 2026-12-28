// /billing/invoices/:invoiceId — Printable invoice & payment receipt (adapted from invoice_print.php).
import { Link, useParams } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import useApi from '../hooks/useApi';
import { PageStatus } from '../components/ui';
import { dateTime, money, shortDate } from '../utils/format';

export default function InvoicePrint() {
    const { invoiceId } = useParams();
    const { user } = useAuth();
    const { data, error, loading } = useApi(`/billing/invoices/${invoiceId}`);
    const backTo = user?.role === 'admin' ? '/admin' : '/billing';
    const backLabel = user?.role === 'admin' ? '← Back to Admin Panel' : '← Back to Billing';

    if (error || loading || !data) {
        return (
            <main>
                <section className="dashboard">
                    <PageStatus error={error} loading={loading} />
                    {error && <div className="back_link"><Link to={backTo}>{backLabel}</Link></div>}
                </section>
            </main>
        );
    }

    const { invoice, items, payments } = data;
    const stampClass =
        invoice.status === 'Paid'
            ? 'stamp_paid'
            : invoice.status === 'Partially Paid'
                ? 'stamp_partial'
                : 'stamp_unpaid';

    return (
        <main className="invoice_print_page">
            <div className="invoice_print_actions no_print">
                <Link to={backTo} className="btn_primary btn_gray">{backLabel}</Link>
                <button type="button" className="btn_primary" onClick={() => window.print()}>
                    🖨️ Print / Save as PDF
                </button>
            </div>

            <div className="invoice_sheet">
                <div className="invoice_sheet_header">
                    <div>
                        <h1 className="invoice_brand">⚖️ LAW FIRM</h1>
                        <p className="invoice_sub">Professional Legal Services &amp; Consultation</p>
                    </div>
                    <div className="invoice_meta">
                        <h2>INVOICE</h2>
                        <p><strong>Invoice No:</strong> #{String(invoice.invoice_id).padStart(5, '0')}</p>
                        <p><strong>Issued:</strong> {shortDate(invoice.created_at)}</p>
                        {invoice.due_date && <p><strong>Due Date:</strong> {shortDate(invoice.due_date)}</p>}
                    </div>
                </div>

                <div className="invoice_parties">
                    <div>
                        <h3>Billed By (Lawyer)</h3>
                        <p className="party_name">{invoice.lawyer_name}</p>
                        <p>{invoice.lawyer_specialization} · {invoice.lawyer_location}</p>
                    </div>
                    <div style={{ textAlign: 'right' }}>
                        <h3>Billed To (Client)</h3>
                        <p className="party_name">{invoice.client_name}</p>
                        <p>{invoice.client_email}</p>
                        {invoice.client_phone && <p>{invoice.client_phone}</p>}
                    </div>
                </div>

                <div className="invoice_case_bar">
                    <strong>Case:</strong> {invoice.case_title} ({invoice.case_type})
                    {invoice.case_number && <> · <strong>Case #:</strong> {invoice.case_number}</>}
                    {invoice.court_name && <> · <strong>Court:</strong> {invoice.court_name}</>}
                </div>

                <table className="invoice_table">
                    <thead>
                        <tr>
                            <th>Type</th>
                            <th>Description</th>
                            <th style={{ textAlign: 'right' }}>Amount (BDT)</th>
                        </tr>
                    </thead>
                    <tbody>
                        {items.length === 0 ? (
                            <tr>
                                <td colSpan="3" style={{ textAlign: 'center', color: '#64748b' }}>No line items recorded.</td>
                            </tr>
                        ) : (
                            items.map((item) => (
                                <tr key={item.item_id}>
                                    <td>{item.item_type}</td>
                                    <td>{item.description}</td>
                                    <td style={{ textAlign: 'right' }}>{money(item.amount)}</td>
                                </tr>
                            ))
                        )}
                        <tr className="invoice_total_row">
                            <td colSpan="2" style={{ textAlign: 'right' }}>Total Billed:</td>
                            <td style={{ textAlign: 'right' }}>{money(invoice.total_amount)}</td>
                        </tr>
                        <tr>
                            <td colSpan="2" style={{ textAlign: 'right', color: '#15803d', fontWeight: 600 }}>Total Paid:</td>
                            <td style={{ textAlign: 'right', color: '#15803d', fontWeight: 600 }}>{money(invoice.paid_amount)}</td>
                        </tr>
                        <tr className="invoice_balance_row">
                            <td colSpan="2" style={{ textAlign: 'right' }}>Remaining Balance Due:</td>
                            <td style={{ textAlign: 'right' }}>{money(invoice.balance_due)}</td>
                        </tr>
                    </tbody>
                </table>

                {payments.length > 0 && (
                    <div style={{ marginBottom: 30 }}>
                        <h3 style={{ fontSize: '0.85rem', textTransform: 'uppercase', letterSpacing: 1, color: '#64748b', marginBottom: 10 }}>
                            Payment History ({payments.length})
                        </h3>
                        <table className="invoice_table">
                            <thead>
                                <tr>
                                    <th>Date</th>
                                    <th>Method</th>
                                    <th>Reference</th>
                                    <th>Note</th>
                                    <th style={{ textAlign: 'right' }}>Amount</th>
                                </tr>
                            </thead>
                            <tbody>
                                {payments.map((p) => (
                                    <tr key={p.payment_id}>
                                        <td>{dateTime(p.paid_at)}</td>
                                        <td>{p.payment_method}</td>
                                        <td>{p.reference_no || '—'}</td>
                                        <td>{p.note || '—'}</td>
                                        <td style={{ textAlign: 'right' }}>{money(p.amount)}</td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                )}

                <div className="invoice_stamp_row">
                    <div>
                        <p style={{ margin: 0, color: '#475569', fontSize: '0.9rem' }}>
                            {invoice.status === 'Paid'
                                ? 'This invoice has been settled in full. Thank you!'
                                : invoice.status === 'Partially Paid'
                                    ? 'Partial installment payment(s) received. Remaining balance is shown above.'
                                    : 'Payment is pending. Please pay online from the Billing page.'}
                        </p>
                    </div>
                    <div className={`invoice_stamp ${stampClass}`}>{invoice.status}</div>
                </div>

                <div className="invoice_footer">
                    <p>Thank you for choosing Law Firm. For billing questions, contact your lawyer via In-App Messaging.</p>
                </div>
            </div>
        </main>
    );
}
