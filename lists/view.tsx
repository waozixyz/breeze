import { randomId } from "ziran";
import { owner, word } from "../launcher-state";
import {
  choose,
  draft,
  expanded,
  failed,
  lists,
  mode,
  name,
  note,
  pollLists,
  priority,
  save,
  scope,
  selected,
  undo
} from "./store";
import type { Task } from "./model";
import "./view.css";

const alphabet = "ABCDEFGHIJKLMNOPQRSTUVWXYZ";

function taskPriority(title: string) {
  return title.length > 4 &&
    title[0] === "(" &&
    title.slice(2, 4) === ") " &&
    alphabet.includes(title[1])
    ? title[1]
    : "";
}

export function Lists(props: { locale: number }) {
  const text = (key: string) => word(props.locale, key);
  const label = (value: string) => value || text("elist_default_list");
  const data = lists.value;
  const active = data.find((item) => item.id === selected.value) ?? data[0];
  if (!owner.value || owner.value !== scope.value || !active) {
    return <div onFrame={pollLists}>{failed.value ? text("write_error") : "…"}</div>;
  }
  const tasks = active.tasks;
  const completed = tasks.filter((item) => item.done);
  const pending = tasks.filter((item) => !item.done);
  const adding = mode.value === "new";
  const settings = mode.value === "settings";
  function replace(next: Task[], deleting: boolean) {
    return save(
      data.map((item) => (item.id === active.id ? { ...item, tasks: next } : item)),
      deleting
    );
  }
  function add() {
    const title = draft.value.trim();
    if (
      title &&
      replace([...tasks, { id: randomId(), title, note: "", done: false }], false)
    ) {
      draft.value = "";
    }
  }
  function rename() {
    const value = name.value.trim();
    if (!value) {
      return;
    }
    const id = adding ? randomId() : active.id;
    const next = adding
      ? [...data, { id, name: value, tasks: [] }]
      : data.map((item) => (item.id === id ? { ...item, name: value } : item));
    if (save(next, false)) {
      choose(id);
    }
  }
  function edit(task: Task) {
    const prefix = taskPriority(task.title);
    name.value = prefix ? task.title.slice(4) : task.title;
    note.value = task.note;
    priority.value = prefix;
    mode.value = "edit-" + task.id;
  }
  function apply(task: Task) {
    if (!name.value.trim()) {
      return;
    }
    const title =
      (priority.value ? "(" + priority.value + ") " : "") + name.value.trim();
    if (
      replace(
        tasks.map((item) =>
          item.id === task.id ? { ...task, title, note: note.value.trim() } : item
        ),
        false
      )
    ) {
      mode.value = "";
    }
  }
  function row(task: Task) {
    if (mode.value === "edit-" + task.id) {
      return (
        <div key={task.id} className="hub-panel">
          <input
            className="hub-input"
            value={name.value}
            aria-label={text("elist_item_name_placeholder")}
            onInput={(value) => {
              name.value = value;
            }}
          />
          <input
            className="hub-input"
            value={note.value}
            placeholder={text("review_note")}
            aria-label={text("review_note")}
            onInput={(value) => {
              note.value = value;
            }}
          />
          <div className="breeze-row">
            <span className="hub-expand">{text("elist_priority_label")}</span>
            <button
              className="hub-button"
              onClick={() => {
                priority.value = alphabet[alphabet.indexOf(priority.value) + 1] ?? "";
              }}
            >
              {priority.value || "–"}
            </button>
            <button
              className="hub-icon"
              aria-label={text("clear_button")}
              onClick={() => {
                priority.value = "";
              }}
            >
              ×
            </button>
          </div>
          <div className="breeze-row">
            <button
              className="hub-icon"
              aria-label={text("delete_button")}
              onClick={() => {
                if (
                  replace(
                    tasks.filter((item) => item.id !== task.id),
                    true
                  )
                ) {
                  mode.value = "";
                }
              }}
            >
              −
            </button>
            <button
              className="hub-button hub-expand"
              onClick={() => {
                mode.value = "";
              }}
            >
              {text("cancel_button")}
            </button>
            <button
              className="hub-button hub-primary hub-expand"
              onClick={() => apply(task)}
            >
              {text("save_button")}
            </button>
          </div>
        </div>
      );
    }
    return (
      <div key={task.id} className="breeze-row lists-task">
        <button
          className="hub-icon"
          aria-label={text("elist_check_task") + " " + task.title}
          aria-pressed={task.done}
          onClick={() =>
            replace(
              tasks.map((item) =>
                item.id === task.id ? { ...item, done: !item.done } : item
              ),
              false
            )
          }
        >
          <svg viewBox="0 0 24 24" width={24} height={24}>
            <path
              d="M21 12A9 9 0 1 1 3 12A9 9 0 1 1 21 12Z"
              stroke="currentColor"
              stroke-width={1.6}
              fill={task.done ? "currentColor" : "none"}
            />
            {task.done ? (
              <path d="M8 12L11 15L16 9" stroke="#fff" fill="none" stroke-width={2} />
            ) : undefined}
          </svg>
        </button>
        <button
          className={task.done ? "lists-title lists-done" : "lists-title"}
          aria-label={text("elist_edit_task") + " " + task.title}
          onClick={() => edit(task)}
        >
          <span>{task.title}</span>
          {task.note ? <span className="hub-muted">{task.note}</span> : undefined}
        </button>
      </div>
    );
  }
  return (
    <section className="breeze-column" onFrame={pollLists}>
      <div className="breeze-row lists-tabs">
        {data.map((item) => (
          <button
            key={item.id}
            className={item.id === active.id ? "hub-button hub-primary" : "hub-button"}
            onClick={() => choose(item.id)}
          >
            {label(item.name)}
          </button>
        ))}
        <button
          className="hub-icon"
          aria-label={text("elist_new_list")}
          onClick={() => {
            name.value = "";
            mode.value = "new";
          }}
        >
          +
        </button>
      </div>
      {failed.value ? <p role="alert">{text("write_error")}</p> : undefined}
      {adding || settings ? (
        <div className="hub-panel">
          <h2>{text(adding ? "elist_new_list" : "elist_settings")}</h2>
          <input
            className="hub-input"
            aria-label={text("elist_list_name_placeholder")}
            placeholder={text("elist_new_list_placeholder")}
            value={name.value}
            onInput={(value) => {
              name.value = value;
            }}
            onKeyDown={(event) => {
              if (event.key === "Enter") {
                rename();
                return true;
              }
              return false;
            }}
          />
          <div className="breeze-row breeze-links">
            <button
              onClick={() => {
                mode.value = "";
              }}
            >
              {text("cancel_button")}
            </button>
            <button className="hub-primary" onClick={rename}>
              {text(adding ? "elist_create_list" : "save_button")}
            </button>
          </div>
          {settings ? (
            <button
              className="hub-button"
              onClick={() => {
                mode.value = "delete";
              }}
            >
              {text("elist_delete_list")}
            </button>
          ) : undefined}
        </div>
      ) : mode.value === "delete" ? (
        <div className="hub-panel">
          <h2>{text("elist_delete_question")}</h2>
          <span>{label(active.name)}</span>
          <div className="breeze-row breeze-links">
            <button
              onClick={() => {
                mode.value = "";
              }}
            >
              {text("cancel_button")}
            </button>
            <button
              onClick={() => {
                const keep = data.filter((item) => item.id !== active.id);
                if (
                  save(
                    keep.length ? keep : [{ id: "inbox", name: "", tasks: [] }],
                    true
                  )
                ) {
                  choose("");
                }
              }}
            >
              {text("delete_button")}
            </button>
          </div>
        </div>
      ) : (
        <div className="breeze-column">
          <div className="breeze-row">
            <h2 className="hub-expand">{label(active.name)}</h2>
            <span className="hub-muted">{completed.length + " / " + tasks.length}</span>
            <button
              className="hub-icon"
              aria-label={text("elist_settings")}
              onClick={() => {
                name.value = label(active.name);
                mode.value = "settings";
              }}
            >
              •••
            </button>
          </div>
          <div className="breeze-row">
            <input
              id="lists-add"
              className="hub-input hub-expand"
              value={draft.value}
              aria-label={text("elist_add_item_placeholder")}
              placeholder={text("elist_add_item_placeholder")}
              onInput={(value) => {
                draft.value = value;
              }}
              onKeyDown={(event) => {
                if (event.key === "Enter") {
                  add();
                  return true;
                }
                return false;
              }}
            />
            <button className="hub-button hub-primary" onClick={add}>
              {text("elist_add_item")}
            </button>
          </div>
          {pending.map(row)}
          {completed.length ? (
            <button
              className="hub-button"
              aria-expanded={expanded.value}
              onClick={() => {
                expanded.value = !expanded.value;
              }}
            >
              {(expanded.value ? "⌄ " : "› ") +
                text("review_completed") +
                " (" +
                completed.length +
                ")"}
            </button>
          ) : undefined}
          {expanded.value ? completed.map(row) : undefined}
        </div>
      )}
      {undo.value ? (
        <button
          className="hub-button"
          onClick={() => {
            const before = undo.value;
            if (before) {
              save(before, false);
            }
          }}
        >
          {text("elist_undo")}
        </button>
      ) : undefined}
      <span className="hub-muted">{text("local_lists")}</span>
    </section>
  );
}
