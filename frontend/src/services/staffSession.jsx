import { onAuthStateChanged, signInWithEmailAndPassword, signOut } from 'firebase/auth';
import { createContext, useContext, useEffect, useState } from 'react';
import { Outlet } from 'react-router-dom';
import { staffAuth } from './firebase.js';
import { useResource } from './useResource.js';

const SessionContext = createContext(null);

export function StaffSession() {
  const [user, setUser] = useState(undefined);
  const [authError, setAuthError] = useState(null);
  const profile = useResource(user ? '/staff/me' : null, user);

  useEffect(() => {
    try {
      return onAuthStateChanged(staffAuth(), setUser);
    } catch {
      setAuthError(new Error('Staff sign-in is temporarily unavailable.'));
      setUser(null);
    }
  }, []);

  return (
    <SessionContext.Provider value={{
      user, staff: profile.data, loading: user === undefined || profile.loading,
      error: authError || profile.error, retry: profile.retry,
    }}>
      <Outlet />
    </SessionContext.Provider>
  );
}

export const useStaffSession = () => useContext(SessionContext);
export const logout = () => signOut(staffAuth());

export async function login(username, password) {
  const normalized = username.trim().toLowerCase();
  if (!/^[a-z0-9][a-z0-9._-]{0,39}$/.test(normalized) || !password) {
    throw new Error('Enter a valid staff username and password.');
  }
  try {
    await signInWithEmailAndPassword(staffAuth(), normalized + '@entriva.example', password);
  } catch (error) {
    if (error.code === 'auth/network-request-failed') {
      throw new Error('Could not reach the sign-in service. Try again.');
    }
    if (error.code === 'auth/too-many-requests') {
      throw new Error('Too many sign-in attempts. Wait a few minutes and try again.');
    }
    if (['auth/invalid-credential', 'auth/invalid-login-credentials', 'auth/wrong-password', 'auth/user-not-found', 'auth/user-disabled'].includes(error.code)) {
      throw new Error('Incorrect username or password. Check your staff username and try again.');
    }
    throw new Error('Staff sign-in is temporarily unavailable. Try again in a moment.');
  }
}
