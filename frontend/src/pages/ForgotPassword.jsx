import { useState } from 'react';
import { Link } from 'react-router-dom';
import api from '../services/api';

function ForgotPassword() {
    const [email, setEmail] = useState('');
    const [message, setMessage] = useState('');
    const [error, setError] = useState('');
    const [loading, setLoading] = useState(false);

    const handleSubmit = async (e) => {
        e.preventDefault();
        setError('');
        setMessage('');
        setLoading(true);

        try {
            const response = await api.post('/auth/forgot-password', {
                email: email.trim()
            });

            setMessage(
                response.data?.message ||
                    'If an account with that email exists, a password reset link has been sent.'
            );
        } catch (err) {
            setError(
                err.response?.data?.message ||
                    'Could not request password reset.'
            );
        } finally {
            setLoading(false);
        }
    };

    return (
        <div className="login-container">
            <div className="login-card">
                <Link to="/login" className="back-link">
                    ← Back to Sign in
                </Link>

                <h1 className="page-title">Reset password</h1>
                <p className="muted-text" style={{ marginBottom: '16px' }}>
                    Enter your account email and we&apos;ll send you a reset link.
                </p>

                <form onSubmit={handleSubmit} className="card">
                    <label htmlFor="reset-email">Email</label>
                    <input
                        id="reset-email"
                        type="email"
                        placeholder="ana@example.com"
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        autoComplete="email"
                        required
                    />

                    {error && <p className="error">{error}</p>}
                    {message && <p className="success-banner">{message}</p>}

                    <button
                        type="submit"
                        className="primary-button"
                        disabled={loading}
                    >
                        {loading ? 'Sending link...' : 'Send reset link'}
                    </button>
                </form>
            </div>
        </div>
    );
}

export default ForgotPassword;
