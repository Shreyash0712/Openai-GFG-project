import { useEffect, useRef, useState } from "react";
import type { Point } from "./geometry";

export type Grant = { room: string; token: string };
export type State = {
  state:
    | "preview"
    | "frozen"
    | "review"
    | "aligned"
    | "reference"
    | "live"
    | "hold"
    | "paused"
    | "verify"
    | "detached"
    | "finishing";
  rev: number;
  savedRev: number;
  partial: boolean;
  epoch: number;
  paired: boolean;
  connected: boolean;
  group: string | null;
  calibration: string | null;
  baseline: string | null;
  size: Point | null;
  sample: string | null;
  reason: string;
  suggestion: Point[];
  hasInk: boolean;
};
export type Packet = {
  state: State["state"];
  type: string;
  epoch: number;
  group: string;
  baseline: string;
  calibration: string;
  rev: number;
  reason: string;
  processingMs: number;
  outline?: Point[];
};
export const api = "/api/v1/rooms";
export async function request(path: string, body?: object, token?: string, method = "POST") {
  const response = await fetch(api + path, {
    method,
    headers: {
      "Content-Type": "application/json",
      ...(token ? { Authorization: "Bearer " + token } : {}),
    },
    body: body && JSON.stringify(body),
  });
  const result = response.status === 204 ? {} : await response.json();
  if (!response.ok)
    throw new Error(result.detail || "The room is unavailable. Request a fresh link.");
  return result;
}
export function envelope(header: object, image: Blob) {
  const raw = new TextEncoder().encode(JSON.stringify(header));
  const length = new DataView(new ArrayBuffer(4));
  length.setUint32(0, raw.length);
  return new Blob([length, raw, image]);
}
export function useRoom(
  grant: Grant | null,
  onPacket: (header: Packet, image?: Blob) => void,
  onClose: () => void,
  reconnect = false,
) {
  const [state, setState] = useState<State | null>(null);
  const [error, setError] = useState("");
  const socket = useRef<WebSocket | null>(null);
  const handlers = useRef({ onPacket, onClose });
  handlers.current = { onPacket, onClose };
  const epoch = useRef(0);
  useEffect(() => {
    if (!grant) return;
    const credentials = grant;
    let cancelled = false,
      attempts = 0,
      timer = 0;
    function connect() {
      const grant = credentials;
      setError("");
      const ws = new WebSocket(
        location.origin.replace(/^http/, "ws") + api + "/" + grant.room + "/stream",
      );
      socket.current = ws;
      ws.binaryType = "arraybuffer";
      ws.onopen = () => ws.send(JSON.stringify({ type: "hello", v: 1, token: grant.token }));
      ws.onmessage = (event) => {
        if (cancelled || socket.current !== ws) return;
        if (typeof event.data === "string") {
          const msg = JSON.parse(event.data);
          if (msg.type === "state") {
            attempts = 0;
            epoch.current = msg.epoch;
            setState(msg);
            setError("");
          }
          if (msg.type === "error") setError(msg.reason);
          handlers.current.onPacket(msg);
        } else {
          const length = new DataView(event.data).getUint32(0);
          const header = JSON.parse(new TextDecoder().decode(event.data.slice(4, 4 + length)));
          if (header.type === "mask") {
            if (header.epoch !== epoch.current) return;
            setState((old) =>
              old &&
              old.group === header.group &&
              old.epoch === header.epoch &&
              header.rev > old.rev
                ? { ...old, rev: header.rev }
                : old,
            );
          }
          handlers.current.onPacket(
            header,
            new Blob([event.data.slice(4 + length)], {
              type: header.type === "preview" ? "image/jpeg" : "image/png",
            }),
          );
        }
      };
      ws.onclose = (event) => {
        if (cancelled || socket.current !== ws) return;
        if (reconnect && event.code !== 1008 && attempts < 6) {
          setError("Connection interrupted. Reconnecting to the room…");
          timer = window.setTimeout(
            connect,
            Math.min(15000, 1000 * 2 ** attempts++) + Math.random() * 250,
          );
          return;
        }
        setState(null);
        setError("Connection closed. Pair again to continue.");
        handlers.current.onClose();
      };
    }
    connect();
    return () => {
      cancelled = true;
      clearTimeout(timer);
      socket.current?.close();
      socket.current = null;
      setState(null);
    };
  }, [grant]);
  function send(message: object | Blob) {
    const ws = socket.current;
    if (!state || ws?.readyState !== WebSocket.OPEN || ws.bufferedAmount > 1048576) return false;
    ws.send(
      message instanceof Blob
        ? message
        : JSON.stringify({
            ...message,
            epoch: epoch.current,
            ...(Object.hasOwn(message, "rev") ? {} : { commandId: crypto.randomUUID() }),
          }),
    );
    setError("");
    return true;
  }
  return { state, send, error, setError };
}
export function useImage(blob: Blob | null) {
  const [url, setUrl] = useState("");
  useEffect(() => {
    if (!blob) {
      setUrl("");
      return;
    }
    const next = URL.createObjectURL(blob);
    setUrl(next);
    return () => URL.revokeObjectURL(next);
  }, [blob]);
  return url;
}
