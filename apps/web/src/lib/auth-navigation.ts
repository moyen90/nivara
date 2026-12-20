function safeReturnPath(path: string | null): string | null {
  if (
    !path ||
    !path.startsWith('/') ||
    path.startsWith('//') ||
    path.includes('\\')
  ) {
    return null;
  }
  const destination = new URL(path, window.location.origin);
  if (
    destination.origin !== window.location.origin ||
    destination.pathname.replace(/\/+$/, '') === '/sign-in'
  ) {
    return null;
  }
  return `${destination.pathname}${destination.search}${destination.hash}`;
}

export function getSignedInDestination(): string {
  const nextPath = safeReturnPath(
    new URLSearchParams(window.location.search).get('next'),
  );
  if (nextPath) return nextPath;

  if (document.referrer) {
    try {
      const referrer = new URL(document.referrer);
      if (referrer.origin === window.location.origin) {
        const referrerPath = safeReturnPath(
          `${referrer.pathname}${referrer.search}${referrer.hash}`,
        );
        if (referrerPath) return referrerPath;
      }
    } catch {
      return '/';
    }
  }
  return '/';
}
