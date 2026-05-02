import { useState, useEffect, useRef, useMemo } from "react";
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  ScrollView,
  Vibration,
} from "react-native";
import Svg, { Circle } from "react-native-svg";
import BottomSheet from "../components/BottomSheet";
import { SessionLabels } from "../types/tag";
import { Block } from "../types/block";

// ── Constants ──────────────────────────────────────────────────────────────
const MAX_POMOS = 4;
const RING_RADIUS = 90;
const RING_STROKE = 8;
const RING_SIZE = 220;
const CIRCUMFERENCE = 2 * Math.PI * RING_RADIUS;

// Must match BLOCK_COLORS in ScheduleScreen — red removed to avoid
// conflict with the Unlink pill
const BLOCK_COLORS = [
  { bg: "#E6F1FB", border: "#378ADD", text: "#0C447C" },
  { bg: "#EEEDFE", border: "#7F77DD", text: "#3C3489" },
  { bg: "#EAF3DE", border: "#639922", text: "#27500A" },
  { bg: "#FAEEDA", border: "#BA7517", text: "#633806" },
  { bg: "#E1F5EE", border: "#1D9E75", text: "#085041" },
  { bg: "#F1EFE8", border: "#8A8A7A", text: "#444441" },
];

// ── Types ──────────────────────────────────────────────────────────────────
type Props = {
  labels: SessionLabels;
  allBlocks: Record<string, Block[]>;
};

// ── Pure helpers (no hooks — safe to call outside component) ───────────────

// Returns the schedule block that is currently active based on real time.
// Returns null if no block covers the current moment.
function getActiveBlock(allBlocks: Record<string, Block[]>): Block | null {
  const now = new Date();
  const key = now.toLocaleDateString("en-CA");
  const blocks = allBlocks[key] ?? [];
  const nowMins = now.getHours() * 60 + now.getMinutes();

  return (
    blocks.find((block) => {
      const startMins = block.startHour * 60 + block.startMinute;
      const endMins = startMins + block.durationMinutes;
      return nowMins >= startMins && nowMins < endMins;
    }) ?? null
  );
}

// Returns how many minutes remain in a block from right now.
// Always returns at least 1 to avoid a 0-minute timer.
function remainingMinutes(block: Block): number {
  const now = new Date();
  const nowMins = now.getHours() * 60 + now.getMinutes();
  const endMins =
    block.startHour * 60 + block.startMinute + block.durationMinutes;
  return Math.max(1, endMins - nowMins);
}

