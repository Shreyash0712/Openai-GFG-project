import { useEffect, useRef, useState } from "react";
import type { Point } from "./geometry";

export type Grant = { room: string; token: string };
export type State = {
  state: "preview" | "frozen" | "review" | "aligned" | "reference" | "live" | "hold" | "paused" | "verify";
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
) {
  const [state, setState] = useState<State | null>(null);
  const [error, setError] = useState("");
  const socket = useRef<WebSocket | null>(null);
  const handlers = useRef({ onPacket, onClose });
  handlers.current = { onPacket, onClose };
  useEffect(() => {
    if (!grant) return;
    setError("");
    const ws = new WebSocket(
      location.origin.replace(/^http/, "ws") + api + "/" + grant.room + "/stream",
    );
    socket.current = ws;
    ws.binaryType = "arraybuffer";
    ws.onopen = () => ws.send(JSON.stringify({ type: "hello", v: 1, token: grant.token }));
    ws.onmessage = (event) => {
      if (typeof event.data === "string") {
        const msg = JSON.parse(event.data);
        if (msg.type === "state") {
          setState(msg);
          setError("");
        }
        if (msg.type === "error") setError(msg.reason);
        handlers.current.onPacket(msg);
      } else {
        const length = new DataView(event.data).getUint32(0);
        const header = JSON.parse(new TextDecoder().decode(event.data.slice(4, 4 + length)));
        handlers.current.onPacket(
          header,
          new Blob([event.data.slice(4 + length)], {
            type: header.type === "preview" ? "image/jpeg" : "image/png",
          }),
        );
      }
    };
    ws.onclose = () => {
      if (socket.current !== ws) return;
      setState(null);
      setError("Connection closed. Pair again to continue.");
      handlers.current.onClose();
    };
    return () => {
      socket.current = null;
      ws.close();
      setState(null);
    };
  }, [grant]);
  function send(message: object | Blob) {
    const ws = socket.current;
    if (!state || ws?.readyState !== WebSocket.OPEN || ws.bufferedAmount > 1048576) return false;
    ws.send(message instanceof Blob ? message : JSON.stringify({ ...message, epoch: state.epoch }));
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
