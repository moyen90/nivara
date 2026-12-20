'use client';

import { getApps, initializeApp } from 'firebase/app';
import { getAuth } from 'firebase/auth';
import { firebaseWebEnvSchema } from '@nivara/validation';

export function getFirebaseAuth() {
  const config = firebaseWebEnvSchema.parse({
    NEXT_PUBLIC_FIREBASE_API_KEY: process.env.NEXT_PUBLIC_FIREBASE_API_KEY,
    NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN:
      process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN,
    NEXT_PUBLIC_FIREBASE_PROJECT_ID:
      process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID,
    NEXT_PUBLIC_FIREBASE_APP_ID: process.env.NEXT_PUBLIC_FIREBASE_APP_ID,
    NEXT_PUBLIC_API_BASE_URL: process.env.NEXT_PUBLIC_API_BASE_URL,
  });

  const existingApp = getApps().find((app) => app.name === 'nivara-web');
  const app =
    existingApp ??
    initializeApp(
      {
        apiKey: config.NEXT_PUBLIC_FIREBASE_API_KEY,
        authDomain: config.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN,
        projectId: config.NEXT_PUBLIC_FIREBASE_PROJECT_ID,
        appId: config.NEXT_PUBLIC_FIREBASE_APP_ID,
      },
      'nivara-web',
    );

  return {
    auth: getAuth(app),
    apiBaseUrl: config.NEXT_PUBLIC_API_BASE_URL,
  };
}
