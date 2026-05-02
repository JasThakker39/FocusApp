import {
  useState,
  useRef,
  useMemo,
  Dispatch,
  SetStateAction,
  useEffect,
} from "react";
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  TextInput,
  StyleSheet,
  Alert,
} from "react-native";
import DateTimePicker from "@react-native-community/datetimepicker";
import BottomSheet from "../components/BottomSheet";
import { Block } from "../types/block";

// ── Constants ──────────────────────────────────────────────────────────────
const HOUR_HEIGHT = 64;
const START_HOUR = 0;
const END_HOUR = 24;
const MIN_BLOCK_HEIGHT = 32;

// +1 makes HOURS inclusive of END_HOUR so midnight label renders at bottom
const HOURS = Array.from(
  { length: END_HOUR - START_HOUR + 1 },
  (_, i) => START_HOUR + i,
);

// Red removed to avoid conflict with the Unlink pill in TimerScreen
const BLOCK_COLORS = [
  { bg: "#E6F1FB", border: "#378ADD", text: "#0C447C" },
  { bg: "#EEEDFE", border: "#7F77DD", text: "#3C3489" },
  { bg: "#EAF3DE", border: "#639922", text: "#27500A" },
  { bg: "#FAEEDA", border: "#BA7517", text: "#633806" },
  { bg: "#E1F5EE", border: "#1D9E75", text: "#085041" },
  { bg: "#F1EFE8", border: "#8A8A7A", text: "#444441" },
];

// ── Types ──────────────────────────────────────────────────────────────────
type PositionedBlock = Block & {
  column: number;
  totalColumns: number;
};

type Props = {
  allBlocks: Record<string, Block[]>;
  setAllBlocks: Dispatch<SetStateAction<Record<string, Block[]>>>;
};

// ── Pure helpers ───────────────────────────────────────────────────────────

// Formats an hour number (0-24) into a readable AM/PM label
function fmtHour(hour: number) {
  const h = hour % 24;
  if (h === 0) return "12 AM";
  if (h === 12) return "12 PM";
  return h > 12 ? `${h - 12} PM` : `${h} AM`;
}

// Formats a block's start and end time as a readable range string
function fmtRange(block: Block) {
  const fmt = (mins: number) => {
    const h = Math.floor(mins / 60);
    const m = mins % 60;
    const suffix = h >= 12 ? "PM" : "AM";
    const display = h > 12 ? h - 12 : h === 0 ? 12 : h;
    return `${display}${m > 0 ? `:${String(m).padStart(2, "0")}` : ""} ${suffix}`;
  };
  const startTotal = block.startHour * 60 + block.startMinute;
  const endTotal = startTotal + block.durationMinutes;
  return `${fmt(startTotal)} – ${fmt(endTotal)}`;
}

// Creates a Date object for today at the given hour and minute
function toDate(hour: number, minute: number) {
  const d = new Date();
  d.setHours(hour, minute, 0, 0);
  return d;
}

// Formats a Date as YYYY-MM-DD using local timezone (not UTC)
function dateKey(date: Date): string {
  return date.toLocaleDateString("en-CA");
}

// Returns a human-readable label for a date —
// "Today", "Tomorrow", "Yesterday", or a short date string
function fmtDate(date: Date) {
  const today = new Date();
  const tomorrow = new Date(today);
  tomorrow.setDate(today.getDate() + 1);
  const yesterday = new Date(today);
  yesterday.setDate(today.getDate() - 1);
  if (dateKey(date) === dateKey(today)) return "Today";
  if (dateKey(date) === dateKey(tomorrow)) return "Tomorrow";
  if (dateKey(date) === dateKey(yesterday)) return "Yesterday";
  return date.toLocaleDateString("en-IN", {
    weekday: "short",
    day: "numeric",
    month: "short",
  });
}

