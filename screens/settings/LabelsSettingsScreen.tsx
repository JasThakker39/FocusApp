import { useRef } from "react";
import { View, Text, TextInput, StyleSheet } from "react-native";
import { SessionLabels } from "../../types/tag";

type Props = {
  labels: SessionLabels;
  setLabels: (labels: SessionLabels) => void;
};

export default function LabelsSettingsScreen({ labels, setLabels }: Props) {
  const breakInputRef = useRef<TextInput>(null);

  function handleChange(field: keyof SessionLabels, value: string) {
    // Normalize — collapse multiple spaces, but allow typing naturally
    setLabels({ ...labels, [field]: value });
  }

  function handleBlur(field: keyof SessionLabels) {
    // Trim on blur so user isn't interrupted while typing
    const trimmed = labels[field].trim().replace(/\s+/g, " ");
    if (trimmed === "") {
      // Don't allow empty — revert to default
      setLabels({
        ...labels,
        [field]: field === "focus" ? "Focus session" : "Break time",
      });
    } else {
      setLabels({ ...labels, [field]: trimmed });
    }
  }

  return (
    <View style={styles.screen}>
      <Text style={styles.sectionTitle}>Session labels</Text>
      <Text style={styles.sectionSubtitle}>
        These appear on the Timer screen during each session.
      </Text>

      <View style={styles.field}>
        <Text style={styles.fieldLabel}>Focus session</Text>
        <TextInput
          style={styles.input}
          value={labels.focus}
          onChangeText={(val) => handleChange("focus", val)}
          onBlur={() => handleBlur("focus")}
          onSubmitEditing={() => breakInputRef.current?.focus()}
          placeholder="e.g. Focus session"
          placeholderTextColor="#aaa"
          maxLength={24}
          returnKeyType="next"
        />
      </View>

      <View style={styles.field}>
        <Text style={styles.fieldLabel}>Break session</Text>
        <TextInput
          ref={breakInputRef}
          style={styles.input}
          value={labels.break}
          onChangeText={(val) => handleChange("break", val)}
          onBlur={() => handleBlur("break")}
          placeholder="e.g. Break time"
          placeholderTextColor="#aaa"
          maxLength={24}
          returnKeyType="done"
        />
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
  sectionSubtitle: { fontSize: 13, color: "#888", marginBottom: 24 },
  field: { marginBottom: 20 },
  fieldLabel: { fontSize: 13, color: "#888", marginBottom: 8 },
  input: {
    backgroundColor: "#fff",
    borderWidth: 0.5,
    borderColor: "#ddd",
    borderRadius: 10,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontSize: 15,
  },
});
