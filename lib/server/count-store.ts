import "server-only";
import { mkdir, readFile, rename, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { BlobError, BlobPreconditionFailedError, get, put } from "@vercel/blob";

/** Keeps one small text, such as a counter. */
export type CountStore = {
  read(): Promise<{ text: string; version?: string } | null>;
  /** Returns false when another server changed the text since that version was read. */
  write(text: string, version?: string): Promise<boolean>;
};

export function fileStore(file: string): CountStore {
  return {
    async read() {
      try {
        return { text: await readFile(file, "utf8") };
      } catch (error) {
        if ((error as NodeJS.ErrnoException).code === "ENOENT") return null;
        throw error;
      }
    },
    async write(text) {
      await mkdir(dirname(file), { recursive: true });
      // Written beside the real file first, so a crash can't leave half a file.
      await writeFile(`${file}.new`, text);
      await rename(`${file}.new`, file);
      return true;
    },
  };
}

/** Searches wait for the count. Without this, Blob tries again for minutes when it has problems. */
const LONGEST_WAIT_MS = 3000;

/** Vercel's servers can't keep files, and several may run at once. Its Blob storage is shared by all of them. */
export function blobStore(name: string): CountStore {
  return {
    async read() {
      // Skips the cache, because an old count would allow too many searches.
      const found = await get(name, {
        access: "private",
        useCache: false,
        abortSignal: AbortSignal.timeout(LONGEST_WAIT_MS),
      });
      if (!found || found.statusCode !== 200) return null;
      return { text: await new Response(found.stream).text(), version: found.blob.etag };
    },
    async write(text, version) {
      try {
        await put(name, text, {
          access: "private",
          contentType: "application/json",
          abortSignal: AbortSignal.timeout(LONGEST_WAIT_MS),
          ...(version ? { allowOverwrite: true, ifMatch: version } : { allowOverwrite: false }),
        });
        return true;
      } catch (error) {
        if (error instanceof BlobPreconditionFailedError) return false;
        // Another server created it first.
        if (!version && error instanceof BlobError && error.message.includes("already exists")) return false;
        throw error;
      }
    },
  };
}

/** Blob storage when the app is online, and a file in .data on a development computer. */
export const countStore = (name: string): CountStore =>
  process.env.BLOB_STORE_ID || process.env.BLOB_READ_WRITE_TOKEN ? blobStore(name) : fileStore(join(process.cwd(), ".data", name));
