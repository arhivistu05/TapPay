import {
    BrowserRouter,
    Navigate,
    Route,
    Routes,
    useLocation
} from 'react-router-dom';
import Login from './pages/Login';
import Register from './pages/Register';
import ForgotPassword from './pages/ForgotPassword';
import Dashboard from './pages/Dashboard';
import CreateRequest from './pages/CreateRequest';
import RequestDetails from './pages/RequestDetails';
import RespondRequest from './pages/RespondRequest';
import NotificationsProvider from './notifications/NotificationsProvider';
import NotificationToasts from './notifications/NotificationToasts';
import './App.css';

function ProtectedRoute({ children }) {
    const location = useLocation();
    const token = localStorage.getItem('token');

    if (!token) {
        return (
            <Navigate
                to="/login"
                replace
                state={{ from: `${location.pathname}${location.search}` }}
            />
        );
    }

    return children;
}

function HomeRedirect() {
    const token = localStorage.getItem('token');
    return <Navigate to={token ? '/dashboard' : '/login'} replace />;
}

function App() {
    return (
        <BrowserRouter>
            <NotificationsProvider>
                <NotificationToasts />
                <Routes>
                    <Route path="/" element={<HomeRedirect />} />
                    <Route path="/login" element={<Login />} />
                    <Route path="/register" element={<Register />} />
                    <Route path="/forgot-password" element={<ForgotPassword />} />
                    <Route
                        path="/dashboard"
                        element={
                            <ProtectedRoute>
                                <Dashboard />
                            </ProtectedRoute>
                        }
                    />
                    <Route
                        path="/create"
                        element={
                            <ProtectedRoute>
                                <CreateRequest />
                            </ProtectedRoute>
                        }
                    />
                    <Route
                        path="/requests/:id"
                        element={
                            <ProtectedRoute>
                                <RequestDetails />
                            </ProtectedRoute>
                        }
                    />
                    <Route
                        path="/pay/:id"
                        element={
                            <ProtectedRoute>
                                <RespondRequest />
                            </ProtectedRoute>
                        }
                    />
                    <Route path="*" element={<Navigate to="/" replace />} />
                </Routes>
            </NotificationsProvider>
        </BrowserRouter>
    );
}

export default App;