// ── Component ──────────────────────────────────────────────────────────────
export default function TimerScreen({ labels, allBlocks }: Props) {
  // ── State ────────────────────────────────────────────────────────────────
  const [focusMinutes, setFocusMinutes] = useState(25);
  const [breakMinutes, setBreakMinutes] = useState(5);
  const [secondsLeft, setSecondsLeft] = useState(25 * 60);
  const [isRunning, setIsRunning] = useState(false);
  const [isFocus, setIsFocus] = useState(true);
  const [pomosDone, setPomosDone] = useState(0);
  const [showPicker, setShowPicker] = useState<"focus" | "break" | null>(null);
  const [linked, setLinked] = useState(false);
  const intervalRef = useRef<ReturnType<typeof setInterval> | null>(null);

  // ── Derived values ───────────────────────────────────────────────────────

  // Recomputes whenever allBlocks changes — finds the currently active block
  const activeBlock = useMemo(() => getActiveBlock(allBlocks), [allBlocks]);

  // Color for the link pill — matches the block's color in the schedule
  const blockColor = activeBlock
    ? BLOCK_COLORS[activeBlock.colorIndex % BLOCK_COLORS.length]
    : null;

  // Ring arc offset — drives the SVG progress ring animation
  const strokeDash = useMemo(() => {
    const total = isFocus ? focusMinutes * 60 : breakMinutes * 60;
    const progress =
      total === 0 ? 0 : Math.min(Math.max((total - secondsLeft) / total, 0), 1);
    return CIRCUMFERENCE * (1 - progress);
  }, [secondsLeft, isFocus, focusMinutes, breakMinutes]);

  // ── Effects ──────────────────────────────────────────────────────────────

  // While linked, keep timer duration in sync with the active block.
  // If the block ends while linked, auto-unlink.
  // Only updates when not running — don't interrupt an active session.
  useEffect(() => {
    if (!linked) return;
    if (!activeBlock) {
      setLinked(false);
      return;
    }
    if (!isRunning) {
      const mins = remainingMinutes(activeBlock);
      setFocusMinutes(mins);
      setSecondsLeft(mins * 60);
    }
  }, [linked, activeBlock]);

  // Sync secondsLeft when focus duration changes (and timer isn't running)
  useEffect(() => {
    if (isFocus && !isRunning) setSecondsLeft(focusMinutes * 60);
  }, [focusMinutes]);

  // Sync secondsLeft when break duration changes (and timer isn't running)
  useEffect(() => {
    if (!isFocus && !isRunning) setSecondsLeft(breakMinutes * 60);
  }, [breakMinutes]);

  // Core countdown — starts/stops interval based on isRunning.
  // Always clears previous interval before setting a new one to prevent
  // double-interval bugs.
  useEffect(() => {
    if (intervalRef.current) clearInterval(intervalRef.current);

    if (isRunning) {
      intervalRef.current = setInterval(() => {
        setSecondsLeft((prev) => {
          if (prev <= 1) {
            clearInterval(intervalRef.current!);
            Vibration.vibrate([0, 400, 200, 400]);
            handleSessionEnd();
            return 0;
          }
          return prev - 1;
        });
      }, 1000);
    }

    return () => {
      if (intervalRef.current) clearInterval(intervalRef.current);
    };
  }, [isRunning]);

  // ── Handlers ─────────────────────────────────────────────────────────────

  // Called when the countdown reaches zero.
  // Focus → break, break → focus. Tracks completed pomodoros.
  function handleSessionEnd() {
    setIsRunning(false);
    if (isFocus) {
      setPomosDone((prev) => (prev + 1 >= MAX_POMOS ? 0 : prev + 1));
      setIsFocus(false);
      setSecondsLeft(breakMinutes * 60);
    } else {
      setIsFocus(true);
      setSecondsLeft(focusMinutes * 60);
    }
  }

  function toggleTimer() {
    setIsRunning((prev) => !prev);
  }

  // Resets timer to current focus duration and clears pomodoro count
  function resetTimer() {
    setIsRunning(false);
    setIsFocus(true);
    setSecondsLeft(focusMinutes * 60);
    setPomosDone(0);
  }

  // Skips the current session (focus → break or break → focus)
  function skipSession() {
    setIsRunning(false);
    if (isFocus) {
      setIsFocus(false);
      setSecondsLeft(breakMinutes * 60);
    } else {
      setIsFocus(true);
      setSecondsLeft(focusMinutes * 60);
    }
  }

  // Formats seconds into MM:SS display string
  function fmt(seconds: number) {
    const m = Math.floor(seconds / 60);
    const s = seconds % 60;
    return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
  }

  // Links the timer to the active schedule block.
  // Resets and sets duration to remaining block time.
  function handleLink() {
    if (!activeBlock) return;
    const mins = remainingMinutes(activeBlock);
    setLinked(true);
    setIsRunning(false);
    setIsFocus(true);
    setFocusMinutes(mins);
    setSecondsLeft(mins * 60);
  }

  // Unlinks the timer from the schedule.
  // Resets back to the default 25-minute focus session.
  function handleUnlink() {
    setLinked(false);
    setIsRunning(false);
    setIsFocus(true);
    setFocusMinutes(25);
    setSecondsLeft(25 * 60);
  }

  // ── Picker options ───────────────────────────────────────────────────────
  const focusOptions = [5, 10, 15, 20, 25, 30, 35, 40, 45, 50, 55, 60];
  const breakOptions = [1, 2, 3, 5, 10, 15, 20];

  // ── Render ───────────────────────────────────────────────────────────────
  return (
    <View style={styles.screen}>
      {/* ── Schedule link row ── */}
      <View style={styles.linkRow}>
        {/* Left pill — shows "Link to schedule" or the active block title */}
        <TouchableOpacity
          style={[
            styles.linkPill,
            linked &&
              activeBlock && {
                backgroundColor: blockColor?.bg,
                borderColor: blockColor?.border,
                flex: 1,
              },
            !linked && { alignSelf: "stretch", flex: 1 },
          ]}
          onPress={handleLink}
          activeOpacity={linked ? 1 : 0.7}
        >
          {linked && activeBlock ? (
            <View style={styles.linkPillInner}>
              <View
                style={[
                  styles.linkDot,
                  { backgroundColor: blockColor?.border },
                ]}
              />
              <Text
                style={[styles.linkBtnActiveText, { color: blockColor?.text }]}
                numberOfLines={1}
              >
                {activeBlock.title}
              </Text>
            </View>
          ) : (
            <Text
              style={[
                styles.linkBtnInactiveText,
                !activeBlock && styles.linkBtnDisabled,
              ]}
            >
              {activeBlock ? "📅 Link to schedule" : "No active block"}
            </Text>
          )}
        </TouchableOpacity>

        {/* Right pill — red unlink button, only visible when linked */}
        {linked && activeBlock && (
          <TouchableOpacity
            style={styles.unlinkPill}
            onPress={handleUnlink}
            activeOpacity={0.7}
          >
            <Text style={styles.unlinkPillText}>Unlink</Text>
          </TouchableOpacity>
        )}
      </View>

      {/* ── Mode label ── */}
      <Text style={styles.modeLabel}>
        {isFocus ? `🎯 ${labels.focus}` : `☕ ${labels.break}`}
      </Text>

      {/* ── Progress ring ── */}
      <View style={styles.ringContainer}>
        <Svg
          width={RING_SIZE}
          height={RING_SIZE}
          viewBox={`0 0 ${RING_SIZE} ${RING_SIZE}`}
          style={{ transform: [{ rotate: "-90deg" }] }}
        >
          {/* Background track */}
          <Circle
            cx={110}
            cy={110}
            r={RING_RADIUS}
            stroke="#e0e0e0"
            strokeWidth={RING_STROKE}
            fill="none"
          />
          {/* Progress arc — color changes between focus and break */}
          <Circle
            cx={110}
            cy={110}
            r={RING_RADIUS}
            stroke={isFocus ? "#1D9E75" : "#5DCAA5"}
            strokeWidth={RING_STROKE}
            fill="none"
            strokeDasharray={CIRCUMFERENCE}
            strokeDashoffset={strokeDash}
            strokeLinecap="round"
          />
        </Svg>

        {/* Tappable timer display — tap to edit duration when not running */}
        <TouchableOpacity
          style={styles.timerOverlay}
          onPress={() => {
            if (isRunning) return;
            setShowPicker(isFocus ? "focus" : "break");
          }}
          activeOpacity={isRunning ? 1 : 0.6}
        >
          <Text style={styles.timerNum}>{fmt(secondsLeft)}</Text>
          {!isRunning && <Text style={styles.timerHint}>tap to edit</Text>}
        </TouchableOpacity>
      </View>

      {/* ── Pomodoro progress dots ── */}
      <View style={styles.dotsRow}>
        {Array.from({ length: MAX_POMOS }).map((_, i) => (
          <View key={i} style={[styles.dot, i < pomosDone && styles.dotDone]} />
        ))}
      </View>
      <Text style={styles.dotsLabel}>
        {pomosDone === 0
          ? "No sessions completed yet"
          : `${pomosDone} of ${MAX_POMOS} sessions done`}
      </Text>

      {/* ── Controls ── */}
      <View style={styles.btnRow}>
        <TouchableOpacity style={styles.secondaryBtn} onPress={resetTimer}>
          <Text style={styles.secondaryBtnText}>Reset</Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={[styles.primaryBtn, isRunning && styles.primaryBtnPaused]}
          onPress={toggleTimer}
        >
          <Text style={styles.primaryBtnText}>
            {isRunning ? "Pause" : "Start"}
          </Text>
        </TouchableOpacity>
        <TouchableOpacity style={styles.secondaryBtn} onPress={skipSession}>
          <Text style={styles.secondaryBtnText}>Skip</Text>
        </TouchableOpacity>
      </View>

      {/* ── Focus tip ── */}
      <View style={styles.tipBox}>
        <Text style={styles.tipText}>
          {isFocus
            ? "💡 Close distracting tabs and put your phone face down."
            : "💡 Stand up, stretch, grab some water."}
        </Text>
      </View>

      {/* ── Duration picker bottom sheet ── */}
      <BottomSheet
        visible={showPicker !== null}
        onClose={() => setShowPicker(null)}
      >
        <Text style={styles.modalTitle}>
          {showPicker === "focus" ? `🎯 ${labels.focus}` : `☕ ${labels.break}`}
        </Text>
        <Text style={styles.modalSubtitle}>Select minutes</Text>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.optionsRow}
        >
          {(showPicker === "focus" ? focusOptions : breakOptions).map((min) => {
            const isSelected =
              showPicker === "focus"
                ? min === focusMinutes
                : min === breakMinutes;
            return (
              <TouchableOpacity
                key={min}
                style={[
                  styles.optionBtn,
                  isSelected && styles.optionBtnSelected,
                ]}
                onPress={() => {
                  if (showPicker === "focus") {
                    setFocusMinutes(min);
                    if (!isRunning && isFocus) setSecondsLeft(min * 60);
                  } else {
                    setBreakMinutes(min);
                    if (!isRunning && !isFocus) setSecondsLeft(min * 60);
                  }
                  setShowPicker(null);
                }}
              >
                <Text
                  style={[
                    styles.optionText,
                    isSelected && styles.optionTextSelected,
                  ]}
                >
                  {min}m
                </Text>
              </TouchableOpacity>
            );
          })}
        </ScrollView>
      </BottomSheet>
    </View>
  );
}

