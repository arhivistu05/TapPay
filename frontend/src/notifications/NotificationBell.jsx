import { useEffect, useRef, useState } from 'react';
import { useNotifications } from './NotificationsContext';
import NotificationIcon from './NotificationIcon';
import PushControls from './PushControls';
import { timeAgo } from './format';

function NotificationBell() {
    const {
        notifications,
        unreadCount,
        markAllRead,
        openNotification
    } = useNotifications();

    const [open, setOpen] = useState(false);
    const wrapperRef = useRef(null);

    // Se inchide la click in afara sau la Escape
    useEffect(() => {
        if (!open) {
            return undefined;
        }

        const onPointerDown = (event) => {
            if (wrapperRef.current && !wrapperRef.current.contains(event.target)) {
                setOpen(false);
            }
        };

        const onKeyDown = (event) => {
            if (event.key === 'Escape') {
                setOpen(false);
            }
        };

        document.addEventListener('mousedown', onPointerDown);
        document.addEventListener('keydown', onKeyDown);

        return () => {
            document.removeEventListener('mousedown', onPointerDown);
            document.removeEventListener('keydown', onKeyDown);
        };
    }, [open]);

    const badge = unreadCount > 9 ? '9+' : String(unreadCount);

    return (
        <div className="bell-wrapper" ref={wrapperRef}>
            <button
                type="button"
                className="icon-pill bell-button"
                onClick={() => setOpen((value) => !value)}
                aria-label={`Notifications, ${unreadCount} unread`}
                aria-expanded={open}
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
                {unreadCount > 0 && <span className="bell-badge">{badge}</span>}
            </button>

            {open && (
                <div className="notif-panel" role="dialog" aria-label="Notifications">
                    <div className="notif-panel-header">
                        <h3>Notifications</h3>
                        {unreadCount > 0 && (
                            <button type="button" className="push-link" onClick={markAllRead}>
                                Mark all as read
                            </button>
                        )}
                    </div>

                    {notifications.length === 0 ? (
                        <p className="muted-text notif-empty">No notifications yet.</p>
                    ) : (
                        <ul className="notif-list">
                            {notifications.map((notification) => (
                                <li key={notification.id}>
                                    <button
                                        type="button"
                                        className={`notif-item${notification.readAt ? '' : ' notif-unread'}`}
                                        onClick={() => {
                                            setOpen(false);
                                            openNotification(notification);
                                        }}
                                    >
                                        <NotificationIcon notification={notification} />
                                        <span className="notif-text">
                                            <strong>{notification.title}</strong>
                                            <span>{notification.message}</span>
                                            <small>{timeAgo(notification.createdAt)}</small>
                                        </span>
                                    </button>
                                </li>
                            ))}
                        </ul>
                    )}

                    <div className="notif-panel-footer">
                        <PushControls compact />
                    </div>
                </div>
            )}
        </div>
    );
}

export default NotificationBell;
