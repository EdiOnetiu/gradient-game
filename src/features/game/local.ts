// Reading and writing the browser’s storage, which may be blocked or full.
export function text(key: string) {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

export function read(key: string) {
  try {
    return JSON.parse(text(key) ?? 'null');
  } catch {
    return null;
  }
}

export function write(key: string, value: unknown) {
  try {
    if (value === null) localStorage.removeItem(key);
    else localStorage.setItem(key, JSON.stringify(value));
    return true;
  } catch {
    return false;
  }
}

// Blocked storage holds no keys.
export function keysWith(prefix: string) {
  try {
    return Object.keys(localStorage).filter((key) => key.startsWith(prefix));
  } catch {
    return [];
  }
}
