import { db, type UserRecord, type SignInRecord } from './db';

export async function registerUser(username: string): Promise<number> {
  const gold = 2000;
  return db.users.add({ username, gold, createdAt: Date.now() });
}

export async function getUser(): Promise<UserRecord | undefined> {
  return db.users.toCollection().first();
}

export async function getGold(): Promise<number> {
  const user = await getUser();
  return user?.gold ?? 0;
}

export async function updateGold(delta: number): Promise<void> {
  const user = await getUser();
  if (user && user.id) {
    await db.users.update(user.id, { gold: user.gold + delta });
  }
}

export async function getTodaySignIn(): Promise<SignInRecord | undefined> {
  const today = new Date().toISOString().slice(0, 10);
  return db.signins.where('date').equals(today).first();
}

export async function dailySignIn(): Promise<number> {
  const existing = await getTodaySignIn();
  if (existing) throw new Error('今天已签到');
  const amount = 200 + Math.floor(Math.random() * 301);
  await db.signins.add({ date: new Date().toISOString().slice(0, 10), amount });
  await updateGold(amount);
  return amount;
}
