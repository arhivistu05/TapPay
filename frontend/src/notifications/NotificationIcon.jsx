import { notificationTone } from './format';

const PATHS = {
    accepted: <path d="M20 6 9 17l-5-5" />,
    declined: <path d="M18 6 6 18M6 6l12 12" />,
    request: (
        <>
            <path d="M19 7V4a1 1 0 0 0-1-1H5a2 2 0 0 0 0 4h15a1 1 0 0 1 1 1v4h-3a2 2 0 0 0 0 4h3a1 1 0 0 0 1-1v-2a1 1 0 0 0-1-1" />
            <path d="M3 5v14a2 2 0 0 0 2 2h15a1 1 0 0 0 1-1v-4" />
        </>
    ),
    info: (
        <>
            <path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9" />
            <path d="M10.3 21a1.94 1.94 0 0 0 3.4 0" />
        </>
    )
};

function NotificationIcon({ notification }) {
    const tone = notificationTone(notification);

    return (
        <span className={`notif-icon notif-icon-${tone}`} aria-hidden="true">
            <svg
                width="16"
                height="16"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.2"
                strokeLinecap="round"
                strokeLinejoin="round"
            >
                {PATHS[tone]}
            </svg>
        </span>
    );
}

export default NotificationIcon;
