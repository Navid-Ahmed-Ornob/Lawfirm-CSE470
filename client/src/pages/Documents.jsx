// /cases/:caseId/documents — Case details, Document Management (#7),
// Document Requests (#18), and Document Privacy Settings (#19).
import { useEffect, useRef, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import api from '../api/client';
import { useToast } from '../context/ToastContext';
import useApi from '../hooks/useApi';
import { PageHeader, PageStatus, StatusBadge } from '../components/ui';
import { CASE_CATEGORIES } from '../utils/constants';
import { fileSize, shortDate, todayISO } from '../utils/format';

const IMAGE_TYPES = ['jpg', 'jpeg', 'png', 'gif'];

function Lightbox({ src, onClose }) {
    useEffect(() => {
        const onKey = (e) => e.key === 'Escape' && onClose();
        document.addEventListener('keydown', onKey);
        return () => document.removeEventListener('keydown', onKey);
    }, [onClose]);

    return (
        <div className="lightbox" onClick={(e) => e.target === e.currentTarget && onClose()} role="dialog">
            <button type="button" className="lightbox_close" onClick={onClose} aria-label="Close">&times;</button>
            <img src={src} alt="Case document" />
        </div>
    );
}

export default function Documents() {
    const { caseId } = useParams();
    const toast = useToast();
    const { data, error, loading, reload } = useApi(`/cases/${caseId}/documents`);

    const [file, setFile] = useState(null);
    const [docType, setDocType] = useState('');
    const [visibility, setVisibility] = useState('Shared');
    const [fulfillRequest, setFulfillRequest] = useState(null);
    const [busy, setBusy] = useState(false);
    const [preview, setPreview] = useState(null);
    const [savingDetails, setSavingDetails] = useState(false);
    const fileInput = useRef(null);
    const uploadSectionRef = useRef(null);

    const [reqForm, setReqForm] = useState({
        title: '',
        document_type: 'Contract',
        deadline: todayISO(),
        instructions: '',
    });
    const [busyRequest, setBusyRequest] = useState(false);

    const [details, setDetails] = useState({
        opposing_party: '',
        court_name: '',
        case_number: '',
        case_type: '',
    });

    useEffect(() => {
        if (data?.case) {
            setDetails({
                opposing_party: data.case.opposing_party || '',
                court_name: data.case.court_name || '',
                case_number: data.case.case_number || '',
                case_type: data.case.case_type || '',
            });
        }
    }, [data]);

    const startFulfill = (reqItem) => {
        setFulfillRequest(reqItem);
        setDocType(reqItem.document_type || 'Other');
        setVisibility('Shared');
        uploadSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    };

    const upload = async (e) => {
        e.preventDefault();
        if (!file) return;
        if (file.size > 10 * 1024 * 1024) {
            toast.error('File is too large (max 10 MB).');
            return;
        }
        const form = new FormData();
        form.append('document_type', docType);
        form.append('visibility', fulfillRequest ? 'Shared' : visibility);
        if (fulfillRequest) form.append('request_id', String(fulfillRequest.request_id));
        form.append('document', file);

        setBusy(true);
        try {
            const result = await api.post(`/cases/${caseId}/documents`, form);
            toast.success(result.message);
            setFile(null);
            setDocType('');
            setVisibility('Shared');
            setFulfillRequest(null);
            if (fileInput.current) fileInput.current.value = '';
            reload();
        } catch (err) {
            toast.error(err.message);
        } finally {
            setBusy(false);
        }
    };

    const sendDocumentRequest = async (e) => {
        e.preventDefault();
        setBusyRequest(true);
        try {
            const result = await api.post(`/cases/${caseId}/document-requests`, reqForm);
            toast.success(result.message);
            setReqForm({ title: '', document_type: 'Contract', deadline: todayISO(), instructions: '' });
            reload();
        } catch (err) {
            toast.error(err.message);
        } finally {
            setBusyRequest(false);
        }
    };

    const cancelDocumentRequest = async (reqItem) => {
        if (!window.confirm(`Cancel request for "${reqItem.title}"?`)) return;
        try {
            const result = await api.patch(`/document-requests/${reqItem.request_id}/cancel`);
            toast.success(result.message);
            reload();
        } catch (err) {
            toast.error(err.message);
        }
    };

    const toggleVisibility = async (doc) => {
        const next = doc.visibility === 'Private' ? 'Shared' : 'Private';
        try {
            const result = await api.patch(`/documents/${doc.document_id}/visibility`, { visibility: next });
            toast.success(result.message);
            reload();
        } catch (err) {
            toast.error(err.message);
        }
    };

    const saveDetails = async (e) => {
        e.preventDefault();
        setSavingDetails(true);
        try {
            const result = await api.patch(`/cases/${caseId}/details`, details);
            toast.success(result.message);
            reload();
        } catch (err) {
            toast.error(err.message);
        } finally {
            setSavingDetails(false);
        }
    };

    // Only lawyers can delete, and only their own uploads. Clients can never delete a document.
    const remove = async (doc) => {
        if (!window.confirm(`Delete "${doc.file_name}"? This cannot be undone.`)) return;
        try {
            const result = await api.delete(`/documents/${doc.document_id}`);
            toast.success(result.message);
            reload();
        } catch (err) {
            toast.error(err.message);
        }
    };

    const isLawyer = data?.userRole === 'lawyer';
    const isCompleted = data?.case && ['Closed', 'Won', 'Lost', 'Settled', 'Withdrawn'].includes(data.case.status);
    const todayStr = todayISO();

    return (
        <main>
            <section className="dashboard">
                <PageHeader title="📂 Documents">
                    {data && (
                        <p className="subtitle">
                            Case: <strong className="gold">{data.case.title}</strong> · <StatusBadge status={data.case.status} />
                        </p>
                    )}
                </PageHeader>

                <PageStatus error={error} loading={loading && !data} />

                {data && (
                    <>
                        <div className="dashboard_section">
                            <h2>Case Details &amp; Court Information</h2>
                            <div className="table_container panel_padded">
                                {isLawyer ? (
                                    <form className="login_form" onSubmit={saveDetails}>
                                        <div className="form_group">
                                            <label htmlFor="opposing_party">Opposing Party Name</label>
                                            <input
                                                id="opposing_party"
                                                type="text"
                                                value={details.opposing_party}
                                                onChange={(e) => setDetails({ ...details, opposing_party: e.target.value })}
                                                required
                                            />
                                        </div>

                                        <div className="form_group">
                                            <label htmlFor="court_name">Court Name</label>
                                            <input
                                                id="court_name"
                                                type="text"
                                                value={details.court_name}
                                                onChange={(e) => setDetails({ ...details, court_name: e.target.value })}
                                                required
                                            />
                                        </div>

                                        <div className="form_group">
                                            <label htmlFor="case_number">Case Number</label>
                                            <input
                                                id="case_number"
                                                type="text"
                                                value={details.case_number}
                                                onChange={(e) => setDetails({ ...details, case_number: e.target.value })}
                                                required
                                            />
                                        </div>

                                        <div className="form_group">
                                            <label htmlFor="case_type">Case Type</label>
                                            <select
                                                id="case_type"
                                                value={details.case_type}
                                                onChange={(e) => setDetails({ ...details, case_type: e.target.value })}
                                                required
                                            >
                                                <option value="">Select Category...</option>
                                                {CASE_CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
                                            </select>
                                        </div>

                                        <input
                                            type="submit"
                                            value={savingDetails ? 'Saving…' : 'Save Case Details'}
                                            disabled={savingDetails}
                                        />
                                    </form>
                                ) : (
                                    <div>
                                        <p><strong>Case Type:</strong> {data.case.case_type || 'Not provided yet'}</p>
                                        <p><strong>Opposing Party:</strong> {data.case.opposing_party || 'Not provided yet'}</p>
                                        <p><strong>Court Name:</strong> {data.case.court_name || 'Not provided yet'}</p>
                                        <p><strong>Case Number:</strong> {data.case.case_number || 'Not provided yet'}</p>
                                    </div>
                                )}
                            </div>
                        </div>

                        {/* -------- Feature #18: Document Requests -------- */}
                        <div className="dashboard_section">
                            <h2>Document Requests</h2>

                            {isLawyer && !isCompleted && (
                                <div className="table_container panel_padded" style={{ marginBottom: 20 }}>
                                    <h3 style={{ marginBottom: 8 }}>Request a Document from Client</h3>
                                    <p className="muted" style={{ fontSize: '0.9rem', marginBottom: 14 }}>
                                        Submitting a request automatically sets the case status to <strong className="gold">Waiting for Documents</strong> until the client uploads it.
                                    </p>
                                    <form className="login_form" onSubmit={sendDocumentRequest}>
                                        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: 16 }}>
                                            <div className="form_group">
                                                <label htmlFor="req_title">Requested Document</label>
                                                <input
                                                    id="req_title"
                                                    type="text"
                                                    maxLength={200}
                                                    placeholder="e.g., Rent agreement"
                                                    value={reqForm.title}
                                                    onChange={(e) => setReqForm({ ...reqForm, title: e.target.value })}
                                                    required
                                                />
                                            </div>
                                            <div className="form_group">
                                                <label htmlFor="req_type">Document Type</label>
                                                <select
                                                    id="req_type"
                                                    value={reqForm.document_type}
                                                    onChange={(e) => setReqForm({ ...reqForm, document_type: e.target.value })}
                                                    required
                                                >
                                                    {data.types.map((t) => <option key={t} value={t}>{t}</option>)}
                                                </select>
                                            </div>
                                            <div className="form_group">
                                                <label htmlFor="req_deadline">Deadline</label>
                                                <input
                                                    id="req_deadline"
                                                    type="date"
                                                    min={todayStr}
                                                    value={reqForm.deadline}
                                                    onChange={(e) => setReqForm({ ...reqForm, deadline: e.target.value })}
                                                    required
                                                />
                                            </div>
                                        </div>
                                        <div className="form_group">
                                            <label htmlFor="req_instructions">Instructions (optional)</label>
                                            <textarea
                                                id="req_instructions"
                                                placeholder="e.g., Please upload a clear signed PDF copy of your rent agreement by Friday."
                                                value={reqForm.instructions}
                                                onChange={(e) => setReqForm({ ...reqForm, instructions: e.target.value })}
                                            />
                                        </div>
                                        <input type="submit" value={busyRequest ? 'Sending Request…' : 'Send Document Request'} disabled={busyRequest} />
                                    </form>
                                </div>
                            )}

                            <div className="table_container">
                                <table className="data_table">
                                    <thead>
                                        <tr>
                                            <th>Requested Document</th>
                                            <th>Type</th>
                                            <th>Deadline</th>
                                            <th>Status</th>
                                            <th>Uploaded File</th>
                                            <th>Action</th>
                                        </tr>
                                    </thead>
                                    <tbody>
                                        {data.requests.length === 0 ? (
                                            <tr><td colSpan="6" className="text-center">No document requests for this case.</td></tr>
                                        ) : (
                                            data.requests.map((r) => {
                                                const isOverdue = r.status === 'Pending' && r.deadline < todayStr;
                                                return (
                                                    <tr key={r.request_id}>
                                                        <td>
                                                            <strong>{r.title}</strong>
                                                            {r.instructions && (
                                                                <div className="muted" style={{ fontSize: '0.82rem', marginTop: 4 }}>
                                                                    {r.instructions}
                                                                </div>
                                                            )}
                                                        </td>
                                                        <td>{r.document_type}</td>
                                                        <td className="nowrap" style={{ color: isOverdue ? '#f87171' : undefined }}>
                                                            {shortDate(r.deadline)}
                                                            {isOverdue && <span style={{ marginLeft: 6, fontSize: '0.75rem', fontWeight: 600 }}>(Overdue)</span>}
                                                        </td>
                                                        <td><StatusBadge status={r.status} /></td>
                                                        <td>{r.uploaded_file_name || <span className="dim">—</span>}</td>
                                                        <td className="nowrap">
                                                            {r.status === 'Pending' && !isLawyer && (
                                                                <button
                                                                    type="button"
                                                                    className="btn_approve"
                                                                    style={{ background: '#eab308', color: '#0f172a', fontWeight: 600 }}
                                                                    onClick={() => startFulfill(r)}
                                                                >
                                                                    📤 Upload Now
                                                                </button>
                                                            )}
                                                            {r.status === 'Pending' && isLawyer && (
                                                                <button
                                                                    type="button"
                                                                    className="btn_reject btn_delete"
                                                                    onClick={() => cancelDocumentRequest(r)}
                                                                >
                                                                    Cancel
                                                                </button>
                                                            )}
                                                            {r.status !== 'Pending' && <span className="dim">—</span>}
                                                        </td>
                                                    </tr>
                                                );
                                            })
                                        )}
                                    </tbody>
                                </table>
                            </div>
                        </div>

                        {/* -------- Upload Document + Feature #19 Privacy Settings -------- */}
                        <div className="dashboard_section" ref={uploadSectionRef}>
                            <h2>Upload Document</h2>
                            <div className="table_container panel_padded">
                                {fulfillRequest && (
                                    <div className="info_box" style={{ marginBottom: 16, display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
                                        <span>
                                            Fulfilling request: <strong>{fulfillRequest.title}</strong> (due {shortDate(fulfillRequest.deadline)}). Privacy is automatically set to <strong>Shared</strong> so your lawyer can view it.
                                        </span>
                                        <button
                                            type="button"
                                            className="btn_approve btn_gray"
                                            style={{ background: '#334155', color: '#f1f5f9' }}
                                            onClick={() => setFulfillRequest(null)}
                                        >
                                            Upload separately instead
                                        </button>
                                    </div>
                                )}

                                <form className="login_form" onSubmit={upload}>
                                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: 16 }}>
                                        <div className="form_group">
                                            <label htmlFor="document_type">Document Type</label>
                                            <select id="document_type" value={docType} onChange={(e) => setDocType(e.target.value)} required>
                                                <option value="">— Choose a type —</option>
                                                {data.types.map((t) => <option key={t} value={t}>{t}</option>)}
                                            </select>
                                        </div>

                                        <div className="form_group">
                                            <label htmlFor="document_visibility">Who Can See This Document?</label>
                                            <select
                                                id="document_visibility"
                                                value={fulfillRequest ? 'Shared' : visibility}
                                                onChange={(e) => setVisibility(e.target.value)}
                                                disabled={Boolean(fulfillRequest)}
                                            >
                                                <option value="Shared">🌐 Shared (Both Client &amp; Lawyer)</option>
                                                <option value="Private">🔒 Private (Only Me)</option>
                                            </select>
                                        </div>
                                    </div>

                                    <div className="form_group">
                                        <label htmlFor="document">Select File (PDF, DOC, DOCX, JPG, PNG, TXT — max 10MB)</label>
                                        <input id="document" ref={fileInput} type="file" className="file_input" required
                                            accept=".pdf,.doc,.docx,.jpg,.jpeg,.png,.txt"
                                            onChange={(e) => setFile(e.target.files[0] || null)} />
                                    </div>
                                    <input type="submit" value={busy ? 'Uploading…' : fulfillRequest ? 'Upload & Fulfill Request' : 'Upload'} disabled={busy} />
                                </form>
                            </div>
                        </div>

                        <div className="dashboard_section">
                            <h2>Uploaded Documents</h2>
                            <div className="table_container">
                                <table className="data_table">
                                    <thead>
                                        <tr>
                                            <th>File Name</th>
                                            <th>Type</th>
                                            <th>Privacy</th>
                                            <th>Uploaded By</th>
                                            <th>Size</th>
                                            <th>Date</th>
                                            <th>Action</th>
                                        </tr>
                                    </thead>
                                    <tbody>
                                        {data.documents.length === 0 ? (
                                            <tr><td colSpan="7" className="text-center">No documents uploaded yet.</td></tr>
                                        ) : (
                                            data.documents.map((doc) => {
                                                const ext = doc.file_name.split('.').pop().toLowerCase();
                                                const url = `/api/documents/${doc.document_id}/file`;
                                                const isPrivate = doc.visibility === 'Private';
                                                return (
                                                    <tr key={doc.document_id}>
                                                        <td>📄 {doc.file_name}</td>
                                                        <td>{doc.document_type}</td>
                                                        <td className="nowrap">
                                                            <span className={isPrivate ? 'privacy_private' : 'privacy_shared'}>
                                                                {isPrivate ? '🔒 Private' : '🌐 Shared'}
                                                            </span>
                                                        </td>
                                                        <td>{doc.is_mine ? 'You' : doc.uploader_name}</td>
                                                        <td>{fileSize(doc.file_size)}</td>
                                                        <td className="nowrap">{shortDate(doc.uploaded_at)}</td>
                                                        <td className="nowrap" style={{ display: 'inline-flex', gap: 6, flexWrap: 'wrap' }}>
                                                            {IMAGE_TYPES.includes(ext) && (
                                                                <button type="button" className="btn_approve btn_view" onClick={() => setPreview(url)}>🖼️ View</button>
                                                            )}
                                                            <a href={`${url}?download=1`} className="btn_approve btn_save">⬇️ Save</a>
                                                            {doc.is_mine && !doc.linked_to_request && (
                                                                <button
                                                                    type="button"
                                                                    className="btn_approve btn_receipt"
                                                                    title={`Make ${isPrivate ? 'Shared' : 'Private'}`}
                                                                    onClick={() => toggleVisibility(doc)}
                                                                >
                                                                    {isPrivate ? 'Share' : 'Make Private'}
                                                                </button>
                                                            )}
                                                            {doc.is_mine && isLawyer && (
                                                                <button type="button" className="btn_reject btn_delete" onClick={() => remove(doc)}>🗑️ Delete</button>
                                                            )}
                                                        </td>
                                                    </tr>
                                                );
                                            })
                                        )}
                                    </tbody>
                                </table>
                            </div>
                        </div>
                    </>
                )}

                <div className="back_link"><Link to="/documents">← Back to Documents</Link></div>
            </section>
            {preview && <Lightbox src={preview} onClose={() => setPreview(null)} />}
        </main>
    );
}
