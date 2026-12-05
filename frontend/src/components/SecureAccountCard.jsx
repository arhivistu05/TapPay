import { useState } from 'react';
import api from '../services/api';

function SecureAccountCard({ user, onUpdated }) {
    const [expanded, setExpanded] = useState(false);
    const [dismissed, setDismissed] = useState(false);
    const [email, setEmail] = useState('');
    const [password, setPassword] = useState('');
    const [error, setError] = useState('');
    const [loading, setLoading] = useState(false);

    if (!user || user.email || dismissed) {
        return null;
    }

    const handleSubmit = async (e) => {
        e.preventDefault();
        setError('');
        setLoading(true);

        try {
            const response = await api.post('/auth/credentials', {
                email: email.trim(),
                password
            });

            localStorage.setItem(
                'user',
                JSON.stringify(response.data.user)
            );
            onUpdated(response.data.user);
        } catch (err) {
            setError(
                err.response?.data?.message ||
                    'Could not save email and password.'
            );
        } finally {
            setLoading(false);
        }
    };

    return (
        <div className="security-card">
            <div className="security-card-header">
                <strong>Protect your account</strong>
                {!expanded && (
                    <button
                        type="button"
                        className="push-link push-link-muted"
                        onClick={() => setDismissed(true)}
                    >
                        Later
                    </button>
                )}
            </div>

            {!expanded ? (
                <>
                    <p className="push-hint">
                        Add an email and password so only you can sign in to{' '}
                        <strong>{user.username}</strong> and recover access.
                    </p>
                    <button
                        type="button"
                        className="push-enable-button"
                        onClick={() => setExpanded(true)}
                    >
                        Add email &amp; password
                    </button>
                </>
            ) : (
                <form onSubmit={handleSubmit} className="security-form">
                    <input
                        type="email"
                        placeholder="Email address"
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        autoComplete="email"
                        required
                    />
                    <input
                        type="password"
                        placeholder="Password (min. 8 characters)"
                        minLength={8}
                        maxLength={128}
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        autoComplete="new-password"
                        required
                    />

                    {error && <p className="error">{error}</p>}

                    <div className="security-card-actions">
                        <button
                            type="submit"
                            className="primary-button"
                            disabled={loading}
                        >
                            {loading ? 'Saving...' : 'Save credentials'}
                        </button>
                        <button
                            type="button"
                            className="ghost-button"
                            onClick={() => {
                                setExpanded(false);
                                setError('');
                            }}
                        >
                            Cancel
                        </button>
                    </div>
                </form>
            )}
        </div>
    );
}

export default SecureAccountCard;
