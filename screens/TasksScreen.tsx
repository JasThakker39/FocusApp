import { useState, useMemo, useRef } from "react";
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  Pressable,
  FlatList,
  StyleSheet,
  KeyboardAvoidingView,
  Platform,
} from "react-native";
import DateTimePicker from "@react-native-community/datetimepicker";
import { Tag } from "../types/tag";
import { Task } from "../types/task";
import BottomSheet from "../components/BottomSheet";

type Props = {
  tags: Tag[];
  tasks: Task[];
  setTasks: (tasks: Task[]) => void;
  nextId: React.MutableRefObject<number>;
  onScheduleTask: (task: Task, date: Date, start: Date, end: Date) => void;
};

// Convert "HH:MM" string to a Date object for use in DateTimePicker
function timeStrToDate(timeStr: string): Date {
  const [h, m] = timeStr.split(":").map(Number);
  const d = new Date();
  d.setHours(h, m, 0, 0);
  return d;
}

// Format a Date as "HH:MM"
function dateToTimeStr(date: Date): string {
  return `${String(date.getHours()).padStart(2, "0")}:${String(date.getMinutes()).padStart(2, "0")}`;
}

// Format a date key as "2025-04-18"
function dateKey(date: Date): string {
  return date.toLocaleDateString("en-CA");
}

// Format a time string like "09:00" to "9:00 AM"
function fmtTime(timeStr: string): string {
  const [h, m] = timeStr.split(":").map(Number);
  const suffix = h >= 12 ? "PM" : "AM";
  const display = h > 12 ? h - 12 : h === 0 ? 12 : h;
  return `${display}:${String(m).padStart(2, "0")} ${suffix}`;
}

