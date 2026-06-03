import Dexie, { type Table } from 'dexie';

export interface UserRecord {
  id?: number;
  username: string;
  gold: number;
  createdAt: number;
}

export interface SignInRecord {
  id?: number;
  date: string;
  amount: number;
}

export class AppDB extends Dexie {
  users!: Table<UserRecord, number>;
  signins!: Table<SignInRecord, number>;

  constructor() {
    super('PokerAppDB');
    this.version(1).stores({
      users: '++id, username',
      signins: '++id, date',
    });
  }
}

export const db = new AppDB();
