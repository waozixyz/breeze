import { parseJson } from "ziran";
import { isObject } from "ziran/json/json";
import { encodeUtf8 } from "ziran/text/utf8";
import { today } from "ziran/time/time";
import { lumiTurn } from "waozi/entity/profile";
import type { Transcription } from "waozi/lumi/chat";

const sources = [
  ["read_habits", "Saved habits, schedules and goals"],
  ["read_habit_days", "Habit check-ins and counts by local date"],
  ["read_habit_entries", "Individual habit sessions and check-in answers"],
  ["read_routines", "Saved routines, schedules and ordered steps"],
  ["read_practice", "Practice sessions, durations, rounds and moods"],
  ["read_lists", "Task list names and IDs"],
  ["read_list", "All tasks including completed tasks and notes. Specify list_id from read_lists"],
  ["read_diary", "Saved diary dates. Specify date as YYYYMMDD to read the entry"]
];
const tools: unknown[] = sources.map(([name, description]) => ({
  type: "function",
  function: {
    name, description: description + ". Use next_offset to continue.",
    parameters: {
      type: "object",
      properties: {
        offset: { type: "integer", minimum: 0 },
        ...(name === "read_list" ? { list_id: { type: "string" } } : {}),
        ...(name === "read_diary" ? { date: { type: "integer" } } : {})
      },
      required: name === "read_list" ? ["list_id"] : []
    }
  }
}));
tools.push({ type: "function", function: {
  name: "report_feedback", description: "Show an editable bug report for approval. Only the user can send it.",
  parameters: { type: "object", properties: { message: { type: "string" } }, required: ["message"] }
} });

type Reader = (name: string, date: number, list: string) => unknown[] | undefined;
let read: Reader | undefined;
export function connectLumi(reader: Reader) {
  read = reader;
}

export function readLumiTool(name: string, args: Record<string, unknown>): string {
  const offset = args.offset ?? 0;
  const date = args.date ?? 0;
  const list = args.list_id ?? "";
  if (!sources.some((source) => source[0] === name) || typeof offset !== "number" ||
      offset < 0 || Math.floor(offset) !== offset || typeof date !== "number" ||
      Math.floor(date) !== date || typeof list !== "string" || (name === "read_list" && !list)) {
    return '{"error":"invalid request"}';
  }
  const rows = read?.(name, date, list);
  if (!rows) return '{"error":"unavailable"}';
  const items: unknown[] = [];
  let size = 0;
  for (let i = offset; i < rows.length && items.length < 50; i++) {
    size += encodeUtf8(JSON.stringify(rows[i])).length + 1;
    if (size > 24000) break;
    items.push(rows[i]);
  }
  if (!items.length && offset < rows.length) return '{"error":"record too large"}';
  const next = offset + items.length;
  return JSON.stringify({ items, next_offset: next < rows.length ? next : undefined });
}

// Tool transcripts live only for this question, outside saved chat history.
export function askWithData(history: { role: string; content: string }[],
  current: () => boolean, preview: (message: string) => string): Transcription {
  const messages: unknown[] = [...history];
  const context = { app: "inbe", today: today(), local_dates: "YYYYMMDD" };
  let turn = lumiTurn(messages, tools, context);
  let stopped = false;
  function cancel() {
    stopped = true;
    turn.cancel();
  }
  function poll(): ReturnType<Transcription["poll"]> {
    if (stopped || !current()) {
      cancel();
      return { state: "failed" };
    }
    const response = turn.poll();
    if (response.state !== "done") return response;
    const message = parseJson(response.text).value;
    if (!isObject(message) || message.role !== "assistant") return { state: "failed" };
    const calls = message.tool_calls;
    if (!calls || (Array.isArray(calls) && calls.length === 0)) {
      return typeof message.content === "string" && message.content.trim()
        ? { state: "done", text: message.content } : { state: "failed" };
    }
    if (!Array.isArray(calls) || calls.length > 4 || messages.length + calls.length >= 20)
      return { state: "failed" };
    messages.push(message);
    for (const call of calls) {
      if (!isObject(call) || call.type !== "function" || typeof call.id !== "string" || !call.id ||
          !isObject(call.function) || typeof call.function.name !== "string" ||
          typeof call.function.arguments !== "string" || !current()) return { state: "failed" };
      const args = parseJson(call.function.arguments).value;
      if (!isObject(args)) return { state: "failed" };
      const name = call.function.name;
      if (name === "report_feedback") {
        if (calls.length !== 1 || typeof args.message !== "string" || !args.message.trim())
          return { state: "failed" };
        return { state: "done", text: preview(args.message) };
      }
      messages.push({ role: "tool", tool_call_id: call.id, content: readLumiTool(name, args) });
    }
    if (!current() || encodeUtf8(JSON.stringify(messages)).length > 248000) return { state: "failed" };
    turn = lumiTurn(messages, tools, context);
    return { state: "pending" };
  }
  return { poll, cancel };
}