export default function TasksScreen({
  tags,
  tasks,
  setTasks,
  nextId,
  onScheduleTask,
}: Props) {
  const [inputText, setInputText] = useState("");
  const [selectedTag, setSelectedTag] = useState<Tag | null>(tags[0] ?? null);

  // Options sheet (long press)
  const [optionsTask, setOptionsTask] = useState<Task | null>(null);
  const [showOptions, setShowOptions] = useState(false);

  // Schedule sheet
  const [scheduleTask, setScheduleTask] = useState<Task | null>(null);
  const [showSchedule, setShowSchedule] = useState(false);
  const [schedDate, setSchedDate] = useState(new Date());
  const [schedStart, setSchedStart] = useState(() => {
    const d = new Date();
    d.setHours(9, 0, 0, 0);
    return d;
  });
  const [schedEnd, setSchedEnd] = useState(() => {
    const d = new Date();
    d.setHours(10, 0, 0, 0);
    return d;
  });

  const doneCount = useMemo(() => tasks.filter((t) => t.done).length, [tasks]);

  const progressPct = useMemo(
    () =>
      tasks.length === 0 ? 0 : Math.round((doneCount / tasks.length) * 100),
    [doneCount, tasks.length],
  );

  function addTask() {
    if (inputText.trim() === "") return;
    if (!selectedTag) return;
    const newTask: Task = {
      id: nextId.current++,
      label: inputText.trim(),
      tagId: selectedTag.id,
      done: false,
    };
    setTasks([...tasks, newTask]);
    setInputText("");
  }

  function toggleTask(id: number) {
    setTasks(tasks.map((t) => (t.id === id ? { ...t, done: !t.done } : t)));
  }

  function deleteTask(id: number) {
    setTasks(tasks.filter((t) => t.id !== id));
    setShowOptions(false);
  }

  function openOptions(task: Task) {
    setOptionsTask(task);
    setShowOptions(true);
  }

  function openScheduleSheet(task: Task) {
    setScheduleTask(task);
    setShowOptions(false);

    // If already scheduled, pre-fill with existing values
    if (task.scheduledDate && task.scheduledStart && task.scheduledEnd) {
      const [y, mo, d] = task.scheduledDate.split("-").map(Number);
      const existingDate = new Date(y, mo - 1, d);
      setSchedDate(existingDate);
      setSchedStart(timeStrToDate(task.scheduledStart));
      setSchedEnd(timeStrToDate(task.scheduledEnd));
    } else {
      // Default to today 9–10am
      setSchedDate(new Date());
      const s = new Date();
      s.setHours(9, 0, 0, 0);
      const e = new Date();
      e.setHours(10, 0, 0, 0);
      setSchedStart(s);
      setSchedEnd(e);
    }

    setTimeout(() => setShowSchedule(true), 300);
  }

  function confirmSchedule() {
    if (!scheduleTask) return;

    const startMins = schedStart.getHours() * 60 + schedStart.getMinutes();
    const endMins = schedEnd.getHours() * 60 + schedEnd.getMinutes();
    if (endMins <= startMins) {
      // Silently fix — set end to start + 1 hour
      const fixedEnd = new Date(schedStart);
      fixedEnd.setHours(
        schedStart.getHours() + 1,
        schedStart.getMinutes(),
        0,
        0,
      );
      setSchedEnd(fixedEnd);
      return;
    }

    // Update task with schedule info
    const updatedTask: Task = {
      ...scheduleTask,
      scheduledDate: dateKey(schedDate),
      scheduledStart: dateToTimeStr(schedStart),
      scheduledEnd: dateToTimeStr(schedEnd),
    };

    setTasks(tasks.map((t) => (t.id === scheduleTask.id ? updatedTask : t)));

    // Tell the parent to create a block in the schedule
    onScheduleTask(updatedTask, schedDate, schedStart, schedEnd);

    setShowSchedule(false);
    setScheduleTask(null);
  }

  function removeSchedule(task: Task) {
    setTasks(
      tasks.map((t) =>
        t.id === task.id
          ? {
              ...t,
              scheduledDate: undefined,
              scheduledStart: undefined,
              scheduledEnd: undefined,
            }
          : t,
      ),
    );
  }

  return (
    <KeyboardAvoidingView
      style={styles.screen}
      behavior={Platform.OS === "ios" ? "padding" : "height"}
    >
      {/* Progress */}
      <View style={styles.progressRow}>
        <Text style={styles.progressText}>
          {tasks.length === 0
            ? "No tasks yet"
            : `${doneCount} of ${tasks.length} done`}
        </Text>
        <View style={styles.progressBarBg}>
          <View
            style={[styles.progressBarFill, { width: `${progressPct}%` }]}
          />
        </View>
      </View>

      {/* Tag selector */}
      <View style={styles.tagRow}>
        {tags.map((tag) => (
          <TouchableOpacity
            key={tag.id}
            style={[
              styles.tagBtn,
              { backgroundColor: tag.bg },
              selectedTag?.id === tag.id && styles.tagBtnSelected,
            ]}
            onPress={() => setSelectedTag(tag)}
          >
            <Text style={[styles.tagBtnText, { color: tag.color }]}>
              {tag.label}
            </Text>
          </TouchableOpacity>
        ))}
      </View>

      {/* Input */}
      <View style={styles.inputRow}>
        <TextInput
          style={styles.input}
          placeholder="Add a task..."
          placeholderTextColor="#aaa"
          value={inputText}
          onChangeText={setInputText}
          onSubmitEditing={addTask}
          returnKeyType="done"
          maxLength={120}
        />
        <TouchableOpacity style={styles.addBtn} onPress={addTask}>
          <Text style={styles.addBtnText}>Add</Text>
        </TouchableOpacity>
      </View>

      {/* Task list */}
      <FlatList
        data={tasks}
        keyExtractor={(item) => item.id.toString()}
        style={styles.list}
        initialNumToRender={15}
        windowSize={5}
        removeClippedSubviews
        ListEmptyComponent={
          <Text style={styles.emptyText}>No tasks yet. Add one above.</Text>
        }
        renderItem={({ item }) => {
          const tag = tags.find((t) => t.id === item.tagId);
          const scheduled = !!item.scheduledDate;

          return (
            <Pressable
              style={[styles.taskItem, item.done && styles.taskItemDone]}
              onPress={() => toggleTask(item.id)}
              onLongPress={() => openOptions(item)}
              delayLongPress={400}
            >
              {/* Checkbox */}
              <View style={[styles.checkbox, item.done && styles.checkboxDone]}>
                {item.done && <Text style={styles.checkmark}>✓</Text>}
              </View>

              {/* Label */}
              <View style={styles.taskMeta}>
                <Text
                  style={[styles.taskLabel, item.done && styles.taskLabelDone]}
                  numberOfLines={2}
                >
                  {item.label}
                </Text>
                {scheduled && (
                  <Text style={styles.scheduledTime}>
                    🕐 {item.scheduledStart ? fmtTime(item.scheduledStart) : ""}
                    {item.scheduledEnd
                      ? ` – ${fmtTime(item.scheduledEnd)}`
                      : ""}
                  </Text>
                )}
              </View>

              {/* Tag badge */}
              {tag && (
                <View style={[styles.tag, { backgroundColor: tag.bg }]}>
                  <Text style={[styles.tagText, { color: tag.color }]}>
                    {tag.label}
                  </Text>
                </View>
              )}

              {/* Schedule icon — tapping reopens schedule sheet */}
              {scheduled && (
                <Pressable onPress={() => openScheduleSheet(item)} hitSlop={8}>
                  <Text style={styles.scheduleIcon}>📅</Text>
                </Pressable>
              )}

              {/* Delete */}
              <Pressable onPress={() => deleteTask(item.id)} hitSlop={8}>
                <Text style={styles.deleteBtn}>✕</Text>
              </Pressable>
            </Pressable>
          );
        }}
      />

      {/* ── Options sheet (long press) ── */}
      <BottomSheet visible={showOptions} onClose={() => setShowOptions(false)}>
        <Text style={styles.optionsTitle} numberOfLines={1}>
          {optionsTask?.label}
        </Text>

        <TouchableOpacity
          style={styles.optionRow}
          onPress={() => optionsTask && openScheduleSheet(optionsTask)}
        >
          <Text style={styles.optionIcon}>📅</Text>
          <View>
            <Text style={styles.optionLabel}>
              {optionsTask?.scheduledDate ? "Edit schedule" : "Add to schedule"}
            </Text>
            <Text style={styles.optionSub}>
              {optionsTask?.scheduledDate
                ? "Change date or time"
                : "Place this task in your day"}
            </Text>
          </View>
        </TouchableOpacity>

        {optionsTask?.scheduledDate && (
          <TouchableOpacity
            style={styles.optionRow}
            onPress={() => {
              if (optionsTask) removeSchedule(optionsTask);
              setShowOptions(false);
            }}
          >
            <Text style={styles.optionIcon}>🗓</Text>
            <View>
              <Text style={styles.optionLabel}>Remove from schedule</Text>
              <Text style={styles.optionSub}>
                Keep the task, remove the time block
              </Text>
            </View>
          </TouchableOpacity>
        )}

        <TouchableOpacity
          style={[styles.optionRow, styles.optionRowDanger]}
          onPress={() => optionsTask && deleteTask(optionsTask.id)}
        >
          <Text style={styles.optionIcon}>🗑</Text>
          <View>
            <Text style={[styles.optionLabel, styles.optionLabelDanger]}>
              Delete task
            </Text>
            <Text style={styles.optionSub}>Remove permanently</Text>
          </View>
        </TouchableOpacity>
      </BottomSheet>

      {/* ── Schedule sheet ── */}
      <BottomSheet
        visible={showSchedule}
        onClose={() => setShowSchedule(false)}
      >
        <View style={styles.sheetHeader}>
          <Text style={styles.sheetTitle}>Add to schedule</Text>
          <TouchableOpacity
            onPress={() => setShowSchedule(false)}
            style={styles.closeBtn}
          >
            <Text style={styles.closeBtnText}>✕</Text>
          </TouchableOpacity>
        </View>

        <Text style={styles.taskNamePreview} numberOfLines={1}>
          {scheduleTask?.label}
        </Text>

        <Text style={styles.fieldLabel}>Date</Text>
        <DateTimePicker
          value={schedDate}
          mode="date"
          display="compact"
          onChange={(_, date) => {
            if (date) setSchedDate(date);
          }}
          accentColor="#1D9E75"
          themeVariant="light"
          style={{ alignSelf: "flex-start", marginBottom: 4 }}
        />

        <Text style={styles.fieldLabel}>Start time</Text>
        <DateTimePicker
          value={schedStart}
          mode="time"
          display="spinner"
          onChange={(_, date) => {
            if (date) setSchedStart(date);
          }}
          style={styles.picker}
          textColor="#222"
        />

        <Text style={styles.fieldLabel}>End time</Text>
        <DateTimePicker
          value={schedEnd}
          mode="time"
          display="spinner"
          onChange={(_, date) => {
            if (date) setSchedEnd(date);
          }}
          style={styles.picker}
          textColor="#222"
        />

        <TouchableOpacity style={styles.confirmBtn} onPress={confirmSchedule}>
          <Text style={styles.confirmBtnText}>
            {scheduleTask?.scheduledDate
              ? "Update schedule"
              : "Add to schedule"}
          </Text>
        </TouchableOpacity>
      </BottomSheet>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: "#f9f9f9", padding: 16 },
  progressRow: { marginBottom: 12 },
  progressText: { fontSize: 13, color: "#888", marginBottom: 6 },
  progressBarBg: { height: 6, backgroundColor: "#e0e0e0", borderRadius: 3 },
  progressBarFill: { height: 6, backgroundColor: "#1D9E75", borderRadius: 3 },
  tagRow: { flexDirection: "row", flexWrap: "wrap", gap: 8, marginBottom: 12 },
  tagBtn: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 20,
    opacity: 0.5,
  },
  tagBtnSelected: { opacity: 1, borderWidth: 1.5, borderColor: "#00000022" },
  tagBtnText: { fontSize: 12, fontWeight: "500" },
  inputRow: { flexDirection: "row", gap: 8, marginBottom: 16 },
  input: {
    flex: 1,
    backgroundColor: "#fff",
    borderWidth: 0.5,
    borderColor: "#ddd",
    borderRadius: 10,
    paddingHorizontal: 14,
    paddingVertical: 10,
    fontSize: 15,
  },
  addBtn: {
    backgroundColor: "#1D9E75",
    borderRadius: 10,
    paddingHorizontal: 18,
    justifyContent: "center",
  },
  addBtnText: { color: "#fff", fontWeight: "500", fontSize: 15 },
  list: { flex: 1 },
  taskItem: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#fff",
    borderRadius: 10,
    padding: 12,
    marginBottom: 8,
    borderWidth: 0.5,
    borderColor: "#e0e0e0",
    gap: 10,
  },
  taskItemDone: { opacity: 0.5 },
  checkbox: {
    width: 20,
    height: 20,
    borderRadius: 10,
    borderWidth: 1.5,
    borderColor: "#ccc",
    alignItems: "center",
    justifyContent: "center",
    flexShrink: 0,
  },
  checkboxDone: { backgroundColor: "#1D9E75", borderColor: "#1D9E75" },
  checkmark: { color: "#fff", fontSize: 11, fontWeight: "700" },
  taskMeta: { flex: 1 },
  taskLabel: { fontSize: 15, color: "#222" },
  taskLabelDone: { textDecorationLine: "line-through", color: "#aaa" },
  scheduledTime: { fontSize: 11, color: "#888", marginTop: 2 },
  tag: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 20,
    flexShrink: 0,
  },
  tagText: { fontSize: 11, fontWeight: "500" },
  scheduleIcon: { fontSize: 16, paddingLeft: 2 },
  deleteBtn: { fontSize: 14, color: "#bbb", paddingLeft: 4 },
  emptyText: {
    textAlign: "center",
    color: "#bbb",
    marginTop: 60,
    fontSize: 15,
  },

  // Options sheet
  optionsTitle: {
    fontSize: 15,
    fontWeight: "500",
    color: "#222",
    marginBottom: 16,
    paddingRight: 8,
  },
  optionRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 14,
    paddingVertical: 14,
    borderTopWidth: 0.5,
    borderTopColor: "#f0f0f0",
  },
  optionRowDanger: { marginTop: 4 },
  optionIcon: { fontSize: 20, width: 28, textAlign: "center" },
  optionLabel: {
    fontSize: 15,
    fontWeight: "500",
    color: "#222",
    marginBottom: 2,
  },
  optionLabelDanger: { color: "#E24B4A" },
  optionSub: { fontSize: 12, color: "#888" },

  // Schedule sheet
  sheetHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 6,
  },
  sheetTitle: { fontSize: 17, fontWeight: "500", color: "#222" },
  closeBtn: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: "#f0f0f0",
    alignItems: "center",
    justifyContent: "center",
  },
  closeBtnText: { fontSize: 13, color: "#666" },
  taskNamePreview: { fontSize: 13, color: "#888", marginBottom: 14 },
  fieldLabel: {
    fontSize: 12,
    color: "#888",
    fontWeight: "500",
    textTransform: "uppercase",
    letterSpacing: 0.4,
    marginBottom: 4,
    marginTop: 12,
  },
  picker: { width: "100%", height: 120 },
  confirmBtn: {
    backgroundColor: "#1D9E75",
    borderRadius: 12,
    paddingVertical: 14,
    alignItems: "center",
    marginTop: 20,
  },
  confirmBtnText: { color: "#fff", fontSize: 15, fontWeight: "500" },
});
