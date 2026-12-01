import { useState, useEffect } from 'react';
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

function Dashboard() {
    const [requests, setRequests] = useState([]);
    const [total, setTotal] = useState(0);
    const [notification, setNotification] = useState('');
    const [error, setError] = useState('');
    const [loading, setLoading] = useState(true);

    const navigate = useNavigate();
    const user = getStoredUser();

    useEffect(() => {
        const fetchRequests = async () => {
            try {
                const response = await api.get('/requests/me');

                setRequests(response.data.requests);
                setTotal(response.data.totalAccepted);
                setError('');
            } catch {
                setError('Could not load payment requests.');
            } finally {
                setLoading(false);
            }
        };

        fetchRequests();

        const socket = io(API_ORIGIN, {
            auth: {
                token: localStorage.getItem('token')
            }
        });

        socket.on('paymentResponse', (data) => {
            setNotification(data.message);
            fetchRequests();
        });

        return () => socket.disconnect();
    }, []);

    const handleLogout = () => {
        localStorage.removeItem('token');
        localStorage.removeItem('user');
        navigate('/login', { replace: true });
    };

    return (
        <div className="container">
            <div className="page-shell">
                <header className="top-bar">
                    <h1 className="page-title">
                        Welcome, {user?.username || 'user'}!
                    </h1>
                    <button
                        type="button"
                        className="ghost-button"
                        onClick={handleLogout}
                    >
                        Sign out
                    </button>
                </header>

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

                <div className="balance-card">
                    <p className="balance-label">Total accepted</p>
                    <h2 className="balance-amount">
                        {(total / 100).toFixed(2)} RON
                    </h2>
                </div>

                <Link to="/create" className="primary-button">
                    + New Payment Request
                </Link>

                <section className="requests-section">
                    <h2 className="section-title">My Payment Requests</h2>

                    {loading && (
                        <p className="muted-text">Loading requests...</p>
                    )}

                    {!loading && requests.length === 0 && !error && (
                        <p className="muted-text empty-state">
                            No payment requests yet.
                        </p>
                    )}

                    <div className="requests-list">
                        {requests.map((request) => (
                            <Link
                                key={request.id}
                                to={`/requests/${request.id}`}
                                className="request-card"
                            >
                                <div className="request-card-info">
                                    <h3>{request.reason}</h3>
                                    <p className="request-meta">
                                        {request.acceptedCount} accepted ·{' '}
                                        {request.declinedCount} declined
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
