// Autentificare cu email si parola.
// Logarea doar cu username (authController.login) ramane disponibila
// pentru conturile care nu au inca email si parola.

const jwt = require('jsonwebtoken');
const { UniqueConstraintError } = require('sequelize');
const { User } = require('../models');
const {
    hashPassword,
    verifyPassword,
    verifyAgainstDummy
} = require('../utils/password');

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const PASSWORD_MIN_LENGTH = 8;
const PASSWORD_MAX_LENGTH = 128;
const USERNAME_MAX_LENGTH = 50;

function normalizeEmail(email) {
    return typeof email === 'string' ? email.trim().toLowerCase() : '';
}

function validateEmail(email) {
    if (!email || email.length > 254 || !EMAIL_PATTERN.test(email)) {
        return 'A valid email is required';
    }

    return null;
}

function validatePassword(password) {
    if (typeof password !== 'string') {
        return 'Password is required';
    }

    if (
        password.length < PASSWORD_MIN_LENGTH ||
        password.length > PASSWORD_MAX_LENGTH
    ) {
        return `Password must be between ${PASSWORD_MIN_LENGTH} and ${PASSWORD_MAX_LENGTH} characters`;
    }

    return null;
}

function createToken(user) {
    return jwt.sign(
        {
            id: user.id,
            username: user.username
        },
        process.env.JWT_SECRET,
        {
            expiresIn: '24h',
            algorithm: 'HS256'
        }
    );
}

function publicUser(user) {
    return {
        id: user.id,
        username: user.username,
        email: user.email
    };
}

// POST /api/auth/register
const register = async (req, res) => {
    try {
        const body = req.body || {};
        const username =
            typeof body.username === 'string' ? body.username.trim() : '';
        const email = normalizeEmail(body.email);
        const { password } = body;

        if (!username || username.length > USERNAME_MAX_LENGTH) {
            return res.status(400).json({
                message: `Username is required (max ${USERNAME_MAX_LENGTH} characters)`
            });
        }

        const validationError =
            validateEmail(email) || validatePassword(password);

        if (validationError) {
            return res.status(400).json({ message: validationError });
        }

        const existing = await User.findOne({ where: { username } });

        if (existing) {
            return res.status(409).json({
                message: 'Username is already taken'
            });
        }

        const emailOwner = await User.findOne({ where: { email } });

        if (emailOwner) {
            return res.status(409).json({
                message: 'Email is already registered'
            });
        }

        const user = await User.create({
            username,
            email,
            passwordHash: await hashPassword(password)
        });

        return res.status(201).json({
            message: 'Registration successful',
            user: publicUser(user),
            token: createToken(user)
        });

    } catch (error) {
        if (error instanceof UniqueConstraintError) {
            return res.status(409).json({
                message: 'Username or email is already registered'
            });
        }

        console.error(error);

        return res.status(500).json({
            message: 'Internal server error'
        });
    }
};

// POST /api/auth/login cu { email, password }
const loginWithEmail = async (req, res) => {
    try {
        const body = req.body || {};
        const email = normalizeEmail(body.email);
        const { password } = body;

        if (
            validateEmail(email) ||
            typeof password !== 'string' ||
            password === ''
        ) {
            return res.status(400).json({
                message: 'Email and password are required'
            });
        }

        const user = await User.scope('withPassword').findOne({
            where: { email }
        });

        const valid = user && user.passwordHash
            ? await verifyPassword(password, user.passwordHash)
            : await verifyAgainstDummy(password);

        if (!valid) {
            return res.status(401).json({
                message: 'Invalid email or password'
            });
        }

        return res.status(200).json({
            message: 'Login successful',
            user: publicUser(user),
            token: createToken(user)
        });

    } catch (error) {
        console.error(error);

        return res.status(500).json({
            message: 'Internal server error'
        });
    }
};

// POST /api/auth/credentials (necesita token)
// Un cont vechi, creat doar cu username, isi adauga email si parola.
const setCredentials = async (req, res) => {
    try {
        const body = req.body || {};
        const email = normalizeEmail(body.email);
        const { password } = body;

        const validationError =
            validateEmail(email) || validatePassword(password);

        if (validationError) {
            return res.status(400).json({ message: validationError });
        }

        const user = await User.scope('withPassword').findByPk(req.user.id);

        if (!user) {
            return res.status(404).json({
                message: 'User not found'
            });
        }

        if (user.passwordHash) {
            return res.status(409).json({
                message: 'This account already has a password'
            });
        }

        const emailOwner = await User.findOne({ where: { email } });

        if (emailOwner && emailOwner.id !== user.id) {
            return res.status(409).json({
                message: 'Email is already registered'
            });
        }

        user.email = email;
        user.passwordHash = await hashPassword(password);
        await user.save();

        return res.status(200).json({
            message: 'Email and password saved',
            user: publicUser(user)
        });

    } catch (error) {
        if (error instanceof UniqueConstraintError) {
            return res.status(409).json({
                message: 'Email is already registered'
            });
        }

        console.error(error);

        return res.status(500).json({
            message: 'Internal server error'
        });
    }
};

module.exports = {
    register,
    loginWithEmail,
    setCredentials
};
