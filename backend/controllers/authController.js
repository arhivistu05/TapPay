const { User } = require('../models');
const jwt = require('jsonwebtoken');

const login = async (req, res) => {
    try {
        const { username } = req.body || {};

        if (
            typeof username !== 'string' ||
            username.trim() === ''
        ) {
            return res.status(400).json({
                message: 'Username is required'
            });
        }

        // Conturile protejate cu parola nu se mai pot accesa doar cu username
        const protectedUser = await User.scope('withPassword').findOne({
            where: {
                username: username.trim()
            }
        });

        if (protectedUser && protectedUser.passwordHash) {
            return res.status(401).json({
                message: 'This account requires email and password'
            });
        }

        const [user, created] = await User.findOrCreate({
            where: {
                username: username.trim()
            }
        });

        const token = jwt.sign(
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

        return res.status(created ? 201 : 200).json({
            message: 'Login successful',
            user: {
                id: user.id,
                username: user.username
            },
            token
        });

    } catch (error) {
        console.error(error);

        return res.status(500).json({
            message: 'Internal server error'
        });
    }
};

module.exports = { login };