// ── Styles ─────────────────────────────────────────────────────────────────
const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: "#f9f9f9",
    alignItems: "center",
    paddingTop: 24,
    paddingHorizontal: 24,
  },
  modeLabel: {
    fontSize: 16,
    fontWeight: "500",
    color: "#555",
    marginBottom: 24,
  },
  ringContainer: {
    width: RING_SIZE,
    height: RING_SIZE,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 24,
  },
  timerOverlay: {
    position: "absolute",
    alignItems: "center",
    justifyContent: "center",
  },
  timerNum: {
    fontSize: 48,
    fontWeight: "500",
    color: "#222",
    letterSpacing: -1,
  },
  timerHint: { fontSize: 12, color: "#aaa", marginTop: 4 },
  dotsRow: { flexDirection: "row", gap: 10, marginBottom: 8 },
  dot: {
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: "#e0e0e0",
    borderWidth: 1,
    borderColor: "#ccc",
  },
  dotDone: { backgroundColor: "#1D9E75", borderColor: "#0F6E56" },
  dotsLabel: { fontSize: 13, color: "#888", marginBottom: 32 },
  btnRow: {
    flexDirection: "row",
    gap: 12,
    alignItems: "center",
    marginBottom: 32,
  },
  primaryBtn: {
    backgroundColor: "#1D9E75",
    paddingHorizontal: 40,
    paddingVertical: 14,
    borderRadius: 50,
  },
  primaryBtnPaused: { backgroundColor: "#888" },
  primaryBtnText: { color: "#fff", fontSize: 17, fontWeight: "500" },
  secondaryBtn: {
    backgroundColor: "#fff",
    paddingHorizontal: 20,
    paddingVertical: 12,
    borderRadius: 50,
    borderWidth: 0.5,
    borderColor: "#ddd",
  },
  secondaryBtnText: { color: "#555", fontSize: 15 },
  tipBox: {
    backgroundColor: "#fff",
    borderRadius: 12,
    padding: 16,
    borderWidth: 0.5,
    borderColor: "#e8e8e8",
    width: "100%",
  },
  tipText: { fontSize: 14, color: "#666", lineHeight: 20, textAlign: "center" },
  modalTitle: {
    fontSize: 16,
    fontWeight: "500",
    color: "#222",
    marginBottom: 4,
  },
  modalSubtitle: { fontSize: 13, color: "#888", marginBottom: 16 },
  optionsRow: { gap: 10, paddingVertical: 4 },
  optionBtn: {
    paddingHorizontal: 20,
    paddingVertical: 12,
    borderRadius: 50,
    backgroundColor: "#f1f1f1",
    borderWidth: 0.5,
    borderColor: "#ddd",
  },
  optionBtnSelected: { backgroundColor: "#1D9E75", borderColor: "#0F6E56" },
  optionText: { fontSize: 15, color: "#444", fontWeight: "500" },
  optionTextSelected: { color: "#fff" },
  linkRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    marginBottom: 16,
    alignSelf: "stretch",
  },
  linkPill: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 20,
    paddingHorizontal: 16,
    paddingVertical: 9,
    backgroundColor: "#f1f1f1",
    borderWidth: 0.5,
    borderColor: "#ddd",
  },
  linkPillInner: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    flex: 1,
  },
  linkDot: {
    width: 7,
    height: 7,
    borderRadius: 4,
    backgroundColor: "#1D9E75",
    flexShrink: 0,
  },
  linkBtnActiveText: {
    flex: 1,
    fontSize: 14,
    fontWeight: "500",
    color: "#085041",
  },
  linkBtnInactiveText: { fontSize: 14, color: "#888" },
  linkBtnDisabled: { color: "#ccc" },
  unlinkPill: {
    backgroundColor: "#FCEBEB",
    borderRadius: 20,
    paddingHorizontal: 16,
    paddingVertical: 9,
    borderWidth: 0.5,
    borderColor: "#E24B4A",
  },
  unlinkPillText: { fontSize: 14, color: "#E24B4A", fontWeight: "500" },
});
