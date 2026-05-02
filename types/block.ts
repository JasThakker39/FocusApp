export type Block = {
  id: number;
  title: string;
  startHour: number;
  startMinute: number;
  durationMinutes: number;
  colorIndex: number;
  taskId?: number;
};