// Assigns each block a column and totalColumns so overlapping blocks
// render side by side instead of on top of each other.
// Uses a greedy column-packing algorithm (O(n²) — acceptable at this scale).
function resolveOverlaps(blocks: Block[]): PositionedBlock[] {
  if (blocks.length === 0) return [];

  const sorted = [...blocks].sort(
    (a, b) =>
      a.startHour * 60 + a.startMinute - (b.startHour * 60 + b.startMinute),
  );
  const positioned: PositionedBlock[] = [];
  const columns: number[] = []; // tracks end time of last block per column

  for (const block of sorted) {
    const blockStart = block.startHour * 60 + block.startMinute;
    const blockEnd = blockStart + block.durationMinutes;
    let placed = false;

    for (let col = 0; col < columns.length; col++) {
      if (columns[col] <= blockStart) {
        columns[col] = blockEnd;
        positioned.push({ ...block, column: col, totalColumns: 1 });
        placed = true;
        break;
      }
    }

    if (!placed) {
      columns.push(blockEnd);
      positioned.push({
        ...block,
        column: columns.length - 1,
        totalColumns: 1,
      });
    }
  }

  // Second pass — set totalColumns to the max column in each overlap group
  for (let i = 0; i < positioned.length; i++) {
    const a = positioned[i];
    const aStart = a.startHour * 60 + a.startMinute;
    const aEnd = aStart + a.durationMinutes;
    let maxCol = a.column;

    for (let j = 0; j < positioned.length; j++) {
      if (i === j) continue;
      const b = positioned[j];
      const bStart = b.startHour * 60 + b.startMinute;
      const bEnd = bStart + b.durationMinutes;
      if (aStart < bEnd && aEnd > bStart) maxCol = Math.max(maxCol, b.column);
    }
    positioned[i].totalColumns = maxCol + 1;
  }

  return positioned;
}

