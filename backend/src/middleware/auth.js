const admin = require('../lib/firebase');
const prisma = require('../lib/prisma');

/**
 * Verifies the Firebase ID token from the Authorization header.
 * Attaches the User record from the database to req.user.
 */
async function authenticate(req, res, next) {
  const authHeader = req.headers.authorization;

  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return res.status(401).json({ error: 'Missing or invalid authorization header' });
  }

  const token = authHeader.split(' ')[1];

  try {
    const decoded = await admin.auth().verifyIdToken(token);

    // Find or create user in our DB
    let user = await prisma.user.findUnique({
      where: { firebaseUid: decoded.uid },
    });

    if (!user) {
      user = await prisma.user.create({
        data: {
          firebaseUid: decoded.uid,
          email: decoded.email,
          name: decoded.name || null,
          profileImage: decoded.picture || null,
        },
      });
    }

    req.user = user;
    next();
  } catch (err) {
    console.error('[Auth Error]', err.message);
    return res.status(401).json({ error: 'Invalid or expired token' });
  }
}

module.exports = { authenticate };
