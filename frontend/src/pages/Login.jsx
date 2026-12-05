import { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import api from '../services/api';

function Login() {
    const [mode, setMode] = useState('email');
    const [email, setEmail] = useState('');
    const [password, setPassword] = useState('');
    const [username, setUsername] = useState('');
    const [error, setError] = useState('');
    const [loading, setLoading] = useState(false);

    const navigate = useNavigate();
    const location = useLocation();

    const switchMode = (nextMode) => {
        setMode(nextMode);
        setError('');
    };

    const handleLogin = async (e) => {
        e.preventDefault();
        setError('');
        setLoading(true);

        try {
            const payload =
                mode === 'email'
                    ? { email: email.trim(), password }
                    : { username: username.trim() };

            const response = await api.post('/auth/login', payload);

            localStorage.setItem('token', response.data.token);
            localStorage.setItem(
                'user',
                JSON.stringify(response.data.user)
            );

            navigate(location.state?.from || '/dashboard', {
                replace: true
            });
        } catch (err) {
            setError(
                err.response?.data?.message || 'Login failed'
            );
        } finally {
            setLoading(false);
        }
    };

    return (
        <div className="login-container">
            <div className="login-card">
                <div className="brand-header">
                    <div className="brand-icon" aria-hidden="true">
                        <svg
                            width="28"
                            height="28"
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
                    </div>
                    <h1 className="brand-title">TapPay</h1>
                    <p className="brand-subtitle">
                        Request payments. Share. Connect.
                    </p>
                </div>

                <div className="auth-tabs" role="tablist">
                    <button
                        type="button"
                        role="tab"
                        aria-selected={mode === 'email'}
                        className={`auth-tab ${mode === 'email' ? 'auth-tab-active' : ''}`}
                        onClick={() => switchMode('email')}
                    >
                        Email & Password
                    </button>
                    <button
                        type="button"
                        role="tab"
                        aria-selected={mode === 'username'}
                        className={`auth-tab ${mode === 'username' ? 'auth-tab-active' : ''}`}
                        onClick={() => switchMode('username')}
                    >
                        Username only
                    </button>
                </div>

                <form onSubmit={handleLogin} className="card">
                    {mode === 'email' ? (
                        <>
                            <label htmlFor="email">Email</label>
                            <input
                                id="email"
                                type="email"
                                placeholder="ana@example.com"
                                value={email}
                                onChange={(e) => setEmail(e.target.value)}
                                autoComplete="email"
                                required
                            />

                            <div className="label-row">
                                <label htmlFor="password">Password</label>
                                <Link
                                    to="/forgot-password"
                                    className="inline-link"
                                >
                                    Forgot password?
                                </Link>
                            </div>
                            <input
                                id="password"
                                type="password"
                                placeholder="Enter your password"
                                value={password}
                                onChange={(e) => setPassword(e.target.value)}
                                autoComplete="current-password"
                                required
                            />
                        </>
                    ) : (
                        <>
                            <label htmlFor="username">Username</label>
                            <input
                                id="username"
                                type="text"
                                placeholder="Enter your username"
                                value={username}
                                onChange={(e) => setUsername(e.target.value)}
                                autoComplete="username"
                                required
                            />
                            <p className="muted-text field-hint">
                                For quick accounts without a password set.
                            </p>
                        </>
                    )}

                    {error && <p className="error">{error}</p>}

                    <button
                        type="submit"
                        className="primary-button"
                        disabled={loading}
                    >
                        {loading ? 'Signing in...' : 'Sign in'}
                    </button>
                </form>

                <p className="auth-footer">
                    Don&apos;t have an account?{' '}
                    <Link
                        to="/register"
                        state={location.state}
                        className="text-link"
                    >
                        Create account
                    </Link>
                </p>
            </div>
        </div>
    );
}

export default Login;
