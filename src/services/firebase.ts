import { initializeApp, type FirebaseApp } from 'firebase/app';
import { getAnalytics, isSupported, type Analytics } from 'firebase/analytics';

const firebaseConfig = {
  apiKey: 'AIzaSyANLXP8gnKFOVinkHfGUv3_dVZfHVWGMZU',
  authDomain: 'arena-autominas-bdce9.firebaseapp.com',
  projectId: 'arena-autominas-bdce9',
  storageBucket: 'arena-autominas-bdce9.firebasestorage.app',
  messagingSenderId: '85774022704',
  appId: '1:85774022704:web:7e9235e865df9d8ddb15f5',
  measurementId: 'G-VJNEQB8D4K',
};

export const firebaseApp: FirebaseApp = initializeApp(firebaseConfig);

export let firebaseAnalytics: Analytics | null = null;

if (typeof window !== 'undefined') {
  isSupported()
    .then((supported) => {
      if (supported) {
        firebaseAnalytics = getAnalytics(firebaseApp);
      }
    })
    .catch(() => {
      // Analytics unavailable in this environment
    });
}
