import { randomBytes } from 'node:crypto';
import { Request, RequestHandler, Router, json } from 'express';
import { DEMO_CREDENTIALS } from '../app/data/demo-credentials';
 
const COOKIE_NAME = 'contura_session';
const SESSION_DURATION = 8 * 60 * 60 * 1000;
 
export function createSessionAuth() {
  const router = Router();
  const sessions = new Map<string, number>();
 
  function token(req: Request): string | undefined {
    return req.headers.cookie?.split(';')
      .map((part) => part.trim())
      .find((part) => part.startsWith(`${COOKIE_NAME}=`))
      ?.slice(COOKIE_NAME.length + 1);
  }
 
  function authenticated(req: Request): boolean {
    const value = token(req);
    if (!value) {
      return false;
    }
    const expires = sessions.get(value);
    if (expires === undefined || expires <= Date.now()) {
      sessions.delete(value);
      return false;
    }
    return true;
  }
 
  const sameOrigin: RequestHandler = (req, res, next) => {
    const origin = req.get('origin');
    if (req.get('sec-fetch-site') === 'cross-site'
      || (origin && origin !== `${req.protocol}://${req.get('host')}`)) {
      res.status(403).json({ message: 'Cross-origin changes are not allowed.' });
      return;
    }
    next();
  };
 
  const requireSession: RequestHandler = (req, res, next) => {
    if (!authenticated(req)) {
      res.status(401).json({ message: 'Please log in to manage customers.' });
      return;
    }
    sameOrigin(req, res, next);
  };
 
  router.use((_req, res, next) => {
    res.setHeader('Cache-Control', 'no-store');
    next();
  });
  router.get('/', (req, res) => res.json({ authenticated: authenticated(req) }));
  router.post('/', sameOrigin, json({ limit: '1kb' }), (req, res) => {
    const credentials: unknown = req.body;
    if (typeof credentials !== 'object' || credentials === null
      || !('username' in credentials) || !('password' in credentials)
      || credentials.username !== DEMO_CREDENTIALS.username
      || credentials.password !== DEMO_CREDENTIALS.password) {
      res.status(401).json({ message: 'Invalid username or password. Use the test credentials shown below.' });
      return;
    }
    for (const [value, expires] of sessions) {
      if (expires <= Date.now()) {
        sessions.delete(value);
      }
    }
    const previous = token(req);
    if (previous) {
      sessions.delete(previous);
    }
    const value = randomBytes(32).toString('hex');
    sessions.set(value, Date.now() + SESSION_DURATION);
    res.cookie(COOKIE_NAME, value, {
      httpOnly: true, sameSite: 'strict', secure: req.secure,
      path: '/api', maxAge: SESSION_DURATION
    });
    res.json({ authenticated: true });
  });
  router.delete('/', sameOrigin, (req, res) => {
    const value = token(req);
    if (value) {
      sessions.delete(value);
    }
    res.clearCookie(COOKIE_NAME, {
      httpOnly: true, sameSite: 'strict', secure: req.secure, path: '/api'
    });
    res.sendStatus(204);
  });
 
  return { router, requireSession };
}
 