// ── Component ──────────────────────────────────────────────────────────────
export default function ScheduleScreen({ allBlocks, setAllBlocks }: Props) {
  const today = new Date();

  // ── State ────────────────────────────────────────────────────────────────
  const [activeDate, setActiveDate] = useState(today);
  const [showDatePicker, setShowDatePicker] = useState(false);
  const [showModal, setShowModal] = useState(false);
  const [editingBlock, setEditingBlock] = useState<Block | null>(null);
  const [formTitle, setFormTitle] = useState("");
  const [startDate, setStartDate] = useState(toDate(9, 0));
  const [endDate, setEndDate] = useState(toDate(10, 0));
  const [formColor, setFormColor] = useState(0);
  const [now, setNow] = useState(new Date());
  const nextId = useRef(Date.now());

  // ── Effects ──────────────────────────────────────────────────────────────

  // Ticks every 60 seconds to keep the current-time red line accurate
  useEffect(() => {
    const interval = setInterval(() => setNow(new Date()), 60 * 1000);
    return () => clearInterval(interval);
  }, []);

  // Fires once at midnight to advance activeDate if user is viewing today
  useEffect(() => {
    function msUntilMidnight() {
      const n = new Date();
      const next = new Date();
      next.setHours(24, 0, 0, 0);
      return next.getTime() - n.getTime();
    }

    const timeout = setTimeout(() => {
      setActiveDate((prev) => {
        const prevKey = prev.toLocaleDateString("en-CA");
        const todayKey = new Date().toLocaleDateString("en-CA");
        return prevKey === todayKey ? new Date() : prev;
      });
    }, msUntilMidnight());

    return () => clearTimeout(timeout);
  }, [activeDate]);

  // ── Derived values ───────────────────────────────────────────────────────
  const key = dateKey(activeDate);
  const todayBlocks = allBlocks[key] ?? [];
  const positionedBlocks = useMemo(
    () => resolveOverlaps(todayBlocks),
    [todayBlocks],
  );

  // +0.5 offsets the line to align with the visual gridline center
  // (hour labels are vertically centered in their row, not at the top)
  const nowTop =
    (now.getHours() - START_HOUR + now.getMinutes() / 60 + 0.5) * HOUR_HEIGHT;
  const showNow =
    dateKey(activeDate) === dateKey(now) &&
    now.getHours() >= START_HOUR &&
    now.getHours() < END_HOUR;

  // ── Handlers ─────────────────────────────────────────────────────────────

  // Updates allBlocks for a specific day without touching other days
  function setBlocksForDay(date: Date, blocks: Block[]) {
    setAllBlocks((prev) => ({ ...prev, [dateKey(date)]: blocks }));
  }

  function openAdd() {
    setEditingBlock(null);
    setFormTitle("");
    setStartDate(toDate(9, 0));
    setEndDate(toDate(10, 0));
    setFormColor(0);
    setShowModal(true);
  }

  function openEdit(block: Block) {
    setEditingBlock(block);
    setFormTitle(block.title);
    const start = toDate(block.startHour, block.startMinute);
    const endMins =
      block.startHour * 60 + block.startMinute + block.durationMinutes;
    setStartDate(start);
    setEndDate(toDate(Math.floor(endMins / 60), endMins % 60));
    setFormColor(block.colorIndex);
    setShowModal(true);
  }

  function saveBlock() {
    if (formTitle.trim() === "") {
      Alert.alert("Title required", "Please enter a name for this block.");
      return;
    }
    const startMins = startDate.getHours() * 60 + startDate.getMinutes();
    const endMins = endDate.getHours() * 60 + endDate.getMinutes();
    if (endMins <= startMins) {
      Alert.alert("Invalid time", "End time must be after start time.");
      return;
    }
    const updated: Block = {
      id: editingBlock ? editingBlock.id : nextId.current++,
      title: formTitle.trim(),
      startHour: startDate.getHours(),
      startMinute: startDate.getMinutes(),
      durationMinutes: endMins - startMins,
      colorIndex: formColor,
      taskId: editingBlock?.taskId,
    };
    if (editingBlock) {
      setBlocksForDay(
        activeDate,
        todayBlocks.map((b) => (b.id === updated.id ? updated : b)),
      );
    } else {
      setBlocksForDay(activeDate, [...todayBlocks, updated]);
    }
    setShowModal(false);
  }

  function deleteBlock(id: number) {
    Alert.alert(
      "Delete block?",
      "This will remove the time block from your schedule.",
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Delete",
          style: "destructive",
          onPress: () => {
            setBlocksForDay(
              activeDate,
              todayBlocks.filter((b) => b.id !== id),
            );
            setShowModal(false);
          },
        },
      ],
    );
  }

  // Shifts the active date forward or backward by one day
  function shiftDay(delta: number) {
    const d = new Date(activeDate);
    d.setDate(d.getDate() + delta);
    setActiveDate(d);
  }

  // ── Render ───────────────────────────────────────────────────────────────
  return (
    <View style={styles.screen}>
      {/* ── Header ── */}
      <View style={styles.header}>
        <View style={styles.headerLeft}>
          <TouchableOpacity
            onPress={() => shiftDay(-1)}
            style={styles.arrowBtn}
          >
            <Text style={styles.arrowText}>‹</Text>
          </TouchableOpacity>

          {/* Tappable date — opens the calendar date picker */}
          <TouchableOpacity
            onPress={() => setShowDatePicker(true)}
            style={styles.datePill}
          >
            <Text style={styles.dateText}>{fmtDate(activeDate)}</Text>
            <Text style={styles.dateSubText}>
              {activeDate.toLocaleDateString("en-IN", {
                day: "numeric",
                month: "short",
                year: "numeric",
              })}
            </Text>
          </TouchableOpacity>

          <TouchableOpacity onPress={() => shiftDay(1)} style={styles.arrowBtn}>
            <Text style={styles.arrowText}>›</Text>
          </TouchableOpacity>
        </View>

        <View style={styles.headerRight}>
          {/* Only shown when not viewing today */}
          {dateKey(activeDate) !== dateKey(now) && (
            <TouchableOpacity
              onPress={() => setActiveDate(new Date())}
              style={styles.todayBtn}
            >
              <Text style={styles.todayBtnText}>Today</Text>
            </TouchableOpacity>
          )}
          <TouchableOpacity style={styles.addBtn} onPress={openAdd}>
            <Text style={styles.addBtnText}>+ Add</Text>
          </TouchableOpacity>
        </View>
      </View>

      {/* ── Timeline ── */}
      <ScrollView
        style={styles.timeline}
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingBottom: 40 }}
      >
        {/* Container height = 24 slots × HOUR_HEIGHT (HOURS.length - 1 excludes the extra midnight label) */}
        <View
          style={{
            height: HOUR_HEIGHT * (HOURS.length - 1),
            position: "relative",
          }}
        >
          {/* Hour gridlines and labels */}
          {HOURS.map((hour, i) => (
            <View key={hour} style={[styles.hourRow, { top: i * HOUR_HEIGHT }]}>
              <Text style={styles.hourLabel}>{fmtHour(hour)}</Text>
              <View style={styles.hourLine} />
            </View>
          ))}

          {/* Current time red line — only shown when viewing today */}
          {showNow && (
            <View style={[styles.nowLine, { top: nowTop }]}>
              <View style={styles.nowDot} />
              <View style={styles.nowBar} />
            </View>
          )}

          {/* Schedule blocks — positioned absolutely using time math */}
          {positionedBlocks.map((block) => {
            // +HOUR_HEIGHT/2 aligns block to visual gridline center
            const top =
              (block.startHour - START_HOUR + block.startMinute / 60) *
                HOUR_HEIGHT +
              HOUR_HEIGHT / 2;
            const height = Math.max(
              (block.durationMinutes / 60) * HOUR_HEIGHT,
              MIN_BLOCK_HEIGHT,
            );
            const c = BLOCK_COLORS[block.colorIndex % BLOCK_COLORS.length];
            const widthPct = 1 / block.totalColumns;
            const leftOff = block.column * widthPct;

            return (
              <TouchableOpacity
                key={block.id}
                style={[
                  styles.block,
                  {
                    top,
                    height,
                    backgroundColor: c.bg,
                    borderLeftColor: c.border,
                    left: `${leftOff * 100}%` as any,
                    width: `${widthPct * 100}%` as any,
                  },
                ]}
                onPress={() => openEdit(block)}
                activeOpacity={0.8}
              >
                {/* 🔗 prefix indicates block was imported from Tasks */}
                <Text
                  style={[styles.blockTitle, { color: c.text }]}
                  numberOfLines={1}
                >
                  {block.taskId ? "🔗 " : ""}
                  {block.title}
                </Text>
                {height > 36 && (
                  <Text
                    style={[styles.blockTime, { color: c.text }]}
                    numberOfLines={1}
                  >
                    {fmtRange(block)}
                  </Text>
                )}
              </TouchableOpacity>
            );
          })}
        </View>
      </ScrollView>

      {/* ── Date picker bottom sheet ── */}
      <BottomSheet
        visible={showDatePicker}
        onClose={() => setShowDatePicker(false)}
      >
        <DateTimePicker
          value={activeDate}
          mode="date"
          display="inline"
          onChange={(_, date) => {
            if (date) {
              setActiveDate(date);
              setShowDatePicker(false);
            }
          }}
          accentColor="#1D9E75"
          themeVariant="light"
          style={{ width: "100%" }}
        />
      </BottomSheet>

      {/* ── Add / Edit block bottom sheet ── */}
      <BottomSheet visible={showModal} onClose={() => setShowModal(false)}>
        {/* Fixed header — always visible */}
        <View style={styles.modalHeader}>
          <Text style={styles.modalTitle}>
            {editingBlock ? "Edit block" : "New block"}
          </Text>
          <TouchableOpacity
            onPress={() => setShowModal(false)}
            style={styles.closeBtn}
          >
            <Text style={styles.closeBtnText}>✕</Text>
          </TouchableOpacity>
        </View>

        {/* Scrollable form fields */}
        <ScrollView
          bounces={false}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
          style={{ maxHeight: 480 }}
        >
          {/* Badge shown only when block is linked to a task */}
          {editingBlock?.taskId && (
            <View style={styles.linkedBadge}>
              <Text style={styles.linkedBadgeText}>🔗 Linked from Tasks</Text>
            </View>
          )}

          <Text style={styles.fieldLabel}>Title</Text>
          <TextInput
            style={styles.input}
            placeholder="e.g. Deep work, Lunch, Gym..."
            placeholderTextColor="#aaa"
            value={formTitle}
            onChangeText={setFormTitle}
            returnKeyType="done"
          />

          <Text style={styles.fieldLabel}>Start time</Text>
          <DateTimePicker
            value={startDate}
            mode="time"
            display="spinner"
            onChange={(_, date) => {
              if (date) setStartDate(date);
            }}
            style={styles.picker}
            textColor="#222"
          />

          <Text style={styles.fieldLabel}>End time</Text>
          <DateTimePicker
            value={endDate}
            mode="time"
            display="spinner"
            onChange={(_, date) => {
              if (date) setEndDate(date);
            }}
            style={styles.picker}
            textColor="#222"
          />

          <Text style={styles.fieldLabel}>Color</Text>
          <View style={styles.colorRow}>
            {BLOCK_COLORS.map((c, i) => (
              <TouchableOpacity
                key={i}
                style={[
                  styles.colorSwatch,
                  { backgroundColor: c.bg, borderColor: c.border },
                  formColor === i && styles.colorSwatchSelected,
                ]}
                onPress={() => setFormColor(i)}
              >
                {formColor === i && (
                  <Text
                    style={{ color: c.text, fontSize: 12, fontWeight: "700" }}
                  >
                    ✓
                  </Text>
                )}
              </TouchableOpacity>
            ))}
          </View>
        </ScrollView>

        {/* Fixed footer — always visible */}
        <View style={styles.actionRow}>
          {editingBlock && (
            <TouchableOpacity
              style={styles.deleteBtn}
              onPress={() => deleteBlock(editingBlock.id)}
            >
              <Text style={styles.deleteBtnText}>Delete</Text>
            </TouchableOpacity>
          )}
          <TouchableOpacity style={styles.saveBtn} onPress={saveBlock}>
            <Text style={styles.saveBtnText}>
              {editingBlock ? "Save changes" : "Add block"}
            </Text>
          </TouchableOpacity>
        </View>
      </BottomSheet>
    </View>
  );
}

