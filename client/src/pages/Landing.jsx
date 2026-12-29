// Public landing page.
import { useEffect, useRef, useState } from 'react';
import { Link, Navigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import useApi from  '../hooks/useApi';

function Counter({ target }) {
    const [value, setValue] = useState(0);
    const ref = useRef(null);

    useEffect(() => {
        let timer;
        const observer = new IntersectionObserver(([entry]) => {
            if (!entry.isIntersecting) return;
            observer.disconnect();
            let current = 0;
            const step = () => {
                current = Math.min(target, Math.ceil(current + target / 50));
                setValue(current);
                if (current < target) timer = setTimeout(step, 30);
            };
            step();
        });
        if (ref.current) observer.observe(ref.current);
        return () => {
            observer.disconnect();
            clearTimeout(timer);
        };
    }, [target]);

    return <strong ref={ref}>{value.toLocaleString()}</strong>;
}

const SLIDES = [
    { src: '/images/bettercallsaul.jpg', alt: 'Saul Goodman' },
    { src: '/images/cousinvinny.jpg', alt: 'My Cousin Vinny' },
    { src: '/images/jimcarrey.jpg', alt: 'Liar Liar' },
    { src: '/images/mattmurdock.png', alt: 'Matt Murdock' },
    { src: '/images/aceattorney.jpg', alt: 'Ace Attorney' },
];

const SLIDE_MS = 3500;

function HeroSlideshow() {
    const [index, setIndex] = useState(0);
    const [paused, setPaused] = useState(false);

    useEffect(() => {
        if (paused) return undefined;
        const timer = setInterval(() => {
            setIndex((current) => (current + 1) % SLIDES.length);
        }, SLIDE_MS);
        return () => clearInterval(timer);
    }, [paused]);

    const go = (delta) => setIndex((current) => (current + delta + SLIDES.length) % SLIDES.length);

    return (
        <div
            className="mockup_window hero_slideshow"
            onMouseEnter={() => setPaused(true)}
            onMouseLeave={() => setPaused(false)}
        >
            <div className="mockup_header"><span /><span /><span /></div>
            <div className="slideshow_viewport">
                {SLIDES.map((slide, i) => (
                    <img
                        key={slide.src}
                        src={slide.src}
                        alt={slide.alt}
                        className={`slideshow_image ${i === index ? 'active' : ''}`}
                    />
                ))}
                <button type="button" className="slideshow_arrow prev" onClick={() => go(-1)} aria-label="Previous slide">
                    ‹
                </button>
                <button type="button" className="slideshow_arrow next" onClick={() => go(1)} aria-label="Next slide">
                    ›
                </button>
                <div className="slideshow_dots" role="tablist" aria-label="Slides">
                    {SLIDES.map((slide, i) => (
                        <button
                            key={slide.src}
                            type="button"
                            role="tab"
                            aria-selected={i === index}
                            aria-label={`Show ${slide.alt}`}
                            className={`slideshow_dot ${i === index ? 'active' : ''}`}
                            onClick={() => setIndex(i)}
                        />
                    ))}
                </div>
            </div>
        </div>
    );
}

const FEATURES = [
    { icon: '⚡', title: 'Real-Time Chat', text: 'Communicate without reloading the page. Messaging is tied directly to your active case.' },
    { icon: '📅', title: 'Smart Scheduling', text: 'Book time slots that sync instantly across the platform and prevent double-bookings.' },
    { icon: '🖨️', title: 'Printable Invoices', text: 'Generate printable legal invoices and receipts directly from the dashboard.' },
    { icon: '📊', title: 'Live Visual Analytics', text: 'Track your earnings and case statuses with interactive charts.' },
];

export default function Landing() {
    const { user } = useAuth();
    const {data: stats } = useApi('/stats');

    if (user) return <Navigate to={user.role === 'admin' ? '/admin' : '/dashboard'} replace />;

    return (
        <main className="saas_main">
            <section className="hero_section">
                <div className="hero_content">
                    <div className="hero_badge">✨ The New Standard in Legal Practice</div>
                    <h1>
                        The Modern Operating System for <span className="text_gradient">Law Firms.</span>
                    </h1>
                    <p>
                        Connect with top-tier verified legal professionals. Schedule appointments, manage evidence,
                        and handle billing automatically in one seamless, real-time platform.
                    </p>
                    <div className="hero_actions">
                        <Link to="/register" className="btn_hero_primary">Find a Lawyer</Link>
                        <Link to="/leaderboard" className="btn_hero_secondary">View Leaderboard</Link>
                        <Link to="/login" className="btn_hero_secondary">Sign In</Link>
                    </div>
                    <div className="hero_stats">
                        <div className="stat"><Counter target={stats ? stats.lawyers : 0} /><span>Registered Lawyers</span></div>
                        <div className="stat"><Counter target={stats ? stats.casesWon : 0} /><span>Cases Won</span></div>
                        <div className="stat"><Counter target={24} />/7<span>Realtime Tracking</span></div>
                    </div>
                </div>
                <div className="hero_visual">
                    <HeroSlideshow />
                </div>
            </section>

            <section className="features_section">
                <div className="section_header">
                    <h2>Designed for <span>Excellence</span></h2>
                    <p>Everything you need to run your legal practice or manage your case, built into a single elegant interface.</p>
                </div>
                <div className="features_grid">
                    {FEATURES.map((f) => (
                        <div className="feature_card" key={f.title}>
                            <div className="f_icon">{f.icon}</div>
                            <h3>{f.title}</h3>
                            <p>{f.text}</p>
                        </div>
                    ))}
                </div>
            </section>

            <section className="cta_section">
                <h2>Ready to transform your practice?</h2>
                <p>Join hundreds of professionals upgrading their workflow.</p>
                <Link to="/register" className="btn_hero_primary">Create a Free Account</Link>
            </section>

            <footer className="saas_footer">
                <p>&copy; {new Date().getFullYear()} Law Firm OS. All rights reserved.</p>
            </footer>
        </main>
    );
}
