const TOKEN_KEY = 'frostfall_auth_token';
const ACCOUNT_NAME_KEY = 'frostfall_auth_name';
const MATCHMAKING_KEY = 'frostfall_matchmaking_active';

let storedToken: string | null = null;
let accountName: string | null = null;

try {
  localStorage.removeItem(TOKEN_KEY);
  localStorage.removeItem(ACCOUNT_NAME_KEY);
} catch {
  // Ignore unavailable browser storage; auth data is kept in memory only.
}

export const tokenStorage = {
  get(): string | null {
    return storedToken;
  },
  set(token: string): void {
    storedToken = token;
  },
  clear(): void {
    storedToken = null;
  },
};

export const accountNameStorage = {
  get(): string | null {
    return accountName;
  },
  set(name: string): void {
    accountName = name;
  },
  clear(): void {
    accountName = null;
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