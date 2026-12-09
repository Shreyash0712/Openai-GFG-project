import { useEffect, useRef, useState } from "react";
import { newBook, type Book } from "./notebook";

const last = "paperpilot.last";
// The last-opened preference is optional. Its quota is separate from IndexedDB.
function remember(id: string) {
  try {
    localStorage.setItem(last, id);
  } catch {
    // The notebook remains available from the local notebook picker.
  }
}
let database: Promise<IDBDatabase> | undefined;
function open() {
  return (database ??= new Promise<IDBDatabase>((resolve, reject) => {
    const request = indexedDB.open("paperpilot", 1);
    request.onupgradeneeded = () => {
      request.result.createObjectStore("books", { keyPath: "id" });
      request.result.createObjectStore("titles");
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  }).catch((error) => {
    database = undefined;
    throw error;
  }));
}
function read<T>(request: IDBRequest<T>) {
  return new Promise<T>((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}
export async function loadBook(id: string): Promise<Book | undefined> {
  return read((await open()).transaction("books").objectStore("books").get(id));
}
async function listBooks(): Promise<{ id: string; title: string }[]> {
  return read((await open()).transaction("titles").objectStore("titles").getAll());
}
// One atomic record keeps mask references, history and binding at the same revision.
// Structured cloning preserves shared immutable Blob references within the record.
async function write(book: Book, expected: number, remove = false) {
  const db = await open();
  return new Promise<void>((resolve, reject) => {
    const tx = db.transaction(["books", "titles"], "readwrite", { durability: "strict" });
    const books = tx.objectStore("books"),
      titles = tx.objectStore("titles");
    const check = titles.get(book.id);
    let failure: unknown;
    tx.oncomplete = () => resolve();
    tx.onabort = () => reject(failure || tx.error || Error("Storage unavailable."));
    check.onsuccess = () => {
      if ((check.result?.version ?? 0) !== expected) {
        failure = Error(
          "This notebook changed in another tab. Download a PNG if needed, then reload.",
        );
        tx.abort();
        return;
      }
      try {
        if (remove) {
          books.delete(book.id);
          titles.delete(book.id);
        } else {
          books.put(book);
          titles.put({ id: book.id, title: book.title, version: book.version }, book.id);
        }
      } catch (error) {
        failure = error;
        tx.abort();
      }
    };
  });
}

export function useNotebook() {
  const [book, show] = useState(newBook);
  const current = useRef(book),
    writing = useRef(false),
    durable = useRef(0);
  const [saved, setSaved] = useState<Book | null>(null);
  const [ready, setReady] = useState(false);
  const [failure, setFailure] = useState("");
  const [titles, setTitles] = useState<{ id: string; title: string }[]>([]);
  const dirty = saved !== book;
  async function flush() {
    if (writing.current) return;
    writing.current = true;
    setFailure("");
    try {
      while (durable.current !== current.current.version) {
        const target = current.current;
        await write(target, durable.current);
        durable.current = target.version;
        remember(target.id);
        setSaved(target);
        setTitles((old) => [
          ...old.filter((t) => t.id !== target.id),
          { id: target.id, title: target.title },
        ]);
      }
    } catch (e) {
      setFailure("Unsaved changes. " + String(e));
    } finally {
      writing.current = false;
    }
  }
  function update(fn: (old: Book) => Book) {
    const before = current.current,
      next = fn(before);
    if (before === next) return;
    current.current = { ...next, version: before.version + 1 };
    show(current.current);
    if (!failure) void flush();
  }
  function select(next: Book) {
    if (writing.current || (ready && durable.current !== current.current.version))
      throw Error("Wait for the notebook to save.");
    durable.current = next.version;
    current.current = next;
    show(next);
    setSaved(next);
    if (next.version) remember(next.id);
    else update((b) => ({ ...b }));
  }
  async function remove() {
    const target = current.current;
    if (target.active || writing.current || durable.current !== target.version)
      throw Error("Finish and save first.");
    await write(target, target.version, true);
    const remaining = await listBooks();
    setTitles(remaining);
    select((remaining.length && (await loadBook(remaining[0].id))) || newBook());
  }
  useEffect(() => {
    void (async () => {
      try {
        const all = await listBooks();
        setTitles(all);
        const id = sessionStorage.getItem("paperpilot.boundBook") || localStorage.getItem(last);
        select(
          (id && (await loadBook(id))) || (all.length && (await loadBook(all[0].id))) || newBook(),
        );
      } catch (e) {
        setFailure(
          "Cannot open local storage. Reload after checking browser settings. " + String(e),
        );
      } finally {
        setReady(true);
      }
    })();
  }, []);
  const abandoning = useRef(false);
  useEffect(() => {
    if (!dirty) return;
    const warn = (event: BeforeUnloadEvent) => {
      if (abandoning.current) return;
      event.preventDefault();
      event.returnValue = true;
    };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);
  return {
    book,
    current,
    saved,
    dirty,
    ready,
    failure,
    titles,
    update,
    select,
    remove,
    retry: flush,
    abandon: () => {
      abandoning.current = true;
    },
  };
}
