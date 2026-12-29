// Lawyer: offer a first consultation, free or paid.
import { useEffect, useState } from 'react';
import api from '../api/client';
import useApi from '../hooks/useApi';
import { useToast } from '../context/ToastContext';

export default function ConsultationSettings() {
    const toast = useToast();
    const { data, error } = useApi('/consultations/settings');
    const [form, setForm] = useState(null);
    useEffect(() => { if (data) setForm(data); }, [data]);

    if (error) return <div className="alert alert-error">{error}</div>;
    if (!form) return null;

    const save = async (e) => {
        e.preventDefault();
        try {
            const result = await api.put('/consultations/settings', {
                enabled: form.enabled, fee: Number(form.fee), minutes: Number(form.minutes),
            });
            toast.success(result.message);
        } catch (err) {
            toast.error(err.message);
        }
    };

    return (
        <div className="dashboard_section">
            <h2>First Consultation</h2>
            <p className="subtitle">A short meeting clients can book before hiring you. It uses one of your open time slots.</p>
            <form onSubmit={save}>
                <label>
                    <input type="checkbox" checked={form.enabled}
                        onChange={(e) => setForm({ ...form, enabled: e.target.checked })} /> Offer a first consultation
                </label>
                <div className="form_group">
                    <label htmlFor="fm_min">Length (minutes)</label>
                    <input id="fm_min" type="number" min="10" max="60" required value={form.minutes}
                        onChange={(e) => setForm({ ...form, minutes: e.target.value })} />
                </div>
                <div className="form_group">
                    <label htmlFor="fm_fee">Fee in ৳ (0 means free)</label>
                    <input id="fm_fee" type="number" min="0" step="1000" required value={form.fee}
                        onChange={(e) => setForm({ ...form, fee: e.target.value })} />
                </div>
                <button type="submit" className="btn_primary">Save consultation settings</button>
            </form>
        </div>
    );
}
