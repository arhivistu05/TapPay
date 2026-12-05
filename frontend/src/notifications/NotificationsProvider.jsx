import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { io } from 'socket.io-client';
import api, { API_ORIGIN } from '../services/api';
import { NotificationsContext } from './NotificationsContext';
import {
    isPushSupported,
    registerServiceWorker,
    subscribeToPush,
    unsubscribeFromPush
} from './pushClient';

const LIST_LIMIT = 20;
const MAX_TOASTS = 3;
const OPT_OUT_KEY = 'tappay-push-opt-out';

function initialPushState() {
    if (!isPushSupported()) {
        return 'unsupported';
    }

    return Notification.permission === 'denied' ? 'denied' : 'default';
}

async function fetchNotifications() {
    const { data } = await api.get(`/notifications?limit=${LIST_LIMIT}`);
    return data;
}

function emptySession(token) {
    return { token, notifications: [], unreadCount: 0 };
}

// Notificare de sistem afisata direct din pagina, cand aplicatia e deschisa
// intr-un tab din fundal si push-ul nu este activ pe acest dispozitiv.
async function showFromPage(notification, onOpen) {
    const options = {
        body: notification.message,
        tag: `notification-${notification.id}`,
        icon: '/icon-192.png',
        badge: '/badge-96.png',
        data: { url: notification.url || '/dashboard' }
    };

    const registration = 'serviceWorker' in navigator
        ? await navigator.serviceWorker.getRegistration()
        : null;

    if (registration) {
        await registration.showNotification(notification.title, options);
        return;
    }

    const shown = new Notification(notification.title, options);

    shown.onclick = () => {
        window.focus();
        onOpen(notification);
        shown.close();
    };
}

