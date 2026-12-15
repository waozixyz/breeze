import {
  Button,
  Card,
  IconButton,
  Typography,
  TextField,
  Checkbox,
  ListItemButton,
  Alert,
  LinearProgress
} from "ziran/mui/material";
import { randomId } from "ziran";
import { owner, word } from "../navigation/launcher-state";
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
    return (
      <div onFrame={pollLists}>
        {failed.value ? (
          <Alert severity="error">{text("write_error")}</Alert>
        ) : (
          <LinearProgress aria-label={text("tab_elist")} />
        )}
      </div>
    );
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
        <Card variant="outlined" key={task.id} className="mui-stack">
          <TextField
            id="lists-edit-title"
            value={name.value}
            label={text("elist_item_name_placeholder")}
            onChange={(event) => {
              name.value = event.target.value;
            }}
          />
          <TextField
            id="lists-edit-note"
            value={note.value}

            label={text("review_note")}
            onChange={(event) => {
              note.value = event.target.value;
            }}
          />
          <div className="mui-row">
            <Typography component="span" variant="body2" className="breeze-expand">
              {text("elist_priority_label")}
            </Typography>
            <Button
              variant="outlined"
              onClick={() => {
                priority.value = alphabet[alphabet.indexOf(priority.value) + 1] ?? "";
              }}
            >
              {priority.value || "–"}
            </Button>
            <IconButton
              aria-label={text("clear_button")}
              onClick={() => {
                priority.value = "";
              }}
            >
              ×
            </IconButton>
          </div>
          <div className="mui-row">
            <IconButton
              className="mui-error"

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
            </IconButton>
            <Button
              variant="outlined"
              className="breeze-expand"
              onClick={() => {
                mode.value = "";
              }}
            >
              {text("cancel_button")}
            </Button>
            <Button
              variant="contained"
              className="breeze-expand"
              onClick={() => apply(task)}
            >
              {text("save_button")}
            </Button>
          </div>
        </Card>
      );
    }
    return (
      <div key={task.id} className="mui-row lists-task">
        <Checkbox
          id={"lists-check-" + task.id}
          aria-label={text("elist_check_task") + " " + task.title}
          checked={task.done}
          onChange={(_, done: boolean) =>
            replace(
              tasks.map((item) => (item.id === task.id ? { ...item, done } : item)),
              false
            )
          }
        />
        <ListItemButton
          component="button"
          className={task.done ? "lists-title lists-done" : "lists-title"}
          aria-label={text("elist_edit_task") + " " + task.title}
          onClick={() => edit(task)}
        >
          <Typography component="span" variant="body1">
            {task.title}
          </Typography>
          {task.note ? (
            <Typography className="mui-text-secondary" variant="caption">
              {task.note}
            </Typography>
          ) : undefined}
        </ListItemButton>
      </div>
    );
  }
  return (
    <section className="mui-stack" onFrame={pollLists}>
      <div className="mui-row lists-tabs">
        {data.map((item) => (
          <Button
            key={item.id}
            variant={item.id === active.id ? "contained" : "outlined"}
            aria-pressed={item.id === active.id}
            onClick={() => choose(item.id)}
          >
            {label(item.name)}
          </Button>
        ))}
        <IconButton
          aria-label={text("elist_new_list")}
          onClick={() => {
            name.value = "";
            mode.value = "new";
          }}
        >
          +
        </IconButton>
      </div>
      {failed.value ? <Alert severity="error">{text("write_error")}</Alert> : undefined}
      {adding || settings ? (
        <Card variant="outlined" className="mui-stack">
          <Typography component="h2" variant="h6">
            {text(adding ? "elist_new_list" : "elist_settings")}
          </Typography>
          <TextField
            id="lists-name"
            label={text("elist_list_name_placeholder")}
            placeholder={text("elist_new_list_placeholder")}
            value={name.value}
            onChange={(event) => {
              name.value = event.target.value;
            }}
            onKeyDown={(event) => {
              if (event.key === "Enter") {
                rename();
                return true;
              }
              return false;
            }}
          />
          <div className="mui-row breeze-links">
            <Button
              onClick={() => {
                mode.value = "";
              }}
            >
              {text("cancel_button")}
            </Button>
            <Button variant="contained" onClick={rename}>
              {text(adding ? "elist_create_list" : "save_button")}
            </Button>
          </div>
          {settings ? (
            <Button
              color="error"

              onClick={() => {
                mode.value = "delete";
              }}
            >
              {text("elist_delete_list")}
            </Button>
          ) : undefined}
        </Card>
      ) : mode.value === "delete" ? (
        <Card variant="outlined" className="mui-stack">
          <Typography component="h2" variant="h6">
            {text("elist_delete_question")}
          </Typography>
          <Typography>{label(active.name)}</Typography>
          <div className="mui-row breeze-links">
            <Button
              onClick={() => {
                mode.value = "";
              }}
            >
              {text("cancel_button")}
            </Button>
            <Button
              color="error"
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
            </Button>
          </div>
        </Card>
      ) : (
        <div className="mui-stack">
          <div className="mui-row">
            <Typography component="h2" variant="h6" className="breeze-expand">
              {label(active.name)}
            </Typography>
            <Typography className="mui-text-secondary" variant="caption">
              {completed.length + " / " + tasks.length}
            </Typography>
            <IconButton
              aria-label={text("elist_settings")}
              onClick={() => {
                name.value = label(active.name);
                mode.value = "settings";
              }}
            >
              •••
            </IconButton>
          </div>
          <div className="mui-row lists-add">
            <TextField
              id="lists-add"
              value={draft.value}
              label={text("elist_add_item_placeholder")}

              onChange={(event) => {
                draft.value = event.target.value;
              }}
              onKeyDown={(event) => {
                if (event.key === "Enter") {
                  add();
                  return true;
                }
                return false;
              }}
            />
            <Button variant="contained" onClick={add}>
              {text("elist_add_item")}
            </Button>
          </div>
          {pending.map(row)}
          {completed.length ? (
            <Button
              variant="outlined"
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
            </Button>
          ) : undefined}
          {expanded.value ? completed.map(row) : undefined}
        </div>
      )}
      {undo.value ? (
        <Button
          variant="outlined"
          onClick={() => {
            const before = undo.value;
            if (before) {
              save(before, false);
            }
          }}
        >
          {text("elist_undo")}
        </Button>
      ) : undefined}
      <Typography className="mui-text-secondary" variant="caption">
        {text("local_lists")}
      </Typography>
    </section>
  );
}
