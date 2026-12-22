import { Account, Client, Storage, TablesDB } from "appwrite";

export const APPWRITE_ENDPOINT = process.env.NEXT_PUBLIC_APPWRITE_ENDPOINT || "https://fra.cloud.appwrite.io/v1";
export const APPWRITE_PROJECT_ID = process.env.NEXT_PUBLIC_APPWRITE_PROJECT_ID || "classshare";
export const DATABASE_ID = process.env.NEXT_PUBLIC_APPWRITE_DATABASE_ID || "classshare-db";
export const RESOURCES_TABLE_ID = "resources";
export const STORAGE_BUCKET_ID = "classshare-resources";
export const APPWRITE_CONFIGURED = Boolean(APPWRITE_ENDPOINT && APPWRITE_PROJECT_ID);

const client = new Client()
  .setEndpoint(APPWRITE_ENDPOINT)
  .setProject(APPWRITE_PROJECT_ID);

export const account = new Account(client);
export const tablesDB = new TablesDB(client);
export const storage = new Storage(client);