export default function NotificationsProvider({ children }) {
    // Tokenul se reciteste la fiecare schimbare de pagina (logare, delogare)
    useLocation();
    const navigate = useNavigate();
    const token = localStorage.getItem('token');

    const [session, setSession] = useState(() => emptySession(token));
    const [toasts, setToasts] = useState([]);
    const [pushState, setPushState] = useState(initialPushState);
    const pushStateRef = useRef(pushState);

    // Alt cont logat: lista porneste de la zero
    if (session.token !== token) {
        setSession(emptySession(token));
    }

    useEffect(() => {
        pushStateRef.current = pushState;
    }, [pushState]);

    // O singura conexiune Socket.IO pentru toata aplicatia
    const socket = useMemo(
        () => (token ? io(API_ORIGIN, { auth: { token }, autoConnect: false }) : null),
        [token]
    );

    useEffect(() => {
        if (!socket) {
            return undefined;
        }

        socket.connect();

        return () => {
            socket.disconnect();
        };
    }, [socket]);

    const applyList = useCallback((data) => {
        setSession((current) => (
            current.token === token
                ? {
                    token,
                    notifications: data.notifications,
                    unreadCount: data.unreadCount
                }
                : current
        ));
    }, [token]);

    const refresh = useCallback(() => {
        if (!token) {
            return;
        }

        fetchNotifications()
            .then(applyList)
            .catch(() => {
                // lista ramane cea existenta; se reincearca la reconectare
            });
    }, [token, applyList]);

    useEffect(() => {
        if (!token) {
            return undefined;
        }

        let cancelled = false;

        fetchNotifications()
            .then((data) => {
                if (!cancelled) applyList(data);
            })
            .catch(() => {});

        return () => {
            cancelled = true;
        };
    }, [token, applyList]);

    const dismissToast = useCallback((id) => {
        setToasts((current) => current.filter((toast) => toast.id !== id));
    }, []);

    const markRead = useCallback((id) => {
        setSession((current) => {
            const target = current.notifications.find((n) => n.id === id);

            if (!target || target.readAt) {
                return current;
            }

            return {
                ...current,
                unreadCount: Math.max(0, current.unreadCount - 1),
                notifications: current.notifications.map((n) => (
                    n.id === id ? { ...n, readAt: new Date().toISOString() } : n
                ))
            };
        });

        api.post(`/notifications/${id}/read`).catch(() => {});
    }, []);

    const markAllRead = useCallback(() => {
        const now = new Date().toISOString();

        setSession((current) => ({
            ...current,
            unreadCount: 0,
            notifications: current.notifications.map((n) => (
                n.readAt ? n : { ...n, readAt: now }
            ))
        }));

        api.post('/notifications/read-all').catch(() => {});
    }, []);

    const openNotification = useCallback((notification) => {
        markRead(notification.id);
        dismissToast(notification.id);
        navigate(notification.url || '/dashboard');
    }, [dismissToast, markRead, navigate]);

    // Notificari noi in timp real, pe orice pagina
    useEffect(() => {
        if (!socket) {
            return undefined;
        }

        const onNotification = (notification) => {
            setSession((current) => ({
                ...current,
                unreadCount: current.unreadCount + 1,
                notifications: [
                    notification,
                    ...current.notifications.filter((n) => n.id !== notification.id)
                ].slice(0, LIST_LIMIT)
            }));

            setToasts((current) => [
                ...current.filter((toast) => toast.id !== notification.id),
                notification
            ].slice(-MAX_TOASTS));

            const tabHidden = document.visibilityState === 'hidden';
            const canNotify = 'Notification' in window &&
                Notification.permission === 'granted';

            // Cu push activ, notificarea de sistem vine de la service worker
            if (tabHidden && canNotify && pushStateRef.current !== 'enabled') {
                showFromPage(notification, openNotification).catch(() => {});
            }
        };

        // Dupa o reconectare, aducem ce s-a primit intre timp
        const onReconnect = () => refresh();

        socket.on('notification', onNotification);
        socket.io.on('reconnect', onReconnect);

        return () => {
            socket.off('notification', onNotification);
            socket.io.off('reconnect', onReconnect);
        };
    }, [socket, refresh, openNotification]);

    // La logare: service worker + reabonare automata daca permisiunea exista
    useEffect(() => {
        if (!token || !isPushSupported()) {
            return undefined;
        }

        let cancelled = false;

        (async () => {
            await registerServiceWorker();

            if (Notification.permission !== 'granted') {
                return;
            }

            if (localStorage.getItem(OPT_OUT_KEY) === '1') {
                if (!cancelled) setPushState('disabled');
                return;
            }

            try {
                const result = await subscribeToPush();
                if (!cancelled) setPushState(result);
            } catch {
                if (!cancelled) setPushState('disabled');
            }
        })();

        return () => {
            cancelled = true;
        };
    }, [token]);

    const enablePush = useCallback(async () => {
        localStorage.removeItem(OPT_OUT_KEY);
        setPushState('loading');

        try {
            setPushState(await subscribeToPush());
        } catch {
            setPushState('error');
        }
    }, []);

    const disablePush = useCallback(async () => {
        localStorage.setItem(OPT_OUT_KEY, '1');
        setPushState('loading');

        try {
            await unsubscribeFromPush();
        } finally {
            setPushState('disabled');
        }
    }, []);

    const sendTest = useCallback(async () => {
        const { data } = await api.post('/push/test');
        return data.devices;
    }, []);

    const cleanupBeforeLogout = useCallback(async () => {
        if (pushStateRef.current !== 'enabled') {
            return;
        }

        try {
            await unsubscribeFromPush();
        } catch {
            // delogarea continua oricum
        }
    }, []);

    const value = useMemo(() => ({
        socket,
        notifications: session.notifications,
        unreadCount: session.unreadCount,
        toasts,
        pushState,
        markRead,
        markAllRead,
        openNotification,
        dismissToast,
        enablePush,
        disablePush,
        sendTest,
        cleanupBeforeLogout
    }), [
        socket,
        session,
        toasts,
        pushState,
        markRead,
        markAllRead,
        openNotification,
        dismissToast,
        enablePush,
        disablePush,
        sendTest,
        cleanupBeforeLogout
    ]);

    return (
        <NotificationsContext.Provider value={value}>
            {children}
        </NotificationsContext.Provider>
    );
}
