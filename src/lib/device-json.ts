import * as SecureStore from 'expo-secure-store';

// SecureStore keys accept only letters, digits, periods, dashes and underscores.
export async function readDeviceJson<T>(key: string): Promise<T | null> {
  const count = Number(await SecureStore.getItemAsync(`${key}.count`));
  if (!Number.isInteger(count) || count < 1 || count > 2000) return null;
  const parts = await Promise.all(Array.from({ length: count }, (_, i) => SecureStore.getItemAsync(`${key}.${i}`)));
  if (parts.some(part => part === null)) return null;
  return JSON.parse(parts.join('')) as T;
}
export async function writeDeviceJson(key: string, value: unknown) {
  const oldCount = Number(await SecureStore.getItemAsync(`${key}.count`)) || 0;
  const parts = JSON.stringify(value).match(/.{1,1500}/gs) ?? [];
  for (let i = 0; i < parts.length; i++) await SecureStore.setItemAsync(`${key}.${i}`, parts[i]);
  await SecureStore.setItemAsync(`${key}.count`, String(parts.length));
  for (let i = parts.length; i < oldCount; i++) await SecureStore.deleteItemAsync(`${key}.${i}`);
}
