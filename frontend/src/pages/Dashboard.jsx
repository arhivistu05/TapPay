import { useState, useEffect, useCallback } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { io } from 'socket.io-client';
import api, { API_ORIGIN } from '../services/api';

function getStoredUser() {
    try {
        return JSON.parse(localStorage.getItem('user'));
    } catch {
        return null;
    }
}

async function fetchDashboardPayload() {
    const [myRes, incomingRes] = await Promise.all([
        api.get('/requests/me'),
        api.get('/requests/incoming')
    ]);

    const sortedIncoming = [
        ...(incomingRes.data.incomingRequests || [])
    ].sort((a, b) => {
        if (a.status === 'pending' && b.status !== 'pending') return -1;
        if (a.status !== 'pending' && b.status === 'pending') return 1;
        return 0;
    });

    return {
        myRequests: myRes.data.requests || [],
        totalRequests: myRes.data.totalRequests ?? 0,
        totalAccepted: myRes.data.totalAccepted ?? 0,
        incomingRequests: sortedIncoming,
        pendingIncoming: incomingRes.data.pendingCount ?? 0
    };
}

function Dashboard() {
    const [myRequests, setMyRequests] = useState([]);
    const [totalRequests, setTotalRequests] = useState(0);
    const [totalAccepted, setTotalAccepted] = useState(0);
    const [incomingRequests, setIncomingRequests] = useState([]);
    const [pendingIncoming, setPendingIncoming] = useState(0);
    const [respondingId, setRespondingId] = useState(null);
    const [notification, setNotification] = useState('');
    const [error, setError] = useState('');
    const [loading, setLoading] = useState(true);

    const navigate = useNavigate();
    const user = getStoredUser();

    const applyDashboardPayload = useCallback((payload) => {
        setMyRequests(payload.myRequests);
        setTotalRequests(payload.totalRequests);
        setTotalAccepted(payload.totalAccepted);
        setIncomingRequests(payload.incomingRequests);
        setPendingIncoming(payload.pendingIncoming);
        setError('');
    }, []);

    const refreshDashboard = useCallback(async () => {
        try {
            const payload = await fetchDashboardPayload();
            applyDashboardPayload(payload);
        } catch {
            setError('Could not load payment requests.');
        } finally {
            setLoading(false);
        }
    }, [applyDashboardPayload]);

    useEffect(() => {
        let cancelled = false;

        fetchDashboardPayload()
            .then((payload) => {
                if (!cancelled) {
                    applyDashboardPayload(payload);
                }
            })
            .catch(() => {
                if (!cancelled) {
                    setError('Could not load payment requests.');
                }
            })
            .finally(() => {
                if (!cancelled) {
                    setLoading(false);
                }
            });

        const socket = io(API_ORIGIN, {
            auth: {
                token: localStorage.getItem('token')
            }
        });

        socket.on('paymentResponse', (data) => {
            setNotification(data.message);
            refreshDashboard();
        });

        socket.on('newPaymentRequest', (data) => {
            setNotification(data.message);
            refreshDashboard();
        });

        socket.on('incomingRequestUpdated', () => {
            refreshDashboard();
        });

        return () => {
            cancelled = true;
            socket.disconnect();
        };
    }, [applyDashboardPayload, refreshDashboard]);

    const handleRespond = async (requestId, status) => {
        setError('');
        setRespondingId(requestId);

        try {
            await api.post(`/requests/${requestId}/respond`, { status });
            await refreshDashboard();
        } catch (err) {
            setError(
                err.response?.data?.message ||
                    'Could not submit your response.'
            );
        } finally {
            setRespondingId(null);
        }
    };

    const handleLogout = () => {
        localStorage.removeItem('token');
        localStorage.removeItem('user');
        navigate('/login', { replace: true });
    };

    return (
        <div className="container">
            <div className="page-shell dashboard-shell">
                <header className="brand-topbar">
                    <div className="brand-topbar-left">
                        <span className="brand-mini-icon" aria-hidden="true">
                            <svg
                                width="22"
                                height="22"
                                viewBox="0 0 24 24"
                                fill="none"
                                stroke="currentColor"
                                strokeWidth="2"
                                strokeLinecap="round"
                                strokeLinejoin="round"
                            >
                                <path d="M19 7V4a1 1 0 0 0-1-1H5a2 2 0 0 0 0 4h15a1 1 0 0 1 1 1v4h-3a2 2 0 0 0 0 4h3a1 1 0 0 0 1-1v-2a1 1 0 0 0-1-1" />
                                <path d="M3 5v14a2 2 0 0 0 2 2h15a1 1 0 0 0 1-1v-4" />
                            </svg>
                        </span>
                        <span className="brand-topbar-name">TapPay</span>
                    </div>

                    <div className="brand-topbar-actions">
                        <span
                            className="icon-pill"
                            title={`${pendingIncoming} pending incoming`}
                            aria-label={`${pendingIncoming} pending incoming requests`}
                        >
                            <svg
                                width="18"
                                height="18"
                                viewBox="0 0 24 24"
                                fill="none"
                                stroke="currentColor"
                                strokeWidth="2"
                                strokeLinecap="round"
                                strokeLinejoin="round"
                            >
                                <path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9" />
                                <path d="M10.3 21a1.94 1.94 0 0 0 3.4 0" />
                            </svg>
                            {pendingIncoming > 0 && (
                                <span className="bell-dot" />
                            )}
                        </span>

                        <button
                            type="button"
                            className="ghost-button"
                            onClick={handleLogout}
                            title="Sign out"
                        >
                            Sign out
                        </button>
                    </div>
                </header>

                <h1 className="page-title">
                    Welcome, {user?.username || 'user'}!
                </h1>

                {notification && (
                    <div className="notification">
                        <span>{notification}</span>
                        <button
                            type="button"
                            className="notification-close"
                            onClick={() => setNotification('')}
                        >
                            Close
                        </button>
                    </div>
                )}

                {error && <p className="error">{error}</p>}

                <div className="summary-grid">
                    <div className="summary-card summary-card-primary">
                        <p className="summary-label">My requests</p>
                        <h2 className="summary-value">{totalRequests}</h2>
                        <p className="summary-subtext">
                            {(totalAccepted / 100).toFixed(2)} RON accepted
                        </p>
                    </div>

                    <div className="summary-card summary-card-light">
                        <p className="summary-label">Pending incoming</p>
                        <h2 className="summary-value summary-value-amber">
                            {pendingIncoming}
                        </h2>
                        <p className="summary-subtext">
                            {incomingRequests.length} total received
                        </p>
                    </div>
                </div>

                <Link to="/create" className="primary-button">
                    + New Payment Request
                </Link>

                <section className="requests-section">
                    <h2 className="section-title">Incoming Payment Requests</h2>

                    {loading && (
                        <p className="muted-text">Loading requests...</p>
                    )}

                    {!loading && incomingRequests.length === 0 && !error && (
                        <p className="muted-text empty-state">
                            No incoming payment requests yet.
                        </p>
                    )}

                    <div className="requests-list">
                        {incomingRequests.map((request) => {
                            const isPending = request.status === 'pending';
                            const isBusy = respondingId === request.id;

                            return (
                                <div
                                    key={request.responseId || request.id}
                                    className="incoming-card"
                                >
                                    <div className="incoming-card-top">
                                        <div className="incoming-user-wrap">
                                            <span
                                                className="avatar-circle"
                                                aria-hidden="true"
                                            >
                                                <svg
                                                    width="18"
                                                    height="18"
                                                    viewBox="0 0 24 24"
                                                    fill="none"
                                                    stroke="currentColor"
                                                    strokeWidth="1.8"
                                                    strokeLinecap="round"
                                                    strokeLinejoin="round"
                                                >
                                                    <circle cx="12" cy="8" r="4" />
                                                    <path d="M20 21a8 8 0 0 0-16 0" />
                                                </svg>
                                            </span>
                                            <div>
                                                <h3 className="incoming-username">
                                                    {request.requester?.username ||
                                                        'Unknown'}
                                                </h3>
                                                <p className="incoming-reason">
                                                    {request.reason}
                                                </p>
                                            </div>
                                        </div>

                                        <strong className="request-amount">
                                            {(request.amount / 100).toFixed(2)}{' '}
                                            RON
                                        </strong>
                                    </div>

                                    {isPending ? (
                                        <div className="incoming-actions">
                                            <button
                                                type="button"
                                                className="accept-button"
                                                disabled={isBusy}
                                                onClick={() =>
                                                    handleRespond(
                                                        request.id,
                                                        'accepted'
                                                    )
                                                }
                                            >
                                                {isBusy
                                                    ? 'Saving...'
                                                    : '✓ Accept'}
                                            </button>
                                            <button
                                                type="button"
                                                className="decline-outline-button"
                                                disabled={isBusy}
                                                onClick={() =>
                                                    handleRespond(
                                                        request.id,
                                                        'declined'
                                                    )
                                                }
                                            >
                                                ✕ Decline
                                            </button>
                                        </div>
                                    ) : (
                                        <div className="incoming-status-row">
                                            <span
                                                className={`status-badge status-${request.status}`}
                                            >
                                                {request.status}
                                            </span>
                                        </div>
                                    )}
                                </div>
                            );
                        })}
                    </div>
                </section>

                <section className="requests-section">
                    <h2 className="section-title">My Payment Requests</h2>

                    {!loading && myRequests.length === 0 && !error && (
                        <p className="muted-text empty-state">
                            No payment requests yet.
                        </p>
                    )}

                    <div className="requests-list">
                        {myRequests.map((request) => (
                            <Link
                                key={request.id}
                                to={`/requests/${request.id}`}
                                className="request-card"
                            >
                                <div className="request-card-info">
                                    <h3>{request.reason}</h3>
                                    <p className="request-meta">
                                        {request.acceptedCount} accepted ·{' '}
                                        {request.pendingCount ?? 0} pending
                                        {request.declinedCount > 0
                                            ? ` · ${request.declinedCount} declined`
                                            : ''}
                                    </p>
                                </div>

                                <strong className="request-amount">
                                    {(request.amount / 100).toFixed(2)} RON
                                </strong>
                            </Link>
                        ))}
                    </div>
                </section>
            </div>
        </div>
    );
}

export default Dashboard;
