const TOKEN_KEY = 'frostfall_auth_token';
const ACCOUNT_NAME_KEY = 'frostfall_auth_name';
const MATCHMAKING_KEY = 'frostfall_matchmaking_active';

export const tokenStorage = {
  get(): string | null {
    try {
      return localStorage.getItem(TOKEN_KEY);
    } catch {
      return null;
    }
  },
  set(token: string): void {
    try {
      localStorage.setItem(TOKEN_KEY, token);
    } catch {
      // Bỏ qua nếu trình duyệt chặn storage
    }
  },
  clear(): void {
    try {
      localStorage.removeItem(TOKEN_KEY);
    } catch {
      // Bỏ qua
    }
  },
};

export const accountNameStorage = {
  get(): string | null {
    try {
      return localStorage.getItem(ACCOUNT_NAME_KEY);
    } catch {
      return null;
    }
  },
  set(name: string): void {
    try {
      localStorage.setItem(ACCOUNT_NAME_KEY, name);
    } catch {
      // Bỏ qua nếu trình duyệt chặn storage
    }
  },
  clear(): void {
    try {
      localStorage.removeItem(ACCOUNT_NAME_KEY);
    } catch {
      // Bỏ qua
    }
  },
};

export const matchmakingStorage = {
  get(): boolean {
    try {
      return sessionStorage.getItem(MATCHMAKING_KEY) === 'true';
    } catch {
      return false;
    }
  },
  set(active: boolean): void {
    try {
      if (active) sessionStorage.setItem(MATCHMAKING_KEY, 'true');
      else sessionStorage.removeItem(MATCHMAKING_KEY);
    } catch {
      // Bỏ qua nếu trình duyệt chặn storage
    }
  },
};