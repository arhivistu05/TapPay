import { createContext, useContext, useEffect, useRef } from 'react';

export const NotificationsContext = createContext(null);

const EMPTY = {
    socket: null,
    notifications: [],
    unreadCount: 0,
    toasts: [],
    pushState: 'unsupported',
    markRead: () => {},
    markAllRead: () => {},
    openNotification: () => {},
    dismissToast: () => {},
    enablePush: async () => {},
    disablePush: async () => {},
    sendTest: async () => {},
    cleanupBeforeLogout: async () => {}
};

export function useNotifications() {
    return useContext(NotificationsContext) || EMPTY;
}

// Asculta un eveniment Socket.IO pe conexiunea comuna a aplicatiei
export function useSocketEvent(event, handler) {
    const { socket } = useNotifications();
    const handlerRef = useRef(handler);

    useEffect(() => {
        handlerRef.current = handler;
    });

    useEffect(() => {
        if (!socket) {
            return undefined;
        }

        const listener = (...args) => handlerRef.current(...args);
        socket.on(event, listener);

        return () => {
            socket.off(event, listener);
        };
    }, [socket, event]);
}
