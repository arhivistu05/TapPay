import { useEffect } from 'react';
import { useNotifications } from './NotificationsContext';
import NotificationIcon from './NotificationIcon';

const TOAST_DURATION_MS = 7000;

function Toast({ notification, onOpen, dismiss }) {
    const { id } = notification;

    useEffect(() => {
        const timer = setTimeout(() => dismiss(id), TOAST_DURATION_MS);
        return () => clearTimeout(timer);
    }, [id, dismiss]);

    return (
        <div className="toast" role="status">
            <button
                type="button"
                className="toast-body"
                onClick={onOpen}
            >
                <NotificationIcon notification={notification} />
                <span className="toast-text">
                    <strong>{notification.title}</strong>
                    <span>{notification.message}</span>
                </span>
            </button>
            <button
                type="button"
                className="toast-close"
                onClick={() => dismiss(id)}
                aria-label="Dismiss notification"
            >
                ✕
            </button>
        </div>
    );
}

// Notificarile noi apar pe orice pagina a aplicatiei
function NotificationToasts() {
    const { toasts, openNotification, dismissToast } = useNotifications();

    if (toasts.length === 0) {
        return null;
    }

    return (
        <div className="toast-stack" aria-live="polite">
            {toasts.map((notification) => (
                <Toast
                    key={notification.id}
                    notification={notification}
                    onOpen={() => openNotification(notification)}
                    dismiss={dismissToast}
                />
            ))}
        </div>
    );
}

export default NotificationToasts;
