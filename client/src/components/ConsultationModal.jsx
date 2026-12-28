// Client: book a first consultation with a lawyer (no case needed).
import { useState } from 'react';
import api from '../api/client';
import useApi from '../hooks/useApi';
import { useToast } from '../context/ToastContext';
import { money } from '../utils/format';

export default function ConsultationModal({ lawyer, onClose }) {
    const toast = useToast();
    const [date, setDate] = useState('');
    const [slot, setSlot] = useState('');
    const [notes, setNotes] = useState('');
    const [busy, setBusy] = useState(false);
    const { data, error, loading } = useApi(date ? `/consultations/slots?lawyer_id=${lawyer.lawyer_id}&date=${date}` : null);
    const today = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Dhaka' }).format(new Date());
    const free = Number(lawyer.first_meeting_fee) === 0;

    const submit = async (e) => {
        e.preventDefault();
        setBusy(true);
        try {
            const result = await api.post('/consultations', {
                lawyer_id: lawyer.lawyer_id, appointment_date: date, session_slot: Number(slot), notes,
            });
            toast.success(result.message);
            onClose();
        } catch (err) {
            toast.error(err.message);
            setBusy(false);
        }
    };

    return (
        <div className="modal_backdrop">
            <div className="modal_box" role="dialog" aria-modal="true" aria-label="Book a first consultation">
                <div className="modal_head">
                    <div>
                        <h2>First consultation with {lawyer.full_name}</h2>
                        <p>
                            {lawyer.first_meeting_minutes} minutes, {free ? 'free' : `${money(lawyer.first_meeting_fee)}, paid directly to the lawyer`}
                        </p>
                    </div>
                    <button type="button" className="modal_close" onClick={onClose} aria-label="Close">✕</button>
                </div>
                <form onSubmit={submit}>
                    <div className="form_group">
                        <label htmlFor="c_date">Date</label>
                        <input id="c_date" type="date" min={today} value={date} required
                            onChange={(e) => { setDate(e.target.value); setSlot(''); }} />
                    </div>
                    {date && error && <div className="alert alert-error">{error}</div>}
                    {date && !error && (
                        <div className="form_group">
                            <label htmlFor="c_slot">Start time</label>
                            <select id="c_slot" value={slot} required onChange={(e) => setSlot(e.target.value)}>
                                <option value="">
                                    {loading ? 'Loading…' : data?.slots.length ? 'Choose a time' : 'No free times on this date'}
                                </option>
                                {!loading && data?.slots.map((s) => (
                                    <option key={s.id} value={s.id}>{s.label.split(' - ')[0]}</option>
                                ))}
                            </select>
                        </div>
                    )}
                    <div className="form_group">
                        <label htmlFor="c_notes">What would you like to discuss? (optional)</label>
                        <textarea id="c_notes" value={notes} maxLength={500} onChange={(e) => setNotes(e.target.value)} />
                    </div>
                    <button type="submit" className="btn_primary btn_block" disabled={busy || !slot}>
                        {busy ? 'Sending…' : 'Request consultation'}
                    </button>
                </form>
            </div>
        </div>
    );
}
