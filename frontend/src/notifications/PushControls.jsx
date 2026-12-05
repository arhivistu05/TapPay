import { useState } from 'react';
import { useNotifications } from './NotificationsContext';
import { isIos, isStandalone } from './pushClient';

function unsupportedHint() {
    if (isIos() && !isStandalone()) {
        return 'On iPhone: tap Share, then "Add to Home Screen", and open TapPay from the Home Screen to turn on notifications.';
    }

    if (!window.isSecureContext) {
        return 'Phone and desktop notifications need a secure (https) address. Start TapPay with start-global.bat and open the trycloudflare.com link.';
    }

    return 'This browser does not support phone or desktop notifications.';
}

// Activarea notificarilor de sistem pe dispozitivul curent
function PushControls({ compact = false }) {
    const { pushState, enablePush, disablePush, sendTest } = useNotifications();
    const [testMessage, setTestMessage] = useState('');

    const handleTest = async () => {
        setTestMessage('Sending...');

        try {
            const devices = await sendTest();
            setTestMessage(
                devices > 0
                    ? `Test sent to ${devices} device${devices === 1 ? '' : 's'}.`
                    : 'Test sent. No device has notifications turned on yet.'
            );
        } catch (error) {
            setTestMessage(
                error.response?.status === 429
                    ? 'Please wait a minute before sending another test.'
                    : 'Could not send the test notification.'
            );
        }
    };

    if (pushState === 'unsupported') {
        return <p className="push-hint">{unsupportedHint()}</p>;
    }

    if (pushState === 'denied') {
        return (
            <p className="push-hint">
                Notifications are blocked for TapPay. Allow them in the browser
                settings (the icon next to the address), then reload the page.
            </p>
        );
    }

    if (pushState === 'enabled') {
        return (
            <div className="push-controls">
                <p className="push-status">✓ Notifications are on for this device</p>
                <div className="push-actions">
                    <button type="button" className="push-link" onClick={handleTest}>
                        Send a test
                    </button>
                    <button type="button" className="push-link push-link-muted" onClick={disablePush}>
                        Turn off
                    </button>
                </div>
                {testMessage && <p className="push-hint">{testMessage}</p>}
            </div>
        );
    }

    return (
        <div className="push-controls">
            {!compact && (
                <p className="push-hint">
                    Get a notification on this phone or computer when friends
                    answer your requests, even when TapPay is closed.
                </p>
            )}
            <button
                type="button"
                className="push-enable-button"
                onClick={enablePush}
                disabled={pushState === 'loading'}
            >
                {pushState === 'loading' ? 'Turning on...' : 'Turn on notifications'}
            </button>
            {pushState === 'error' && (
                <p className="push-hint">Could not turn on notifications. Please try again.</p>
            )}
        </div>
    );
}

export default PushControls;
