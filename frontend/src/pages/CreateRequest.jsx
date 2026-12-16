import { useState } from 'react';
import { Link } from 'react-router-dom';
import api from '../services/api';
import QrLinkWarning from '../components/QrLinkWarning';

function CreateRequest() {
    const [amount, setAmount] = useState('');
    const [reason, setReason] = useState('');
    const [result, setResult] = useState(null);
    const [copied, setCopied] = useState(false);
    const [error, setError] = useState('');
    const [loading, setLoading] = useState(false);

    const handleSubmit = async (e) => {
        e.preventDefault();
        setError('');
        setLoading(true);

        try {
            const response = await api.post('/requests', {
                amount: Math.round(Number(amount) * 100),
                reason
            });

            setResult(response.data);
        } catch (err) {
            setError(
                err.response?.data?.message || 'Could not create request'
            );
        } finally {
            setLoading(false);
        }
    };

    const handleCopyLink = async () => {
        if (!result?.paymentUrl) return;

        try {
            await navigator.clipboard.writeText(result.paymentUrl);
            setCopied(true);
            setTimeout(() => setCopied(false), 2000);
        } catch {
            setError('Please copy the link manually.');
        }
    };

    return (
        <div className="container">
            <div className="page-shell">
                <Link to="/dashboard" className="back-link">
                    ← Back to Dashboard
                </Link>

                {!result ? (
                    <>
                        <h1 className="page-title">New Payment Request</h1>

                        <form onSubmit={handleSubmit} className="card">
                            <label htmlFor="amount">Amount (RON)</label>

                            <input
                                id="amount"
                                type="number"
                                min="0.01"
                                max="1000000"
                                step="0.01"
                                placeholder="25.00"
                                value={amount}
                                onChange={(e) => setAmount(e.target.value)}
                                required
                            />

                            <label htmlFor="reason">Reason</label>

                            <input
                                id="reason"
                                type="text"
                                value={reason}
                                placeholder="Cinema, Restaurant..."
                                maxLength={200}
                                onChange={(e) => setReason(e.target.value)}
                                required
                            />

                            {error && <p className="error">{error}</p>}

                            <button
                                type="submit"
                                className="primary-button"
                                disabled={loading}
                            >
                                {loading ? 'Creating...' : 'Create Request'}
                            </button>
                        </form>
                    </>
                ) : (
                    <div className="qr-view">
                        <h1 className="success-title">Request created!</h1>

                        <div className="card qr-card">
                            <div className="qr-box">
                                <img
                                    src={result.qrCode}
                                    alt="Payment QR Code"
                                    className="qr-image"
                                />
                                <p className="muted-text">
                                    Share your QR code
                                </p>
                                <p className="muted-text qr-hint">
                                    Only friends who scan this code or open
                                    the link will see your request.
                                </p>
                            </div>

                            <QrLinkWarning url={result.paymentUrl} />

                            <input
                                className="url-input"
                                value={result.paymentUrl}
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

                            <div className="action-links">
                                <Link
                                    to={`/requests/${result.paymentRequest.id}`}
                                    className="secondary-button"
                                >
                                    View Request Details
                                </Link>
                            </div>
                        </div>
                    </div>
                )}
            </div>
        </div>
    );
}

export default CreateRequest;
