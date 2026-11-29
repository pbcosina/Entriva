import { HttpError } from './http.js';

export function requireStaff(auth, db) {
  return async (req, _res, next) => {
    const match = req.get('authorization')?.match(/^Bearer (\S+)$/i);
    if (!match) throw new HttpError(401, 'Sign in to continue.');

    let uid;
    try {
      ({ uid } = await auth.verifyIdToken(match[1], true));
    } catch (error) {
      if (['auth/argument-error', 'auth/invalid-argument', 'auth/invalid-id-token',
        'auth/id-token-expired', 'auth/id-token-revoked', 'auth/user-disabled',
        'auth/user-not-found'].includes(error.code)) {
        throw new HttpError(401, 'Your session has expired. Sign in again.');
      }
      throw error;
    }
    const profile = (await db.collection('staff_users').doc(uid).get()).data();
    if (profile?.status !== 'active' || !['organizer', 'door_staff'].includes(profile.role)) {
      throw new HttpError(403, 'This account does not have staff access.');
    }
    req.staff = { uid, name: profile.name, username: profile.username, role: profile.role };
    next();
  };
}

export function requireOrganizer(req, _res, next) {
  if (req.staff.role !== 'organizer') throw new HttpError(403, 'This page is available to organizers.');
  next();
}
