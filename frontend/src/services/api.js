import axios from 'axios';

// Implicit, backendul este accesat prin aceeasi adresa ca frontendul:
// serverul Vite trimite /api si /socket.io mai departe (vezi vite.config.js).
// Asa aplicatia merge si prin tunelul Cloudflare, de pe telefon.
// Pentru un backend separat, seteaza VITE_API_ORIGIN.
export const API_ORIGIN =
    import.meta.env.VITE_API_ORIGIN || window.location.origin;

const api = axios.create({
    baseURL: `${API_ORIGIN}/api`
});

api.interceptors.request.use((config) => {
    const token = localStorage.getItem('token');

    if (token) {
        config.headers.Authorization = `Bearer ${token}`;
    }

    return config;
});

api.interceptors.response.use(
    (response) => response,
    (error) => {
        const isLoginRequest = error.config?.url?.includes('/auth/login');

        if (error.response?.status === 401 && !isLoginRequest) {
            localStorage.removeItem('token');
            localStorage.removeItem('user');

            if (window.location.pathname !== '/login') {
                window.location.href = '/login';
            }
        }

        return Promise.reject(error);
    }
);

export default api;
