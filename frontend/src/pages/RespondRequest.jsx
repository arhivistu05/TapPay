import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import api from '../services/api';

function RespondRequest() {
    const { id } = useParams();
    const [request, setRequest] = useState(null);
    const [loading, setLoading] = useState(true);
    const [submitting, setSubmitting] = useState(false);
    const [error, setError] = useState('');

    useEffect(() => {
        const fetchRequest = async () => {
            try {
                const response = await api.get(`/requests/${id}`);
                const data = response.data;
                const isOwn = Array.isArray(data.responses);

                // Prima deschidere (QR sau link): utilizatorul devine destinatar,
                // iar cererea apare la el in "Incoming"
                if (!isOwn && data.myResponse === null) {
                    const joined = await api.post(`/requests/${id}/join`);
                    data.myResponse = joined.data.status;
                }

                setRequest(data);
                setError('');
            } catch (err) {
                setError(
                    err.response?.data?.message ||
                        'Could not load payment request.'
                );
            } finally {
                setLoading(false);
            }
        };

        if (id) {
            fetchRequest();
        }
    }, [id]);

    const handleRespond = async (status) => {
        setError('');
        setSubmitting(true);

        try {
            await api.post(`/requests/${id}/respond`, { status });
            setRequest((prev) => ({
                ...prev,
                myResponse: status
            }));
        } catch (err) {
            setError(
                err.response?.data?.message ||
                    'Could not submit your response.'
            );
        } finally {
            setSubmitting(false);
        }
    };

    if (loading) {
        return (
            <div className="container">
                <div className="page-shell">
                    <p className="muted-text">Loading payment request...</p>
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
        return null;
    }

    const isOwnRequest = Array.isArray(request.responses);
    const hasResponded =
        request.myResponse === 'accepted' || request.myResponse === 'declined';

    return (
        <div className="container">
            <div className="page-shell">
                <Link to="/dashboard" className="back-link">
                    ← Back to Dashboard
                </Link>

                <h1 className="page-title">Payment Request</h1>

                <div className="card respond-card">
                    <p className="muted-text">
                        From{' '}
                        <strong>
                            {request.requester?.username || 'Unknown'}
                        </strong>
                    </p>

                    <h2 className="respond-reason">{request.reason}</h2>

                    <div className="respond-amount">
                        {(request.amount / 100).toFixed(2)} RON
                    </div>

                    {error && <p className="error">{error}</p>}

                    {isOwnRequest ? (
                        <div className="respond-status-box">
                            <p className="muted-text">
                                This is your own payment request.
                            </p>
                            <Link
                                to={`/requests/${id}`}
                                className="primary-button"
                            >
                                View Request Details
                            </Link>
                        </div>
                    ) : hasResponded ? (
                        <div className="respond-status-box">
                            <p className="muted-text">Your response:</p>
                            <span
                                className={`status-badge status-${request.myResponse}`}
                            >
                                {request.myResponse === 'accepted'
                                    ? 'Accepted'
                                    : 'Declined'}
                            </span>
                            <Link
                                to="/dashboard"
                                className="secondary-button"
                            >
                                Go to Dashboard
                            </Link>
                        </div>
                    ) : (
                        <div className="respond-actions">
                            <button
                                type="button"
                                className="accept-button"
                                disabled={submitting}
                                onClick={() => handleRespond('accepted')}
                            >
                                {submitting ? 'Submitting...' : '✓ Accept'}
                            </button>
                            <button
                                type="button"
                                className="decline-outline-button"
                                disabled={submitting}
                                onClick={() => handleRespond('declined')}
                            >
                                ✕ Decline
                            </button>
                        </div>
                    )}
                </div>
            </div>
        </div>
    );
}

export default RespondRequest;