// ── Styles ─────────────────────────────────────────────────────────────────
const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: "#f9f9f9" },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderBottomWidth: 0.5,
    borderBottomColor: "#e0e0e0",
  },
  headerLeft: { flexDirection: "row", alignItems: "center", gap: 4 },
  headerRight: { flexDirection: "row", alignItems: "center", gap: 8 },
  arrowBtn: { padding: 8 },
  arrowText: { fontSize: 24, color: "#555", lineHeight: 26 },
  datePill: { alignItems: "center", paddingHorizontal: 8 },
  dateText: { fontSize: 15, fontWeight: "500", color: "#222" },
  dateSubText: { fontSize: 11, color: "#888", marginTop: 1 },
  todayBtn: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 20,
    borderWidth: 0.5,
    borderColor: "#1D9E75",
  },
  todayBtnText: { fontSize: 13, color: "#1D9E75", fontWeight: "500" },
  addBtn: {
    backgroundColor: "#1D9E75",
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 20,
  },
  addBtnText: { color: "#fff", fontSize: 13, fontWeight: "500" },
  timeline: { flex: 1, paddingLeft: 56, paddingRight: 12, paddingTop: 8 },
  hourRow: {
    position: "absolute",
    left: -56,
    right: 0,
    flexDirection: "row",
    alignItems: "center",
    height: HOUR_HEIGHT,
  },
  hourLabel: {
    width: 48,
    fontSize: 11,
    color: "#bbb",
    textAlign: "right",
    paddingRight: 8,
  },
  hourLine: { flex: 1, height: 0.5, backgroundColor: "#e8e8e8" },
  nowLine: {
    position: "absolute",
    left: -8,
    right: 0,
    flexDirection: "row",
    alignItems: "center",
    zIndex: 10,
  },
  nowDot: { width: 8, height: 8, borderRadius: 4, backgroundColor: "#E24B4A" },
  nowBar: { flex: 1, height: 1.5, backgroundColor: "#E24B4A" },
  block: {
    position: "absolute",
    borderRadius: 6,
    borderLeftWidth: 3,
    paddingHorizontal: 6,
    paddingVertical: 4,
    justifyContent: "center",
  },
  blockTitle: { fontSize: 13, fontWeight: "500" },
  blockTime: { fontSize: 11, marginTop: 2, opacity: 0.8 },
  modalHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 4,
  },
  modalTitle: { fontSize: 17, fontWeight: "500", color: "#222" },
  closeBtn: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: "#f0f0f0",
    alignItems: "center",
    justifyContent: "center",
  },
  closeBtnText: { fontSize: 13, color: "#666" },
  linkedBadge: {
    backgroundColor: "#E1F5EE",
    borderRadius: 6,
    paddingHorizontal: 10,
    paddingVertical: 4,
    alignSelf: "flex-start",
    marginBottom: 8,
  },
  linkedBadgeText: { fontSize: 12, color: "#085041", fontWeight: "500" },
  fieldLabel: {
    fontSize: 12,
    color: "#888",
    fontWeight: "500",
    textTransform: "uppercase",
    letterSpacing: 0.4,
    marginBottom: 4,
    marginTop: 14,
  },
  input: {
    backgroundColor: "#f5f5f5",
    borderRadius: 10,
    paddingHorizontal: 14,
    paddingVertical: 11,
    fontSize: 15,
    borderWidth: 0.5,
    borderColor: "#e0e0e0",
  },
  picker: { width: "100%", height: 120 },
  colorRow: { flexDirection: "row", gap: 10, marginBottom: 4 },
  colorSwatch: {
    width: 32,
    height: 32,
    borderRadius: 16,
    borderWidth: 2,
    alignItems: "center",
    justifyContent: "center",
  },
  colorSwatchSelected: { borderWidth: 3 },
  actionRow: { flexDirection: "row", gap: 10, marginTop: 20 },
  deleteBtn: {
    flex: 1,
    paddingVertical: 13,
    borderRadius: 12,
    borderWidth: 0.5,
    borderColor: "#E24B4A",
    alignItems: "center",
  },
  deleteBtnText: { color: "#E24B4A", fontSize: 15, fontWeight: "500" },
  saveBtn: {
    flex: 2,
    backgroundColor: "#1D9E75",
    paddingVertical: 13,
    borderRadius: 12,
    alignItems: "center",
  },
  saveBtnText: { color: "#fff", fontSize: 15, fontWeight: "500" },
});
