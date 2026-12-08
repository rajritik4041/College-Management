import * as Keychain from 'react-native-keychain';

const TOKEN_SERVICE = 'com.mcaet.academicportal.tokens';
const USER_SERVICE = 'com.mcaet.academicportal.user';

export interface StoredTokens {
  accessToken: string;
  refreshToken: string;
}

export const secureStorage = {
  async saveTokens(tokens: StoredTokens): Promise<void> {
    await Keychain.setGenericPassword('mcaet_tokens', JSON.stringify(tokens), {
      service: TOKEN_SERVICE,
      accessible: Keychain.ACCESSIBLE.WHEN_UNLOCKED_THIS_DEVICE_ONLY,
    });
  },

  async getTokens(): Promise<StoredTokens | null> {
    try {
      const creds = await Keychain.getGenericPassword({ service: TOKEN_SERVICE });
      if (!creds) {
        return null;
      }
      return JSON.parse(creds.password) as StoredTokens;
    } catch {
      return null;
    }
  },

  async saveUser(userJson: string): Promise<void> {
    await Keychain.setGenericPassword('mcaet_user', userJson, {
      service: USER_SERVICE,
      accessible: Keychain.ACCESSIBLE.WHEN_UNLOCKED_THIS_DEVICE_ONLY,
    });
  },

  async getUser(): Promise<string | null> {
    try {
      const creds = await Keychain.getGenericPassword({ service: USER_SERVICE });
      return creds ? creds.password : null;
    } catch {
      return null;
    }
  },

  async clearAll(): Promise<void> {
    await Promise.all([
      Keychain.resetGenericPassword({ service: TOKEN_SERVICE }),
      Keychain.resetGenericPassword({ service: USER_SERVICE }),
    ]);
  },
};
