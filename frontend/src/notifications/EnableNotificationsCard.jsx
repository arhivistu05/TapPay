import { useState } from 'react';
import { useNotifications } from './NotificationsContext';
import PushControls from './PushControls';

const DISMISSED_KEY = 'tappay-push-card-dismissed';

// Invitatie (o singura data) de a activa notificarile pe acest dispozitiv
function EnableNotificationsCard() {
    const { pushState } = useNotifications();
    const [dismissed, setDismissed] = useState(
        () => localStorage.getItem(DISMISSED_KEY) === '1'
    );

    const shouldShow = !dismissed &&
        ['default', 'loading', 'error', 'unsupported'].includes(pushState);

    if (!shouldShow) {
        return null;
    }

    const dismiss = () => {
        localStorage.setItem(DISMISSED_KEY, '1');
        setDismissed(true);
    };

    return (
        <div className="push-card">
            <div className="push-card-header">
                <strong>Never miss an answer</strong>
                <button type="button" className="push-link push-link-muted" onClick={dismiss}>
                    Not now
                </button>
            </div>
            <PushControls />
        </div>
    );
}

export default EnableNotificationsCard;
