import { useCallback, useEffect, useState } from 'react';
import { Link, Navigate, useParams } from 'react-router-dom';
import api from '../services/api';
import { useSocketEvent } from '../notifications/NotificationsContext';
import QrLinkWarning from '../components/QrLinkWarning';

async function fetchRequestDetails(id) {
    try {
        const response = await api.get(`/requests/${id}`);
        return { data: response.data };
    } catch (err) {
        return {
            error: err.response?.data?.message || 'Failed to fetch request details'
        };
    }
}

function RequestDetails() {
    const { id } = useParams();
    const [request, setRequest] = useState(null);
    const [loading, setLoading] = useState(true);
    const [copied, setCopied] = useState(false);
    const [error, setError] = useState('');

    const applyResult = useCallback((result) => {
        if (result.data) {
            setRequest(result.data);
            setError('');
        } else {
            setError(result.error);
        }

        setLoading(false);
    }, []);

    useEffect(() => {
        if (!id) {
            return undefined;
        }

        let cancelled = false;

        fetchRequestDetails(id).then((result) => {
            if (!cancelled) applyResult(result);
        });

        return () => {
            cancelled = true;
        };
    }, [id, applyResult]);

    // Raspunsurile noi si cei care deschid cererea apar imediat
    const refreshIfThisRequest = (data) => {
        if (data.requestId === id) {
            fetchRequestDetails(id).then(applyResult);
        }
    };

    useSocketEvent('paymentResponse', refreshIfThisRequest);
    useSocketEvent('requestViewed', refreshIfThisRequest);

    const handleCopyLink = async () => {
        if (!request?.paymentUrl) return;

        try {
            await navigator.clipboard.writeText(request.paymentUrl);
            setCopied(true);
            setTimeout(() => setCopied(false), 2000);
        } catch {
            setError('Please copy the link manually.');
        }
    };

    if (loading) {
        return (
            <div className="container">
                <div className="page-shell">
                    <p className="muted-text">Loading request details...</p>
                </div>
            </div>
        );
    }

    if (error && !request) {
        return (
            <div className="container">
                <div className="page-shell">
                    <Link to="/dashboard" className="back-link">
                        ← Back to Dashboard
                    </Link>
                    <div className="card">
                        <p className="error">{error}</p>
                    </div>
                </div>
            </div>
        );
    }

    if (!request) {
        return (
            <div className="container">
                <div className="page-shell">
                    <Link to="/dashboard" className="back-link">
                        ← Back to Dashboard
                    </Link>
                    <div className="card">
                        <p className="muted-text">Request not found.</p>
                    </div>
                </div>
            </div>
        );
    }

    // If a requestee opens /requests/:id directly, send them to the response flow
    if ('myResponse' in request && !request.responses) {
        return <Navigate to={`/pay/${id}`} replace />;
    }

    return (
        <div className="container">
            <div className="page-shell">
                <Link to="/dashboard" className="back-link">
                    ← Back to Dashboard
                </Link>

                <h1 className="page-title">{request.reason}</h1>

                <div className="balance-card">
                    <p className="balance-label">Total accepted</p>
                    <h2 className="balance-amount">
                        {((request.total || 0) / 100).toFixed(2)} RON
                    </h2>
                    <p className="balance-subtext">
                        {(request.amount / 100).toFixed(2)} RON per person
                    </p>
                </div>

                <div className="stats-row stats-row-3">
                    <div className="stat-box">
                        <span className="stat-value stat-accepted">
                            {request.acceptedCount ?? 0}
                        </span>
                        <span className="stat-label">Accepted</span>
                    </div>
                    <div className="stat-box">
                        <span className="stat-value stat-pending">
                            {request.pendingCount ?? 0}
                        </span>
                        <span className="stat-label">Pending</span>
                    </div>
                    <div className="stat-box">
                        <span className="stat-value stat-declined">
                            {request.declinedCount ?? 0}
                        </span>
                        <span className="stat-label">Declined</span>
                    </div>
                </div>

                {request.qrCode && (
                    <div className="card qr-card">
                        <div className="qr-box">
                            <img
                                src={request.qrCode}
                                alt="Payment QR Code"
                                className="qr-image"
                            />
                            <p className="muted-text">Share your QR code</p>
                        </div>

                        <QrLinkWarning url={request.paymentUrl} />

                        <input
                            className="url-input"
                            value={request.paymentUrl}
                            readOnly
                            onClick={(e) => e.target.select()}
                        />

                        {error && <p className="error">{error}</p>}

                        <button
                            type="button"
                            className="primary-button"
                            onClick={handleCopyLink}
                        >
                            {copied ? 'Copied!' : 'Copy Link'}
                        </button>
                    </div>
                )}

                <section className="requests-section">
                    <h2 className="section-title">Responses</h2>

                    {request.responses?.length > 0 ? (
                        <div className="requests-list">
                            {request.responses.map((response) => (
                                <div key={response.id} className="response-item">
                                    <span className="response-user">
                                        {response.requestee?.username ||
                                            'Unknown'}
                                    </span>
                                    <span
                                        className={`status-badge status-${response.status}`}
                                    >
                                        {response.status}
                                    </span>
                                </div>
                            ))}
                        </div>
                    ) : (
                        <p className="muted-text empty-state">
                            No one has opened this request yet. Share the QR
                            code or the link with your friends.
                        </p>
                    )}
                </section>
            </div>
        </div>
    );
}

export default RequestDetails;
