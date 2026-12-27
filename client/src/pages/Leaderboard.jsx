// /leaderboard — Public Lawyer Leaderboard (Feature #5).
// Ranks verified lawyers by average client rating and completed cases (plus win rate).
import { Link, useSearchParams } from 'react-router-dom';
import { queryString } from '../api/client';
import { useAuth } from '../context/AuthContext';
import useApi from '../hooks/useApi';
import { EmptyState, PageHeader, PageStatus } from '../components/ui';
import { money, renderStars } from '../utils/format';

function RankBadge({ rank }) {
    if (rank === 1) return <span className="rank_medal" title="1st Place">🥇</span>;
    if (rank === 2) return <span className="rank_medal" title="2nd Place">🥈</span>;
    if (rank === 3) return <span className="rank_medal" title="3rd Place">🥉</span>;
    return <span className="rank_number">#{rank}</span>;
}

export default function Leaderboard() {
    const { user } = useAuth();
    const [params, setParams] = useSearchParams();
    const selected = params.get('specialization') || '';
    const { data, error, loading } = useApi(`/leaderboard${queryString({ specialization: selected })}`);

    const handleSpecChange = (e) => {
        const value = e.target.value;
        setParams(value ? { specialization: value } : {});
    };

    const isClient = user?.role === 'client';

    return (
        <main>
            <section className="dashboard">
                <PageHeader title="🏆 Lawyer Leaderboard">
                    <p className="subtitle">
                        Top-performing verified lawyers ranked by average client rating and successfully completed cases.
                    </p>
                </PageHeader>

                {data && (
                    <div className="dashboard_section" style={{ marginBottom: 20 }}>
                        <div style={{ display: 'flex', gap: 12, alignItems: 'center', flexWrap: 'wrap' }}>
                            <label htmlFor="lb_spec" style={{ color: '#cbd5e1', fontWeight: 500 }}>Filter by Specialization:</label>
                            <select
                                id="lb_spec"
                                value={selected}
                                onChange={handleSpecChange}
                                style={{
                                    padding: '10px 14px',
                                    background: 'rgba(15, 23, 42, 0.7)',
                                    border: '1px solid rgba(148, 163, 184, 0.25)',
                                    borderRadius: 8,
                                    color: '#f1f5f9',
                                    fontSize: '0.95rem',
                                }}
                            >
                                <option value="">All Specializations</option>
                                {data.specializations.map((spec) => (
                                    <option key={spec} value={spec}>{spec}</option>
                                ))}
                            </select>
                            {selected && (
                                <button
                                    type="button"
                                    onClick={() => setParams({})}
                                    style={{
                                        background: 'none',
                                        border: 'none',
                                        color: '#94a3b8',
                                        textDecoration: 'underline',
                                        cursor: 'pointer',
                                        fontSize: '0.9rem',
                                    }}
                                >
                                    Clear filter
                                </button>
                            )}
                        </div>
                    </div>
                )}

                <PageStatus error={error} loading={loading && !data} />

                {data && (
                    <>
                        <div className="dashboard_section">
                            <h2>Top-Ranked Lawyers</h2>
                            {data.ranked.length === 0 ? (
                                <EmptyState icon="🏆" title="No rankings yet">
                                    {selected
                                        ? `No verified ${selected} lawyers have reviews or completed cases yet.`
                                        : 'Rankings will appear once verified lawyers receive reviews or complete cases.'}
                                </EmptyState>
                            ) : (
                                <div className="table_container">
                                    <table className="data_table">
                                        <thead>
                                            <tr>
                                                <th>Rank</th>
                                                <th>Lawyer</th>
                                                <th>Specialization</th>
                                                <th>Location</th>
                                                <th>Avg Rating</th>
                                                <th>Completed</th>
                                                <th>Win Rate</th>
                                                <th>Experience</th>
                                                <th>Fee</th>
                                                {isClient && <th>Action</th>}
                                            </tr>
                                        </thead>
                                        <tbody>
                                            {data.ranked.map((law, idx) => {
                                                const rank = idx + 1;
                                                return (
                                                    <tr key={law.lawyer_id} className={rank <= 3 ? `leaderboard_top${rank}` : ''}>
                                                        <td className="rank_cell"><RankBadge rank={rank} /></td>
                                                        <td><strong>{law.full_name}</strong></td>
                                                        <td>{law.specialization}</td>
                                                        <td>{law.location}</td>
                                                        <td className="nowrap">
                                                            {law.total_reviews > 0 ? (
                                                                <>
                                                                    <span style={{ color: '#eab308', letterSpacing: 1 }}>
                                                                        {renderStars(law.avg_rating)}
                                                                    </span>{' '}
                                                                    <strong>{law.avg_rating.toFixed(1)}</strong>{' '}
                                                                    <span className="muted" style={{ fontSize: '0.8rem' }}>
                                                                        ({law.total_reviews})
                                                                    </span>
                                                                </>
                                                            ) : (
                                                                <span className="dim">No reviews</span>
                                                            )}
                                                        </td>
                                                        <td>
                                                            {law.completed_cases}
                                                            {law.won_cases > 0 && (
                                                                <span className="muted" style={{ fontSize: '0.8rem', marginLeft: 4 }}>
                                                                    ({law.won_cases} won)
                                                                </span>
                                                            )}
                                                        </td>
                                                        <td>
                                                            {law.completed_cases > 0 ? `${law.win_rate}%` : <span className="dim">—</span>}
                                                        </td>
                                                        <td className="nowrap">{law.experience_years} yrs</td>
                                                        <td className="nowrap">{money(law.consultation_fee)}</td>
                                                        {isClient && (
                                                            <td className="nowrap">
                                                                <Link to={`/lawyers/${law.lawyer_id}/request`} className="btn_approve btn_save">
                                                                    Hire
                                                                </Link>
                                                            </td>
                                                        )}
                                                    </tr>
                                                );
                                            })}
                                        </tbody>
                                    </table>
                                </div>
                            )}
                        </div>

                        {data.unranked.length > 0 && (
                            <div className="dashboard_section">
                                <h2>Other Verified Lawyers</h2>
                                <div className="table_container">
                                    <table className="data_table">
                                        <thead>
                                            <tr>
                                                <th>Lawyer</th>
                                                <th>Specialization</th>
                                                <th>Location</th>
                                                <th>Experience</th>
                                                <th>Fee</th>
                                                <th>Status</th>
                                                {isClient && <th>Action</th>}
                                            </tr>
                                        </thead>
                                        <tbody>
                                            {data.unranked.map((law) => (
                                                <tr key={law.lawyer_id}>
                                                    <td><strong>{law.full_name}</strong></td>
                                                    <td>{law.specialization}</td>
                                                    <td>{law.location}</td>
                                                    <td className="nowrap">{law.experience_years} yrs</td>
                                                    <td className="nowrap">{money(law.consultation_fee)}</td>
                                                    <td className="dim">No reviews or completed cases yet</td>
                                                    {isClient && (
                                                        <td className="nowrap">
                                                            <Link to={`/lawyers/${law.lawyer_id}/request`} className="btn_approve btn_save">
                                                                Hire
                                                            </Link>
                                                        </td>
                                                    )}
                                                </tr>
                                            ))}
                                        </tbody>
                                    </table>
                                </div>
                            </div>
                        )}
                    </>
                )}
            </section>
        </main>
    );
}
