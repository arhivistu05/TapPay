const express = require('express');
const request = require('supertest');
const setupSwagger = require('../docs/swagger');
const { swaggerSpec } = require('../docs/swagger');

describe('Documentatia API (Swagger)', () => {
    test('descrie toate rutele aplicatiei', () => {
        expect(Object.keys(swaggerSpec.paths).sort()).toEqual([
            '/api/auth/credentials',
            '/api/auth/forgot-password',
            '/api/auth/login',
            '/api/auth/register',
            '/api/auth/reset-password',
            '/api/auth/reset-password/verify',
            '/api/notifications',
            '/api/notifications/read-all',
            '/api/notifications/{id}/read',
            '/api/push/public-key',
            '/api/push/subscribe',
            '/api/push/test',
            '/api/push/unsubscribe',
            '/api/requests',
            '/api/requests/incoming',
            '/api/requests/me',
            '/api/requests/{id}',
            '/api/requests/{id}/join',
            '/api/requests/{id}/respond'
        ]);
    });

    test('serveste specificatia la /api-docs.json si pagina la /api-docs', async () => {
        const app = express();
        setupSwagger(app);

        const json = await request(app).get('/api-docs.json');
        expect(json.status).toBe(200);
        expect(json.body.info.title).toBe('TapPay API');

        const page = await request(app).get('/api-docs/');
        expect(page.status).toBe(200);
        expect(page.text).toContain('swagger-ui');
    });
});
