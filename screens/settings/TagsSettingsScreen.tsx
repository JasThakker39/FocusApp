import { useState, useRef } from "react";
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  Alert,
} from "react-native";
import { Tag } from "../../types/tag";

const COLOR_PALETTE: { bg: string; color: string }[] = [
  { bg: "#DBEAFE", color: "#1E40AF" }, // blue
  { bg: "#DCFCE7", color: "#166534" }, // green
  { bg: "#FEE2E2", color: "#991B1B" }, // red
  { bg: "#FEF9C3", color: "#854D0E" }, // yellow
  { bg: "#EDE9FE", color: "#5B21B6" }, // violet
  { bg: "#FFEDD5", color: "#9A3412" }, // orange
  { bg: "#CCFBF1", color: "#115E59" }, // teal
  { bg: "#FCE7F3", color: "#9D174D" }, // pink
];

// Normalize tag label — trim, lowercase, collapse internal spaces
function normalizeLabel(text: string): string {
  return text.trim().toLowerCase().replace(/\s+/g, " ");
}

type Props = {
  tags: Tag[];
  setTags: (tags: Tag[]) => void;
};

export default function TagsSettingsScreen({ tags, setTags }: Props) {
  const [inputText, setInputText] = useState("");
  const [selectedColorIndex, setSelectedColorIndex] = useState(4);
  const nextId = useRef(100);

  const normalizedInput = normalizeLabel(inputText);
  const selectedColor = COLOR_PALETTE[selectedColorIndex];

  function addTag() {
    if (normalizedInput === "") return;

    if (tags.some((t) => normalizeLabel(t.label) === normalizedInput)) {
      Alert.alert(
        "Tag already exists",
        `"${normalizedInput}" is already in your tag list.`,
      );
      return;
    }

    const newTag: Tag = {
      id: nextId.current++,
      label: normalizedInput,
      bg: selectedColor.bg,
      color: selectedColor.color,
    };

    setTags([...tags, newTag]);
    setInputText("");
  }

  function deleteTag(id: number) {
    if (tags.length === 1) {
      Alert.alert("Cannot delete", "You need at least one tag.");
      return;
    }
    Alert.alert(
      "Delete tag?",
      "Tasks with this tag will keep it, but it won't appear as an option for new tasks.",
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Delete",
          style: "destructive",
          onPress: () => setTags(tags.filter((t) => t.id !== id)),
        },
      ],
    );
  }

  return (
    <View style={styles.screen}>
      {/* Existing tags */}
      <Text style={styles.sectionTitle}>Your tags</Text>
      <Text style={styles.sectionSubtitle}>
        Tap remove to delete a tag. Tasks with that tag will keep it.
      </Text>

      {tags.map((tag) => (
        <View key={tag.id} style={styles.tagRow}>
          <View style={[styles.tagBadge, { backgroundColor: tag.bg }]}>
            <Text style={[styles.tagBadgeText, { color: tag.color }]}>
              {tag.label}
            </Text>
          </View>
          <TouchableOpacity
            onPress={() => deleteTag(tag.id)}
            style={styles.deleteBtn}
            activeOpacity={0.7}
          >
            <Text style={styles.deleteBtnText}>Remove</Text>
          </TouchableOpacity>
        </View>
      ))}

      <View style={styles.divider} />

      {/* Add new tag */}
      <Text style={styles.sectionTitle}>Add a new tag</Text>

      {/* Color picker */}
      <Text style={styles.colorLabel}>Pick a color</Text>
      <View style={styles.colorRow}>
        {COLOR_PALETTE.map((c, i) => (
          <TouchableOpacity
            key={i}
            style={[
              styles.colorSwatch,
              { backgroundColor: c.bg, borderColor: c.color },
              selectedColorIndex === i && styles.colorSwatchSelected,
            ]}
            onPress={() => setSelectedColorIndex(i)}
            activeOpacity={0.7}
          >
            {selectedColorIndex === i && (
              <Text style={[styles.colorSwatchTick, { color: c.color }]}>
                ✓
              </Text>
            )}
          </TouchableOpacity>
        ))}
      </View>

      {/* Live preview */}
      {normalizedInput !== "" && (
        <View style={styles.previewRow}>
          <Text style={styles.colorLabel}>Preview </Text>
          <View
            style={[styles.tagBadge, { backgroundColor: selectedColor.bg }]}
          >
            <Text style={[styles.tagBadgeText, { color: selectedColor.color }]}>
              {normalizedInput}
            </Text>
          </View>
        </View>
      )}

      {/* Input */}
      <View style={styles.inputRow}>
        <TextInput
          style={styles.input}
          placeholder="Tag name..."
          placeholderTextColor="#aaa"
          value={inputText}
          onChangeText={setInputText}
          onSubmitEditing={addTag}
          returnKeyType="done"
          autoCapitalize="none"
          maxLength={20}
        />
        <TouchableOpacity
          style={styles.addBtn}
          onPress={addTag}
          activeOpacity={0.8}
        >
          <Text style={styles.addBtnText}>Add tag</Text>
        </TouchableOpacity>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: "#f9f9f9", padding: 16 },
  sectionTitle: {
    fontSize: 15,
    fontWeight: "500",
    color: "#222",
    marginBottom: 4,
  },
  sectionSubtitle: { fontSize: 13, color: "#888", marginBottom: 14 },
  tagRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingVertical: 8,
    borderBottomWidth: 0.5,
    borderBottomColor: "#e8e8e8",
  },
  tagBadge: { paddingHorizontal: 12, paddingVertical: 5, borderRadius: 20 },
  tagBadgeText: { fontSize: 13, fontWeight: "500" },
  deleteBtn: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 8,
    borderWidth: 0.5,
    borderColor: "#ddd",
    backgroundColor: "#fff",
  },
  deleteBtnText: { fontSize: 13, color: "#888" },
  divider: { height: 0.5, backgroundColor: "#ddd", marginVertical: 20 },
  colorLabel: { fontSize: 13, color: "#888", marginBottom: 10 },
  colorRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 10,
    marginBottom: 16,
  },
  colorSwatch: {
    width: 36,
    height: 36,
    borderRadius: 18,
    borderWidth: 1.5,
    alignItems: "center",
    justifyContent: "center",
  },
  colorSwatchSelected: { borderWidth: 2.5 },
  colorSwatchTick: { fontSize: 14, fontWeight: "700" },
  previewRow: { flexDirection: "row", alignItems: "center", marginBottom: 12 },
  inputRow: { flexDirection: "row", gap: 8 },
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
    paddingHorizontal: 16,
    justifyContent: "center",
  },
  addBtnText: { color: "#fff", fontWeight: "500", fontSize: 15 },
});
