export type Tag = {
  id: number;
  label: string;
  bg: string;
  color: string;
};

export const DEFAULT_TAGS: Tag[] = [
  { id: 1, label: "work", bg: "#E6F1FB", color: "#0C447C" },
  { id: 2, label: "personal", bg: "#EEEDFE", color: "#3C3489" },
  { id: 3, label: "health", bg: "#EAF3DE", color: "#27500A" },
  { id: 4, label: "urgent", bg: "#FCEBEB", color: "#791F1F" },
];

export type SessionLabels = {
  focus: string;
  break: string;
};

export const DEFAULT_LABELS: SessionLabels = {
  focus: "Focus session",
  break: "Break time",
};
