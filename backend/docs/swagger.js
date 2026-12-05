const path = require('path');
const swaggerJsdoc = require('swagger-jsdoc');
const swaggerUi = require('swagger-ui-express');

const swaggerSpec = swaggerJsdoc({
    definition: {
        openapi: '3.0.3',
        info: {
            title: 'TapPay API',
            version: '1.0.0',
            description:
                'API pentru cereri de plata intre prieteni, cu cod QR ' +
                'si notificari in timp real prin Socket.IO.'
        },
        servers: [
            {
                url: `http://localhost:${process.env.PORT || 3000}`
            }
        ]
    },
    apis: [path.join(__dirname, 'openapi.js')]
});

// Documentatia interactiva: /api-docs
// Specificatia JSON: /api-docs.json
function setupSwagger(app) {
    app.get('/api-docs.json', (req, res) => {
        res.json(swaggerSpec);
    });

    app.use('/api-docs', swaggerUi.serve, swaggerUi.setup(swaggerSpec));
}

module.exports = setupSwagger;
module.exports.swaggerSpec = swaggerSpec;
