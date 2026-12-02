import React, { createContext, useContext, useEffect, useState } from 'react';
import { auth, db, googleProvider, handleFirestoreError, OperationType } from './firebase';
import { signInWithPopup, signOut, onAuthStateChanged, signInWithEmailAndPassword, User as FirebaseUser } from 'firebase/auth';
import { doc, getDoc, setDoc, serverTimestamp } from 'firebase/firestore';
import { resolveHarbBrandSlug } from './tenantBootstrap';

interface UserProfile {
  uid: string;
  email: string;
  displayName: string | null;
  photoURL: string | null;
  role: 'admin' | 'employee' | 'customer';
  createdAt: any;
}

interface AuthContextType {
  user: UserProfile | null;
  loading: boolean;
  signInWithGoogle: () => Promise<void>;
  loginWithEmail: (email: string, password: string) => Promise<void>;
  logout: () => Promise<void>;
}

function getVerifiedSsoAdminProfile(): UserProfile | null {
  if (typeof window === 'undefined') return null;
  try {
    const slug = resolveHarbBrandSlug() || new URLSearchParams(window.location.search).get('tenant') || 'default';
    const rawSso = (window as any).__TENANT_SSO_USER__ || JSON.parse(sessionStorage.getItem(`t2_rest_sso_${slug}`) || 'null');
    if (rawSso && rawSso.role === 'admin') {
      return {
        uid: rawSso.id || `sso_admin_${slug}`,
        email: rawSso.email || `owner@${slug}.t2.app`,
        displayName: rawSso.name || 'مدير المطعم',
        photoURL: null,
        role: 'admin',
        createdAt: new Date().toISOString(),
      };
    }
  } catch {}
  return null;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<UserProfile | null>(() => getVerifiedSsoAdminProfile());
  const [loading, setLoading] = useState(() => !getVerifiedSsoAdminProfile());

  useEffect(() => {
    const ssoAdmin = getVerifiedSsoAdminProfile();
    if (ssoAdmin) {
      setUser(ssoAdmin);
      setLoading(false);
    }

    const unsubscribe = onAuthStateChanged(auth, async (firebaseUser) => {
      if (firebaseUser) {
        try {
          const userDocRef = doc(db, 'users', firebaseUser.uid);
          const userDoc = await getDoc(userDocRef);
          
          if (userDoc.exists()) {
            setUser(userDoc.data() as UserProfile);
          } else {
            // Create new user profile
            const newUser: any = {
              uid: firebaseUser.uid,
              email: firebaseUser.email || '',
              role: firebaseUser.uid === 'vek6W5b1mcQLnvnGx42FA1ZKBAp2' ? 'admin' : 'customer',
              createdAt: serverTimestamp(),
            };
            
            if (firebaseUser.displayName) {
              newUser.displayName = firebaseUser.displayName;
            }
            if (firebaseUser.photoURL) {
              newUser.photoURL = firebaseUser.photoURL;
            }
            
            try {
              await setDoc(userDocRef, newUser);
              setUser(newUser as UserProfile);
            } catch (setErr) {
              handleFirestoreError(setErr, OperationType.WRITE, `users/${firebaseUser.uid}`);
            }
          }
        } catch (error) {
          handleFirestoreError(error, OperationType.GET, `users/${firebaseUser.uid}`);
        }
      } else {
        const activeSso = getVerifiedSsoAdminProfile();
        setUser(activeSso || null);
      }
      setLoading(false);
    });

    return () => unsubscribe();
  }, []);

  const signInWithGoogle = async () => {
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (error) {
      console.error('Error signing in with Google', error);
      throw error;
    }
  };

  const loginWithEmail = async (email: string, password: string) => {
    try {
      await signInWithEmailAndPassword(auth, email, password);
    } catch (error) {
      console.error('Error signing in with Email', error);
      throw error;
    }
  };

  const logout = async () => {
    try {
      if (typeof window !== 'undefined') {
        const slug = resolveHarbBrandSlug() || new URLSearchParams(window.location.search).get('tenant') || 'default';
        (window as any).__TENANT_SSO_USER__ = null;
        try { sessionStorage.removeItem(`t2_rest_sso_${slug}`); } catch {}
      }
      setUser(null);
      await signOut(auth);
    } catch (error) {
      console.error('Error signing out', error);
    }
  };

  return (
    <AuthContext.Provider value={{ user, loading, signInWithGoogle, loginWithEmail, logout }}>
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};
